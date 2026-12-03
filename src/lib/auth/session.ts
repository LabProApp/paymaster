import "server-only";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import type { RoleCode } from "@/lib/database.types";

export interface CompanyMembershipSummary {
  companyId: string;
  companyName: string;
  roleCode: RoleCode;
  roleName: string;
}

export interface CurrentUser {
  id: string;
  email: string;
  fullName: string;
  isSuperAdmin: boolean;
  memberships: CompanyMembershipSummary[];
}

/**
 * Loads the authenticated user plus their active company memberships and
 * roles. Returns null if there is no session — callers decide whether to
 * redirect (route-level auth is also enforced by middleware).
 */
export async function getCurrentUser(): Promise<CurrentUser | null> {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return null;

  const { data: profile } = await supabase
    .from("user_profiles")
    .select("id, full_name, email, is_super_admin")
    .eq("id", user.id)
    .single();
  if (!profile) return null;

  // A user who can authenticate has already verified their email (password
  // sign-in requires a confirmed account; Google sign-in verifies via
  // Google). Any invitation extended to that email can now be activated.
  await supabase
    .from("company_memberships")
    .update({ status: "active", accepted_at: new Date().toISOString() })
    .eq("user_id", user.id)
    .eq("status", "invited");

  const { data: membershipRows } = await supabase
    .from("company_memberships")
    .select("company_id, companies(display_name), roles(code, name)")
    .eq("user_id", user.id)
    .eq("status", "active");

  // supabase-js infers joined single-row relations as arrays when the
  // client isn't parameterized with a Database schema; these joins are on a
  // primary key (companies.id, roles.id) so each is really a single object.
  const memberships = (membershipRows ?? []) as unknown as Array<{
    company_id: string;
    companies: { display_name: string } | null;
    roles: { code: RoleCode; name: string } | null;
  }>;

  return {
    id: profile.id,
    email: profile.email,
    fullName: profile.full_name,
    isSuperAdmin: profile.is_super_admin,
    memberships: memberships
      .filter((m) => m.roles)
      .map((m) => ({
        companyId: m.company_id,
        companyName: m.companies?.display_name ?? "Unknown company",
        roleCode: m.roles!.code,
        roleName: m.roles?.name ?? "Unknown role",
      })),
  };
}

export async function requireUser(): Promise<CurrentUser> {
  const user = await getCurrentUser();
  if (!user) redirect("/login");
  return user;
}

const ADMIN_ROLES: RoleCode[] = ["company_admin", "payroll_admin", "hr_user", "approver"];

/** Requires an admin-side role in at least one company; otherwise sends the user to their employee portal. */
export async function requireAdminUser(): Promise<CurrentUser> {
  const user = await requireUser();
  const hasAdminRole = user.isSuperAdmin || user.memberships.some((m) => ADMIN_ROLES.includes(m.roleCode));
  if (!hasAdminRole) redirect("/me");
  return user;
}

export function hasPermissionInAnyCompany(user: CurrentUser, roleCodes: RoleCode[]): boolean {
  return user.isSuperAdmin || user.memberships.some((m) => roleCodes.includes(m.roleCode));
}
