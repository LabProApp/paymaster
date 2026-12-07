"use server";

import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";
import { requireUser } from "@/lib/auth/session";

export async function completeMyOnboardingTask(taskId: string) {
  const user = await requireUser();
  const supabase = await createClient();

  await supabase
    .from("employee_onboarding_tasks")
    .update({ status: "completed", completed_by: user.id, completed_at: new Date().toISOString() })
    .eq("id", taskId)
    .eq("owner_role", "employee");

  revalidatePath("/me/onboarding");
}
