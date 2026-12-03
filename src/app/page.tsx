import { redirect } from "next/navigation";
import { getCurrentUser, hasPermissionInAnyCompany } from "@/lib/auth/session";

export default async function RootPage() {
  const user = await getCurrentUser();
  if (!user) redirect("/login");

  const isAdminSide = hasPermissionInAnyCompany(user, [
    "company_admin",
    "payroll_admin",
    "hr_user",
    "approver",
  ]);

  redirect(isAdminSide ? "/dashboard" : "/me");
}
