"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { requireAdminUser } from "@/lib/auth/session";
import { getActiveCompany } from "@/lib/auth/company-context";
import { DEFAULT_CLEARANCE_TASKS } from "@/lib/offboarding/default-tasks";

export async function initiateExit(employeeId: string, formData: FormData) {
  const user = await requireAdminUser();
  const activeCompany = await getActiveCompany(user);
  if (!activeCompany) return;

  const resignationDate = String(formData.get("resignationDate") ?? "");
  const lastWorkingDay = String(formData.get("lastWorkingDay") ?? "");
  const reason = String(formData.get("reason") ?? "") || null;
  const noticePeriodDaysRaw = formData.get("noticePeriodDays");
  if (!resignationDate || !lastWorkingDay) return;

  const supabase = await createClient();
  const { data: exit, error } = await supabase
    .from("employee_exits")
    .insert({
      employee_id: employeeId,
      resignation_date: resignationDate,
      last_working_day: lastWorkingDay,
      reason,
      notice_period_days: noticePeriodDaysRaw ? Number(noticePeriodDaysRaw) : null,
      initiated_by: user.id,
    })
    .select("id")
    .single();
  if (error || !exit) return;

  await supabase.from("employee_exit_clearance_tasks").insert(
    DEFAULT_CLEARANCE_TASKS.map((t) => ({
      exit_id: exit.id,
      task_name: t.taskName,
      owner_role: t.ownerRole,
      display_order: t.displayOrder,
    })),
  );

  await supabase.from("audit_logs").insert({
    company_id: activeCompany.companyId,
    actor_user_id: user.id,
    action: "employee_exit.initiated",
    entity_type: "employee",
    entity_id: employeeId,
    after: { resignation_date: resignationDate, last_working_day: lastWorkingDay },
  });

  revalidatePath("/offboarding");
  redirect(`/offboarding/${exit.id}`);
}

export async function seedDefaultClearanceTasks(exitId: string) {
  await requireAdminUser();
  const supabase = await createClient();

  const { count } = await supabase
    .from("employee_exit_clearance_tasks")
    .select("id", { count: "exact", head: true })
    .eq("exit_id", exitId);
  if (count && count > 0) return;

  await supabase.from("employee_exit_clearance_tasks").insert(
    DEFAULT_CLEARANCE_TASKS.map((t) => ({
      exit_id: exitId,
      task_name: t.taskName,
      owner_role: t.ownerRole,
      display_order: t.displayOrder,
    })),
  );

  revalidatePath(`/offboarding/${exitId}`);
}

export async function toggleClearanceTask(taskId: string, exitId: string, isCompleted: boolean) {
  const user = await requireAdminUser();
  const supabase = await createClient();

  await supabase
    .from("employee_exit_clearance_tasks")
    .update({
      is_completed: isCompleted,
      completed_by: isCompleted ? user.id : null,
      completed_at: isCompleted ? new Date().toISOString() : null,
    })
    .eq("id", taskId);

  await supabase
    .from("employee_exits")
    .update({ status: "clearance_in_progress" })
    .eq("id", exitId)
    .eq("status", "initiated");

  revalidatePath(`/offboarding/${exitId}`);
}

export async function recordFnfSettlement(exitId: string, formData: FormData) {
  const user = await requireAdminUser();
  const activeCompany = await getActiveCompany(user);
  if (!activeCompany) return;

  const grossDues = Number(formData.get("fnfGrossDues") ?? 0);
  const deductions = Number(formData.get("fnfDeductions") ?? 0);
  const notes = String(formData.get("fnfNotes") ?? "") || null;

  const supabase = await createClient();
  await supabase
    .from("employee_exits")
    .update({
      status: "settled",
      fnf_gross_dues: grossDues,
      fnf_deductions: deductions,
      fnf_net_payable: grossDues - deductions,
      fnf_notes: notes,
      fnf_processed_by: user.id,
      fnf_processed_at: new Date().toISOString(),
    })
    .eq("id", exitId);

  revalidatePath(`/offboarding/${exitId}`);
}

export async function completeExit(exitId: string, employeeId: string, finalStatus: "resigned" | "terminated") {
  const user = await requireAdminUser();
  const activeCompany = await getActiveCompany(user);
  if (!activeCompany) return;

  const supabase = await createClient();
  const { data: exit } = await supabase
    .from("employee_exits")
    .select("last_working_day")
    .eq("id", exitId)
    .single();
  if (!exit) return;

  await supabase.from("employee_exits").update({ status: "completed" }).eq("id", exitId);
  await supabase
    .from("employees")
    .update({ status: finalStatus, date_of_exit: exit.last_working_day, updated_by: user.id })
    .eq("id", employeeId)
    .eq("company_id", activeCompany.companyId);

  await supabase.from("audit_logs").insert({
    company_id: activeCompany.companyId,
    actor_user_id: user.id,
    action: "employee_exit.completed",
    entity_type: "employee",
    entity_id: employeeId,
    after: { status: finalStatus, date_of_exit: exit.last_working_day },
  });

  revalidatePath("/offboarding");
  revalidatePath(`/offboarding/${exitId}`);
  revalidatePath(`/employees/${employeeId}`);
}

export async function cancelExit(exitId: string) {
  await requireAdminUser();
  const supabase = await createClient();
  await supabase.from("employee_exits").update({ status: "cancelled" }).eq("id", exitId);
  revalidatePath("/offboarding");
  revalidatePath(`/offboarding/${exitId}`);
}
