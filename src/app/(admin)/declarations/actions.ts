"use server";

import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";
import { requireAdminUser } from "@/lib/auth/session";
import { getActiveCompany } from "@/lib/auth/company-context";
import { sendEmail } from "@/lib/email/send";
import { declarationReviewedEmail } from "@/lib/email/templates";

async function assertCanReview() {
  const user = await requireAdminUser();
  const activeCompany = await getActiveCompany(user);
  if (!activeCompany) throw new Error("No active company selected.");
  const allowed = user.isSuperAdmin || ["company_admin", "payroll_admin", "approver"].includes(activeCompany.roleCode);
  if (!allowed) throw new Error("Not authorized to review declarations.");
  return { user, activeCompany };
}

export async function reviewDeclaration(
  declarationId: string,
  decision: "approved" | "rejected" | "needs_correction",
  formData: FormData,
) {
  const { user } = await assertCanReview();
  const supabase = await createClient();

  const approvedAmount = formData.get("approvedAmount");
  const comments = String(formData.get("comments") ?? "") || null;

  const { data: declaration } = await supabase
    .from("employee_tax_declarations")
    .select("section_code, employee_id")
    .eq("id", declarationId)
    .single();

  await supabase
    .from("employee_tax_declarations")
    .update({
      status: decision,
      approved_amount: decision === "approved" ? Number(approvedAmount ?? 0) : null,
      reviewer_id: user.id,
      reviewer_comments: comments,
      reviewed_at: new Date().toISOString(),
    })
    .eq("id", declarationId);

  if (declaration) {
    const { data: employee } = await supabase
      .from("employees")
      .select("user_id, user_profiles(email)")
      .eq("id", declaration.employee_id)
      .maybeSingle();
    const employeeEmail = (employee as unknown as { user_profiles: { email: string } | null } | null)?.user_profiles
      ?.email;
    if (employeeEmail) {
      const { subject, html } = declarationReviewedEmail({
        sectionCode: declaration.section_code,
        status: decision,
        comments,
        siteUrl: process.env.NEXT_PUBLIC_SITE_URL || "http://localhost:3000",
      });
      await sendEmail({ to: employeeEmail, subject, html });
    }
  }

  revalidatePath("/declarations");
}
