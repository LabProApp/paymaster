"use server";

import { revalidatePath } from "next/cache";
import { createClient, createServiceRoleClient } from "@/lib/supabase/server";
import { requireAdminUser } from "@/lib/auth/session";
import { getActiveCompany } from "@/lib/auth/company-context";
import type { RoleCode } from "@/lib/database.types";

export interface InviteUserState {
  error?: string;
  success?: boolean;
}

/**
 * Invites a user to a company with a given role. Uses the Supabase Admin
 * API (service role) to create or locate the auth user and send Supabase's
 * built-in invite email. The membership row starts as 'invited' and only
 * becomes 'active' once the user accepts and signs in — no implicit access
 * is granted before that.
 */
export async function inviteUser(_prevState: InviteUserState, formData: FormData): Promise<InviteUserState> {
  const user = await requireAdminUser();
  const activeCompany = await getActiveCompany(user);
  if (!activeCompany) return { error: "No active company selected." };

  const isAuthorized = user.isSuperAdmin || activeCompany.roleCode === "company_admin";
  if (!isAuthorized) return { error: "Only a company admin can invite users." };

  const email = String(formData.get("email") ?? "").trim().toLowerCase();
  const fullName = String(formData.get("fullName") ?? "").trim();
  const roleCode = String(formData.get("roleCode") ?? "") as RoleCode;

  if (!email || !fullName || !roleCode) {
    return { error: "Name, email, and role are all required." };
  }

  const supabase = await createClient();
  const { data: role } = await supabase.from("roles").select("id").eq("code", roleCode).single();
  if (!role) return { error: "Unknown role." };

  const admin = createServiceRoleClient();
  const { data: invited, error: inviteError } = await admin.auth.admin.inviteUserByEmail(email, {
    data: { full_name: fullName },
  });

  let targetUserId = invited?.user?.id;

  if (inviteError) {
    // Already-registered users get an existing-membership path instead of a new invite email.
    if (inviteError.code === "email_exists") {
      const { data: existing } = await supabase.from("user_profiles").select("id").eq("email", email).maybeSingle();
      if (!existing) return { error: "A user with this email already exists but could not be linked." };
      targetUserId = existing.id;
    } else {
      return { error: "Could not send the invitation. Please try again." };
    }
  }

  if (!targetUserId) return { error: "Could not determine the invited user." };

  const { error: membershipError } = await supabase.from("company_memberships").insert({
    company_id: activeCompany.companyId,
    user_id: targetUserId,
    role_id: role.id,
    status: "invited",
    invited_by: user.id,
  });

  if (membershipError) {
    if (membershipError.code === "23505") {
      return { error: "This user already has that role in this company." };
    }
    return { error: "Could not create the membership." };
  }

  await supabase.from("audit_logs").insert({
    company_id: activeCompany.companyId,
    actor_user_id: user.id,
    action: "user.invited",
    entity_type: "company_membership",
    after: { email, role: roleCode },
  });

  revalidatePath("/users");
  return { success: true };
}
