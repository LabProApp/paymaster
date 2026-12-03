import Link from "next/link";
import { requireAdminUser } from "@/lib/auth/session";
import { getActiveCompany } from "@/lib/auth/company-context";
import { createClient } from "@/lib/supabase/server";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { formatPeriodLabel } from "@/lib/payroll/period";
import { financialYearLabel } from "@/lib/utils";

export default async function ReportsPage() {
  const user = await requireAdminUser();
  const activeCompany = await getActiveCompany(user);
  if (!activeCompany) {
    return (
      <Card>
        <CardContent className="pt-6 text-sm text-text-muted">Select a company to view reports.</CardContent>
      </Card>
    );
  }

  const supabase = await createClient();
  const { data: runsRaw } = await supabase
    .from("payroll_runs")
    .select("id, period_month, status")
    .eq("company_id", activeCompany.companyId)
    .order("period_month", { ascending: false })
    .limit(24);
  const runs = (runsRaw ?? []) as unknown as Array<{ id: string; period_month: string; status: string }>;

  const financialYear = financialYearLabel();

  return (
    <div className="mx-auto max-w-4xl space-y-6">
      <div>
        <h1 className="text-xl font-semibold text-foreground">Reports</h1>
        <p className="text-sm text-text-muted">
          Excel exports with formula-injection protection. Every export is written to the audit log.
        </p>
      </div>

      <Card>
        <CardHeader>
          <CardTitle>Company-wide</CardTitle>
        </CardHeader>
        <CardContent className="space-y-2 text-sm">
          <ReportLink href="/api/reports/salary-register" label="Salary register (current CTC structures)" />
          <ReportLink
            href={`/api/reports/declarations?financialYear=${financialYear}`}
            label={`Declaration status (FY ${financialYear})`}
          />
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>Per payroll run</CardTitle>
        </CardHeader>
        <CardContent>
          <table className="w-full text-sm">
            <thead>
              <tr className="border-b border-border text-left text-text-muted">
                <th className="py-2">Period</th>
                <th className="py-2">Status</th>
                <th className="py-2">Exports</th>
              </tr>
            </thead>
            <tbody>
              {runs.map((run) => (
                <tr key={run.id} className="border-b border-border">
                  <td className="py-2">{formatPeriodLabel(run.period_month)}</td>
                  <td className="py-2 capitalize">{run.status}</td>
                  <td className="py-2 space-x-3">
                    <ReportLink href={`/api/reports/payroll-register?runId=${run.id}`} label="Payroll register" inline />
                    <ReportLink href={`/api/reports/statutory?runId=${run.id}`} label="EPF/ESI/PT" inline />
                  </td>
                </tr>
              ))}
              {runs.length === 0 && (
                <tr>
                  <td colSpan={3} className="py-4 text-text-muted">
                    No payroll runs yet.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </CardContent>
      </Card>

      <Card>
        <CardContent className="pt-6 text-xs text-text-muted">
          Not yet built: bank payment prep file, variance/joiners-exits/reimbursement reports, F&amp;F settlement
          report, and annual (all-employee) tax forecast summary. See README for the current list of what is and
          isn&apos;t implemented.
        </CardContent>
      </Card>
    </div>
  );
}

function ReportLink({ href, label, inline }: { href: string; label: string; inline?: boolean }) {
  return (
    <Link
      href={href}
      className={inline ? "text-primary underline" : "block text-primary underline"}
      prefetch={false}
    >
      {label}
    </Link>
  );
}
