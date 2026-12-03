import "server-only";
import { cookies } from "next/headers";
import type { CurrentUser, CompanyMembershipSummary } from "./session";

const COMPANY_COOKIE = "pm_active_company";

/**
 * Resolves which company an admin-side user is currently operating in.
 * Super admins with no memberships of their own still need an explicit
 * company selected before they can see company-scoped data (enforced by
 * RLS regardless), so callers should treat a null return as "pick one".
 */
export async function getActiveCompany(user: CurrentUser): Promise<CompanyMembershipSummary | null> {
  if (user.memberships.length === 0) return null;

  const cookieStore = await cookies();
  const selected = cookieStore.get(COMPANY_COOKIE)?.value;
  const match = user.memberships.find((m) => m.companyId === selected);
  return match ?? user.memberships[0];
}

export { COMPANY_COOKIE };
