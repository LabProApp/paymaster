import Link from "next/link";
import { requireAdminUser } from "@/lib/auth/session";
import { getActiveCompany } from "@/lib/auth/company-context";
import { createClient } from "@/lib/supabase/server";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { financialYearLabel } from "@/lib/utils";

export default async function DashboardPage() {
  const user = await requireAdminUser();
  const activeCompany = await getActiveCompany(user);

  if (!activeCompany) {
    return (
      <Card>
        <CardHeader>
          <CardTitle>No company access yet</CardTitle>
        </CardHeader>
        <CardContent className="space-y-4 text-sm text-text-muted">
          <p>
            You don&apos;t have an active company membership. Ask a company admin to invite you
            {user.isSuperAdmin ? ", or create a company below." : "."}
          </p>
          {user.isSuperAdmin && (
            <Button asChild>
              <Link href="/companies/new">Create a company</Link>
            </Button>
          )}
        </CardContent>
      </Card>
    );
  }

  const supabase = await createClient();
  const { count: activeEmployeeCount } = await supabase
    .from("employees")
    .select("id", { count: "exact", head: true })
    .eq("company_id", activeCompany.companyId)
    .eq("status", "active");

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-xl font-semibold text-foreground">{activeCompany.companyName}</h1>
        <p className="text-sm text-text-muted">Financial year {financialYearLabel()}</p>
      </div>

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <Card>
          <CardHeader className="pb-1">
            <CardTitle className="text-sm text-text-muted">Active employees</CardTitle>
          </CardHeader>
          <CardContent className="text-2xl font-semibold text-foreground">
            {activeEmployeeCount ?? 0}
          </CardContent>
        </Card>
        <Card>
          <CardHeader className="pb-1">
            <CardTitle className="text-sm text-text-muted">Current month payroll</CardTitle>
          </CardHeader>
          <CardContent className="text-2xl font-semibold text-text-muted">Not run yet</CardContent>
        </Card>
        <Card>
          <CardHeader className="pb-1">
            <CardTitle className="text-sm text-text-muted">Pending declarations</CardTitle>
          </CardHeader>
          <CardContent className="text-2xl font-semibold text-text-muted">—</CardContent>
        </Card>
        <Card>
          <CardHeader className="pb-1">
            <CardTitle className="text-sm text-text-muted">Payroll exceptions</CardTitle>
          </CardHeader>
          <CardContent className="text-2xl font-semibold text-text-muted">—</CardContent>
        </Card>
      </div>

      <Card>
        <CardHeader>
          <CardTitle>What&apos;s next</CardTitle>
        </CardHeader>
        <CardContent className="text-sm text-text-muted">
          Payroll processing, compensation, and tax dashboards are built in Phase 2 and Phase 3. This
          Phase 1 dashboard shows live employee counts only — payroll totals, declarations, and
          exceptions will populate once those modules are built.
        </CardContent>
      </Card>
    </div>
  );
}
