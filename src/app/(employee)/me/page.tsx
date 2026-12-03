import { requireUser } from "@/lib/auth/session";
import { createClient } from "@/lib/supabase/server";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { formatDate } from "@/lib/utils";

export default async function MyProfilePage() {
  const user = await requireUser();
  const supabase = await createClient();

  const { data: employee } = await supabase
    .from("employees")
    .select("*, companies(display_name), departments(name), designations(name), locations(name)")
    .eq("user_id", user.id)
    .maybeSingle();

  if (!employee) {
    return (
      <Card>
        <CardHeader>
          <CardTitle>No employee record linked yet</CardTitle>
        </CardHeader>
        <CardContent className="text-sm text-text-muted">
          Your account isn&apos;t linked to an employee record in any company yet. If you were expecting
          access, ask your HR or payroll admin to confirm your invitation.
        </CardContent>
      </Card>
    );
  }

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-xl font-semibold text-foreground">
          {employee.first_name} {employee.last_name ?? ""}
        </h1>
        <p className="text-sm text-text-muted">
          {employee.companies?.display_name} · {employee.designations?.name ?? "—"}
        </p>
      </div>

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
        <Card>
          <CardHeader className="pb-1">
            <CardTitle className="text-sm text-text-muted">Department</CardTitle>
          </CardHeader>
          <CardContent>{employee.departments?.name ?? "—"}</CardContent>
        </Card>
        <Card>
          <CardHeader className="pb-1">
            <CardTitle className="text-sm text-text-muted">Location</CardTitle>
          </CardHeader>
          <CardContent>{employee.locations?.name ?? "—"}</CardContent>
        </Card>
        <Card>
          <CardHeader className="pb-1">
            <CardTitle className="text-sm text-text-muted">Date of joining</CardTitle>
          </CardHeader>
          <CardContent>{formatDate(employee.date_of_joining)}</CardContent>
        </Card>
      </div>

      <Card>
        <CardHeader>
          <CardTitle>Coming in later phases</CardTitle>
        </CardHeader>
        <CardContent className="text-sm text-text-muted">
          Payslips, tax summary, regime comparison, and declarations will appear here once the
          compensation (Phase 2) and tax (Phase 3) modules are built.
        </CardContent>
      </Card>
    </div>
  );
}
