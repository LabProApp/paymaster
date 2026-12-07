"use server";

import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";
import { requireAdminUser } from "@/lib/auth/session";

export async function addOnboardingTask(employeeId: string, formData: FormData) {
  const user = await requireAdminUser();
  const taskName = String(formData.get("taskName") ?? "").trim();
  const ownerRole = String(formData.get("ownerRole") ?? "hr_user");
  if (!taskName) return;

  const supabase = await createClient();
  const { count } = await supabase
    .from("employee_onboarding_tasks")
    .select("id", { count: "exact", head: true })
    .eq("employee_id", employeeId);
  const { data: employee } = await supabase.from("employees").select("company_id").eq("id", employeeId).single();

  await supabase.from("employee_onboarding_tasks").insert({
    employee_id: employeeId,
    task_name: taskName,
    owner_role: ownerRole as never,
    display_order: (count ?? 0) + 1,
  });

  if (employee) {
    await supabase.from("audit_logs").insert({
      company_id: employee.company_id,
      actor_user_id: user.id,
      action: "onboarding_task.added",
      entity_type: "employee",
      entity_id: employeeId,
      after: { task_name: taskName },
    });
  }

  revalidatePath(`/onboarding/${employeeId}`);
}

export async function setOnboardingTaskStatus(taskId: string, employeeId: string, status: string) {
  const user = await requireAdminUser();
  const supabase = await createClient();

  await supabase
    .from("employee_onboarding_tasks")
    .update({
      status: status as never,
      completed_by: status === "completed" ? user.id : null,
      completed_at: status === "completed" ? new Date().toISOString() : null,
    })
    .eq("id", taskId);

  revalidatePath(`/onboarding/${employeeId}`);
  revalidatePath("/onboarding");
}
