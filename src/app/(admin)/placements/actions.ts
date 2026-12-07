"use server";

import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";
import { requireAdminUser } from "@/lib/auth/session";
import { getActiveCompany } from "@/lib/auth/company-context";

export interface PlacementFormState {
  error?: string;
}

export async function createPlacement(
  _prevState: PlacementFormState,
  formData: FormData,
): Promise<PlacementFormState> {
  const user = await requireAdminUser();
  const activeCompany = await getActiveCompany(user);
  if (!activeCompany) return { error: "No active company selected." };

  const employeeId = String(formData.get("employeeId") ?? "");
  const clientName = String(formData.get("clientName") ?? "").trim();
  const clientContactName = String(formData.get("clientContactName") ?? "") || null;
  const clientContactEmail = String(formData.get("clientContactEmail") ?? "") || null;
  const roleAtClient = String(formData.get("roleAtClient") ?? "") || null;
  const billingRateRaw = formData.get("billingRate");
  const billingFrequency = String(formData.get("billingFrequency") ?? "") || null;
  const placementStartDate = String(formData.get("placementStartDate") ?? "");

  if (!employeeId || !clientName || !placementStartDate) {
    return { error: "Employee, client name, and start date are required." };
  }

  const supabase = await createClient();
  const { error } = await supabase.from("client_placements").insert({
    company_id: activeCompany.companyId,
    employee_id: employeeId,
    client_name: clientName,
    client_contact_name: clientContactName,
    client_contact_email: clientContactEmail,
    role_at_client: roleAtClient,
    billing_rate: billingRateRaw ? Number(billingRateRaw) : null,
    billing_frequency: billingFrequency,
    placement_start_date: placementStartDate,
    created_by: user.id,
  });

  if (error) return { error: "Could not create the placement." };

  revalidatePath("/placements");
  return {};
}

export async function endPlacement(placementId: string, endDate: string) {
  await requireAdminUser();
  const supabase = await createClient();
  await supabase
    .from("client_placements")
    .update({ status: "ended", placement_end_date: endDate })
    .eq("id", placementId);
  revalidatePath("/placements");
}
