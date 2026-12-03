"use server";

import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";
import { requireAdminUser } from "@/lib/auth/session";
import { getActiveCompany } from "@/lib/auth/company-context";

export interface CompanySettingsState {
  error?: string;
  success?: boolean;
}

export async function updateCompanyProfile(
  _prevState: CompanySettingsState,
  formData: FormData,
): Promise<CompanySettingsState> {
  const user = await requireAdminUser();
  const activeCompany = await getActiveCompany(user);
  if (!activeCompany) return { error: "No active company selected." };

  const legalName = String(formData.get("legalName") ?? "").trim();
  const displayName = String(formData.get("displayName") ?? "").trim();
  const pan = String(formData.get("pan") ?? "").trim().toUpperCase();
  const tan = String(formData.get("tan") ?? "").trim().toUpperCase();
  const website = String(formData.get("website") ?? "").trim();
  const contactEmail = String(formData.get("contactEmail") ?? "").trim();

  if (!legalName || !displayName) {
    return { error: "Legal name and display name are required." };
  }

  const supabase = await createClient();
  const { error } = await supabase
    .from("companies")
    .update({
      legal_name: legalName,
      display_name: displayName,
      pan: pan || null,
      tan: tan || null,
      website: website || null,
      contact_email: contactEmail || null,
    })
    .eq("id", activeCompany.companyId);

  if (error) return { error: "Could not save company settings." };

  revalidatePath("/company-settings");
  return { success: true };
}

export async function updatePayrollSettings(formData: FormData) {
  const user = await requireAdminUser();
  const activeCompany = await getActiveCompany(user);
  if (!activeCompany) return;

  const supabase = await createClient();
  const { data: current } = await supabase
    .from("company_settings")
    .select("id")
    .eq("company_id", activeCompany.companyId)
    .is("effective_to", null)
    .single();

  const payload = {
    pf_establishment_code: String(formData.get("pfCode") ?? "").trim() || null,
    esi_registration_number: String(formData.get("esiNumber") ?? "").trim() || null,
    payroll_cycle_start_day: Number(formData.get("payrollCycleStartDay") ?? 1),
    salary_payment_day: Number(formData.get("salaryPaymentDay") ?? 1),
  };

  if (current) {
    await supabase.from("company_settings").update(payload).eq("id", current.id);
  } else {
    await supabase.from("company_settings").insert({ company_id: activeCompany.companyId, ...payload });
  }

  revalidatePath("/company-settings");
}
