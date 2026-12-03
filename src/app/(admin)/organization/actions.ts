"use server";

import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";
import { requireAdminUser } from "@/lib/auth/session";
import { getActiveCompany } from "@/lib/auth/company-context";

const TABLES = ["departments", "designations", "locations", "cost_centers"] as const;
type OrgTable = (typeof TABLES)[number];

export async function addOrgEntity(table: OrgTable, formData: FormData) {
  if (!TABLES.includes(table)) throw new Error("Invalid table");

  const user = await requireAdminUser();
  const activeCompany = await getActiveCompany(user);
  if (!activeCompany) return;

  const name = String(formData.get("name") ?? "").trim();
  if (!name) return;

  const supabase = await createClient();
  const payload: Record<string, unknown> = { company_id: activeCompany.companyId, name };

  if (table === "locations") {
    payload.state = String(formData.get("state") ?? "").trim();
  }
  if (table === "departments" || table === "designations" || table === "cost_centers") {
    const code = String(formData.get("code") ?? "").trim();
    if (code) payload.code = code;
  }

  await supabase.from(table).insert(payload as never);
  revalidatePath("/organization");
}

export async function deactivateOrgEntity(table: OrgTable, id: string) {
  if (!TABLES.includes(table)) throw new Error("Invalid table");
  const user = await requireAdminUser();
  const activeCompany = await getActiveCompany(user);
  if (!activeCompany) return;

  const supabase = await createClient();
  await supabase.from(table).update({ is_active: false } as never).eq("id", id).eq("company_id", activeCompany.companyId);
  revalidatePath("/organization");
}
