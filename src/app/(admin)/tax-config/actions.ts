"use server";

import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";
import { requireUser } from "@/lib/auth/session";

export async function promoteTaxYearStatus(yearId: string, status: "reviewed" | "active" | "draft") {
  const user = await requireUser();
  if (!user.isSuperAdmin) throw new Error("Only a super admin can change the review status of tax rules.");

  const supabase = await createClient();
  await supabase
    .from("tax_years")
    .update({ status, reviewed_by: user.id, reviewed_at: new Date().toISOString() })
    .eq("id", yearId);

  revalidatePath("/tax-config");
}
