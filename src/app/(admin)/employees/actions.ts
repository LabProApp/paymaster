"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { requireAdminUser } from "@/lib/auth/session";
import { getActiveCompany } from "@/lib/auth/company-context";
import { employeeFormSchema } from "@/lib/employees/schema";
import { DEFAULT_ONBOARDING_TASKS } from "@/lib/onboarding/default-tasks";

export interface EmployeeActionState {
  error?: string;
  fieldErrors?: Record<string, string>;
}

function readEmployeeForm(formData: FormData) {
  return {
    employeeCode: String(formData.get("employeeCode") ?? ""),
    firstName: String(formData.get("firstName") ?? ""),
    lastName: String(formData.get("lastName") ?? ""),
    preferredName: String(formData.get("preferredName") ?? ""),
    personalEmail: String(formData.get("personalEmail") ?? ""),
    officialEmail: String(formData.get("officialEmail") ?? ""),
    mobile: String(formData.get("mobile") ?? ""),
    dateOfBirth: String(formData.get("dateOfBirth") ?? ""),
    gender: String(formData.get("gender") ?? ""),
    dateOfJoining: String(formData.get("dateOfJoining") ?? ""),
    employmentType: String(formData.get("employmentType") ?? "full_time"),
    departmentId: String(formData.get("departmentId") ?? ""),
    designationId: String(formData.get("designationId") ?? ""),
    locationId: String(formData.get("locationId") ?? ""),
    costCenterId: String(formData.get("costCenterId") ?? ""),
    panNumber: String(formData.get("panNumber") ?? "").toUpperCase(),
    bankAccountNumber: String(formData.get("bankAccountNumber") ?? ""),
    bankIfsc: String(formData.get("bankIfsc") ?? "").toUpperCase(),
    bankName: String(formData.get("bankName") ?? ""),
  };
}

export async function createEmployee(
  _prevState: EmployeeActionState,
  formData: FormData,
): Promise<EmployeeActionState> {
  const user = await requireAdminUser();
  const activeCompany = await getActiveCompany(user);
  if (!activeCompany) return { error: "No active company selected." };

  const raw = readEmployeeForm(formData);
  const parsed = employeeFormSchema.safeParse(raw);
  if (!parsed.success) {
    const fieldErrors: Record<string, string> = {};
    for (const issue of parsed.error.issues) {
      fieldErrors[String(issue.path[0])] = issue.message;
    }
    return { error: "Please fix the highlighted fields.", fieldErrors };
  }

  const v = parsed.data;
  const supabase = await createClient();

  const { data: inserted, error } = await supabase
    .from("employees")
    .insert({
      company_id: activeCompany.companyId,
      employee_code: v.employeeCode,
      first_name: v.firstName,
      last_name: v.lastName || null,
      preferred_name: v.preferredName || null,
      personal_email: v.personalEmail || null,
      official_email: v.officialEmail || null,
      mobile: v.mobile || null,
      date_of_birth: v.dateOfBirth || null,
      gender: (v.gender || null) as never,
      date_of_joining: v.dateOfJoining,
      employment_type: v.employmentType,
      department_id: v.departmentId || null,
      designation_id: v.designationId || null,
      location_id: v.locationId || null,
      cost_center_id: v.costCenterId || null,
      pan_number: v.panNumber || null,
      bank_account_number: v.bankAccountNumber || null,
      bank_ifsc: v.bankIfsc || null,
      bank_name: v.bankName || null,
      created_by: user.id,
      updated_by: user.id,
    })
    .select("id")
    .single();

  if (error) {
    if (error.code === "23505") {
      return { error: "An employee with this Employee ID already exists.", fieldErrors: { employeeCode: "Already in use" } };
    }
    return { error: "Could not create the employee. Please try again." };
  }

  await supabase.from("audit_logs").insert({
    company_id: activeCompany.companyId,
    actor_user_id: user.id,
    action: "employee.created",
    entity_type: "employee",
    entity_id: inserted.id,
    after: { employee_code: v.employeeCode, first_name: v.firstName, last_name: v.lastName },
  });

  await supabase.from("employee_onboarding_tasks").insert(
    DEFAULT_ONBOARDING_TASKS.map((t) => ({
      employee_id: inserted.id,
      task_name: t.taskName,
      description: t.description ?? null,
      owner_role: t.ownerRole,
      display_order: t.displayOrder,
    })),
  );

  revalidatePath("/employees");
  redirect(`/employees/${inserted.id}`);
}

export async function updateEmployeeStatus(employeeId: string, status: string) {
  const user = await requireAdminUser();
  const activeCompany = await getActiveCompany(user);
  if (!activeCompany) return;

  const supabase = await createClient();
  const { data: before } = await supabase.from("employees").select("status").eq("id", employeeId).single();

  const { error } = await supabase
    .from("employees")
    .update({ status: status as never, updated_by: user.id })
    .eq("id", employeeId)
    .eq("company_id", activeCompany.companyId);

  if (!error) {
    await supabase.from("audit_logs").insert({
      company_id: activeCompany.companyId,
      actor_user_id: user.id,
      action: "employee.status_changed",
      entity_type: "employee",
      entity_id: employeeId,
      before: { status: before?.status },
      after: { status },
    });
    revalidatePath("/employees");
    revalidatePath(`/employees/${employeeId}`);
  }
}
