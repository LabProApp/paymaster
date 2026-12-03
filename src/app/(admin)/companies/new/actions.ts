"use server";

import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { requireUser } from "@/lib/auth/session";

export interface CreateCompanyState {
  error?: string;
}

export async function createCompany(
  _prevState: CreateCompanyState,
  formData: FormData,
): Promise<CreateCompanyState> {
  const user = await requireUser();
  if (!user.isSuperAdmin) return { error: "Only a super admin can create a company." };

  const legalName = String(formData.get("legalName") ?? "").trim();
  const displayName = String(formData.get("displayName") ?? "").trim();
  if (!legalName || !displayName) return { error: "Legal name and display name are required." };

  const supabase = await createClient();
  const { data: company, error } = await supabase
    .from("companies")
    .insert({ legal_name: legalName, display_name: displayName })
    .select("id")
    .single();

  if (error || !company) return { error: "Could not create the company." };

  const { data: adminRole } = await supabase.from("roles").select("id").eq("code", "company_admin").single();
  if (adminRole) {
    await supabase.from("company_memberships").insert({
      company_id: company.id,
      user_id: user.id,
      role_id: adminRole.id,
      status: "active",
      accepted_at: new Date().toISOString(),
    });
  }

  await supabase.from("audit_logs").insert({
    company_id: company.id,
    actor_user_id: user.id,
    action: "company.created",
    entity_type: "company",
    entity_id: company.id,
    after: { legal_name: legalName, display_name: displayName },
  });

  redirect("/dashboard");
}
