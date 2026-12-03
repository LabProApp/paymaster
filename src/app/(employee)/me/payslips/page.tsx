import { requireUser } from "@/lib/auth/session";
import { createClient } from "@/lib/supabase/server";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { formatINR } from "@/lib/utils";
import { formatPeriodLabel } from "@/lib/payroll/period";

export default async function MyPayslipsPage() {
  const user = await requireUser();
  const supabase = await createClient();

  const { data: employee } = await supabase.from("employees").select("id").eq("user_id", user.id).maybeSingle();

  if (!employee) {
    return (
      <Card>
        <CardHeader>
          <CardTitle>My Payslips</CardTitle>
        </CardHeader>
        <CardContent className="text-sm text-text-muted">No employee record linked to your account yet.</CardContent>
      </Card>
    );
  }

  const { data: linesRaw } = await supabase
    .from("payroll_run_employees")
    .select("id, net_pay, gross_earnings, payroll_runs!inner(period_month, status)")
    .eq("employee_id", employee.id)
    .in("payroll_runs.status", ["finalized", "paid"])
    .order("payroll_runs(period_month)", { ascending: false });

  // supabase-js infers the joined relation as an array without a Database
  // generic; payroll_runs is joined on its primary key via !inner.
  const lines = (linesRaw ?? []) as unknown as Array<{
    id: string;
    net_pay: number;
    gross_earnings: number;
    payroll_runs: { period_month: string; status: string };
  }>;

  return (
    <Card>
      <CardHeader>
        <CardTitle>My Payslips</CardTitle>
      </CardHeader>
      <CardContent className="space-y-3">
        {lines.map((l) => (
          <div key={l.id} className="flex items-center justify-between rounded-md border border-border px-4 py-3">
            <div>
              <p className="font-medium">{formatPeriodLabel((l.payroll_runs.period_month as string).slice(0, 7))}</p>
              <p className="text-sm text-text-muted">Net pay {formatINR(l.net_pay)}</p>
            </div>
            <Button asChild variant="outline" size="sm">
              <a href={`/api/payslips/${l.id}`} target="_blank" rel="noreferrer">
                Download PDF
              </a>
            </Button>
          </div>
        ))}
        {lines.length === 0 && <p className="text-sm text-text-muted">No payslips available yet.</p>}
      </CardContent>
    </Card>
  );
}
