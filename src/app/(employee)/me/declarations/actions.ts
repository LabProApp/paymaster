"use server";

import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";
import { requireUser } from "@/lib/auth/session";
import { SUPPORTED_SECTIONS } from "@/lib/tax/deduction-caps";

async function currentEmployeeId(userId: string) {
  const supabase = await createClient();
  const { data } = await supabase.from("employees").select("id").eq("user_id", userId).maybeSingle();
  if (!data) throw new Error("No employee record linked to your account.");
  return data.id;
}

export interface DeclarationFormState {
  error?: string;
}

export async function submitDeclaration(
  financialYear: string,
  _prevState: DeclarationFormState,
  formData: FormData,
): Promise<DeclarationFormState> {
  const user = await requireUser();
  const employeeId = await currentEmployeeId(user.id);

  const sectionCode = String(formData.get("sectionCode") ?? "");
  const declaredAmount = Number(formData.get("declaredAmount") ?? 0);
  const description = String(formData.get("description") ?? "") || null;

  if (!SUPPORTED_SECTIONS.includes(sectionCode)) return { error: "Choose a supported section." };
  if (!declaredAmount || declaredAmount <= 0) return { error: "Enter a positive declared amount." };

  const supabase = await createClient();
  const { error } = await supabase.from("employee_tax_declarations").insert({
    employee_id: employeeId,
    financial_year: financialYear,
    section_code: sectionCode,
    description,
    declared_amount: declaredAmount,
    status: "submitted",
  });

  if (error) return { error: "Could not submit the declaration." };
  revalidatePath("/me/declarations");
  return {};
}

export async function submitHraClaim(financialYear: string, formData: FormData) {
  const user = await requireUser();
  const employeeId = await currentEmployeeId(user.id);

  const rentPaidAnnual = Number(formData.get("rentPaidAnnual") ?? 0);
  const cityType = String(formData.get("cityType") ?? "non_metro");
  const landlordPan = String(formData.get("landlordPan") ?? "") || null;
  const basicDaOverrideRaw = formData.get("basicDaAnnualOverride");
  const hraReceivedOverrideRaw = formData.get("hraReceivedAnnualOverride");

  const supabase = await createClient();
  await supabase.from("employee_hra_claims").upsert(
    {
      employee_id: employeeId,
      financial_year: financialYear,
      rent_paid_annual: rentPaidAnnual,
      city_type: cityType,
      landlord_pan: landlordPan,
      basic_da_annual_override: basicDaOverrideRaw ? Number(basicDaOverrideRaw) : null,
      hra_received_annual_override: hraReceivedOverrideRaw ? Number(hraReceivedOverrideRaw) : null,
      status: "submitted",
    },
    { onConflict: "employee_id,financial_year" },
  );

  revalidatePath("/me/declarations");
  revalidatePath("/me/tax");
}

export async function submitLtaClaim(financialYear: string, formData: FormData) {
  const user = await requireUser();
  const employeeId = await currentEmployeeId(user.id);

  const amountSpentAnnual = Number(formData.get("amountSpentAnnual") ?? 0);
  const travelDetails = String(formData.get("travelDetails") ?? "") || null;

  const supabase = await createClient();
  await supabase.from("employee_lta_claims").upsert(
    {
      employee_id: employeeId,
      financial_year: financialYear,
      amount_spent_annual: amountSpentAnnual,
      travel_details: travelDetails,
      status: "submitted",
    },
    { onConflict: "employee_id,financial_year" },
  );

  revalidatePath("/me/declarations");
  revalidatePath("/me/tax");
}

export async function submitOtherIncome(financialYear: string, formData: FormData) {
  const user = await requireUser();
  const employeeId = await currentEmployeeId(user.id);

  const incomeType = String(formData.get("incomeType") ?? "other_sources");
  const amount = Number(formData.get("amount") ?? 0);
  const isLoss = formData.get("isLoss") === "on";
  const description = String(formData.get("description") ?? "") || null;

  if (!amount) return;

  const supabase = await createClient();
  await supabase.from("employee_other_income").insert({
    employee_id: employeeId,
    financial_year: financialYear,
    income_type: incomeType as never,
    amount,
    is_loss: isLoss,
    description,
  });

  revalidatePath("/me/declarations");
  revalidatePath("/me/tax");
}

export async function submitPriorEmployerIncome(financialYear: string, formData: FormData) {
  const user = await requireUser();
  const employeeId = await currentEmployeeId(user.id);

  const employerName = String(formData.get("employerName") ?? "") || null;
  const grossSalary = Number(formData.get("grossSalary") ?? 0);
  const tdsDeducted = Number(formData.get("tdsDeducted") ?? 0);

  const supabase = await createClient();
  await supabase.from("employee_prior_employer_income").upsert(
    {
      employee_id: employeeId,
      financial_year: financialYear,
      employer_name: employerName ?? "Previous employer",
      gross_salary: grossSalary,
      tds_deducted: tdsDeducted,
    },
    { onConflict: "employee_id,financial_year,employer_name" },
  );

  revalidatePath("/me/declarations");
  revalidatePath("/me/tax");
}

export async function submitRegimePreference(financialYear: string, regime: "old" | "new") {
  const user = await requireUser();
  const employeeId = await currentEmployeeId(user.id);

  const supabase = await createClient();
  await supabase.from("employee_regime_preferences").upsert(
    { employee_id: employeeId, financial_year: financialYear, regime, submitted_at: new Date().toISOString() },
    { onConflict: "employee_id,financial_year" },
  );

  revalidatePath("/me/tax");
}
