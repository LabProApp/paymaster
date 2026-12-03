"use server";

import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";
import { requireAdminUser } from "@/lib/auth/session";
import { getActiveCompany } from "@/lib/auth/company-context";

export interface AssignSalaryState {
  error?: string;
}

export async function assignSalaryStructure(
  employeeId: string,
  _prevState: AssignSalaryState,
  formData: FormData,
): Promise<AssignSalaryState> {
  const user = await requireAdminUser();
  const activeCompany = await getActiveCompany(user);
  if (!activeCompany) return { error: "No active company selected." };

  const templateId = String(formData.get("templateId") ?? "");
  const annualCtc = Number(formData.get("annualCtc") ?? 0);
  const effectiveFrom = String(formData.get("effectiveFrom") ?? "");
  const revisionReason = String(formData.get("revisionReason") ?? "") || null;

  if (!templateId || !annualCtc || annualCtc <= 0 || !effectiveFrom) {
    return { error: "Structure, a positive annual CTC, and an effective date are required." };
  }

  const supabase = await createClient();

  // Close out the current assignment (if any) the day before the new one starts.
  const { data: current } = await supabase
    .from("employee_salary_assignments")
    .select("id, effective_from")
    .eq("employee_id", employeeId)
    .is("effective_to", null)
    .maybeSingle();

  if (current) {
    if (current.effective_from >= effectiveFrom) {
      return { error: "The new effective date must be after the current assignment's start date." };
    }
    const dayBefore = new Date(effectiveFrom);
    dayBefore.setDate(dayBefore.getDate() - 1);
    await supabase
      .from("employee_salary_assignments")
      .update({ effective_to: dayBefore.toISOString().slice(0, 10) })
      .eq("id", current.id);
  }

  const { error } = await supabase.from("employee_salary_assignments").insert({
    employee_id: employeeId,
    template_id: templateId,
    annual_ctc: annualCtc,
    effective_from: effectiveFrom,
    revision_reason: revisionReason,
    created_by: user.id,
  });

  if (error) return { error: "Could not save the salary assignment." };

  await supabase.from("audit_logs").insert({
    company_id: activeCompany.companyId,
    actor_user_id: user.id,
    action: "employee.salary_assigned",
    entity_type: "employee",
    entity_id: employeeId,
    after: { template_id: templateId, annual_ctc: annualCtc, effective_from: effectiveFrom },
  });

  revalidatePath(`/employees/${employeeId}`);
  return {};
}
