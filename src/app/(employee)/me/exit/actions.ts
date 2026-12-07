"use server";

import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";
import { requireUser } from "@/lib/auth/session";

export async function submitResignation(formData: FormData) {
  const user = await requireUser();
  const supabase = await createClient();

  const { data: employee } = await supabase.from("employees").select("id").eq("user_id", user.id).maybeSingle();
  if (!employee) return;

  const resignationDate = String(formData.get("resignationDate") ?? "");
  const lastWorkingDay = String(formData.get("lastWorkingDay") ?? "");
  const reason = String(formData.get("reason") ?? "") || null;
  if (!resignationDate || !lastWorkingDay) return;

  await supabase.from("employee_exits").insert({
    employee_id: employee.id,
    resignation_date: resignationDate,
    last_working_day: lastWorkingDay,
    reason,
    initiated_by: user.id,
  });

  revalidatePath("/me/exit");
}
