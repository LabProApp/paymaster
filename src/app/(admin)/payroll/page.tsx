import Link from "next/link";
import { requireAdminUser } from "@/lib/auth/session";
import { getActiveCompany } from "@/lib/auth/company-context";
import { createClient } from "@/lib/supabase/server";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { formatPeriodLabel } from "@/lib/payroll/period";
import { NewRunForm } from "./new-run-form";

const STATUS_VARIANT: Record<string, "success" | "warning" | "danger" | "neutral"> = {
  draft: "neutral",
  calculated: "neutral",
  submitted: "warning",
  approved: "warning",
  finalized: "success",
  paid: "success",
  cancelled: "danger",
};

export default async function PayrollPage() {
  const user = await requireAdminUser();
  const activeCompany = await getActiveCompany(user);
  if (!activeCompany) return <p className="text-sm text-text-muted">No active company selected.</p>;

  const supabase = await createClient();
  const { data: runs } = await supabase
    .from("payroll_runs")
    .select("id, period_month, status")
    .eq("company_id", activeCompany.companyId)
    .order("period_month", { ascending: false });

  const canStartRun = user.isSuperAdmin || ["company_admin", "payroll_admin"].includes(activeCompany.roleCode);
  const defaultMonth = new Date().toISOString().slice(0, 7);

  return (
    <div className="mx-auto max-w-3xl space-y-6">
      <h1 className="text-xl font-semibold text-foreground">Payroll</h1>

      {canStartRun && (
        <Card>
          <CardHeader>
            <CardTitle>Start a payroll run</CardTitle>
          </CardHeader>
          <CardContent>
            <NewRunForm defaultMonth={defaultMonth} />
          </CardContent>
        </Card>
      )}

      <Card>
        <CardHeader>
          <CardTitle>Payroll runs</CardTitle>
        </CardHeader>
        <CardContent>
          <ul className="divide-y divide-border">
            {(runs ?? []).map((run) => (
              <li key={run.id} className="flex items-center justify-between py-3">
                <Link href={`/payroll/${run.id}`} className="font-medium text-primary hover:underline">
                  {formatPeriodLabel((run.period_month as string).slice(0, 7))}
                </Link>
                <Badge variant={STATUS_VARIANT[run.status] ?? "neutral"}>{run.status}</Badge>
              </li>
            ))}
            {(runs ?? []).length === 0 && (
              <li className="py-8 text-center text-sm text-text-muted">No payroll runs yet.</li>
            )}
          </ul>
        </CardContent>
      </Card>
    </div>
  );
}
