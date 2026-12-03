import { notFound } from "next/navigation";
import Link from "next/link";
import { requireAdminUser } from "@/lib/auth/session";
import { getActiveCompany } from "@/lib/auth/company-context";
import { createClient } from "@/lib/supabase/server";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { formatINR } from "@/lib/utils";
import { formatPeriodLabel } from "@/lib/payroll/period";
import {
  calculatePayrollRun,
  submitPayrollRun,
  approvePayrollRun,
  rejectPayrollRun,
  finalizePayrollRun,
  markPayrollRunPaid,
  cancelPayrollRun,
} from "../actions";
import { PaidDaysForm } from "./paid-days-form";
import { AdjustmentForm } from "./adjustment-form";

export default async function PayrollRunDetailPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const user = await requireAdminUser();
  const activeCompany = await getActiveCompany(user);
  if (!activeCompany) return <p className="text-sm text-text-muted">No active company selected.</p>;

  const supabase = await createClient();
  const { data: run } = await supabase
    .from("payroll_runs")
    .select("*")
    .eq("id", id)
    .eq("company_id", activeCompany.companyId)
    .single();
  if (!run) notFound();

  const { data: lines } = await supabase
    .from("payroll_run_employees")
    .select("*")
    .eq("payroll_run_id", id)
    .order("employee_snapshot->>first_name");

  const { data: employees } = await supabase
    .from("employees")
    .select("id, first_name, last_name, employee_code")
    .eq("company_id", activeCompany.companyId)
    .eq("status", "active")
    .order("first_name");

  const canProcess = user.isSuperAdmin || ["company_admin", "payroll_admin"].includes(activeCompany.roleCode);
  const canApprove = user.isSuperAdmin || ["company_admin", "approver"].includes(activeCompany.roleCode);

  const totals = (lines ?? []).reduce(
    (acc, l) => ({
      gross: acc.gross + Number(l.gross_earnings),
      deductions: acc.deductions + Number(l.total_deductions),
      employer: acc.employer + Number(l.employer_contributions),
      net: acc.net + Number(l.net_pay),
    }),
    { gross: 0, deductions: 0, employer: 0, net: 0 },
  );

  const calculateAction = calculatePayrollRun.bind(null, id);
  const submitAction = submitPayrollRun.bind(null, id);
  const approveAction = approvePayrollRun.bind(null, id);
  const rejectAction = rejectPayrollRun.bind(null, id);
  const finalizeAction = finalizePayrollRun.bind(null, id);
  const cancelAction = cancelPayrollRun.bind(null, id);
  const markPaidAction = markPayrollRunPaid.bind(null, id);

  return (
    <div className="mx-auto max-w-5xl space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-xl font-semibold text-foreground">
            {formatPeriodLabel((run.period_month as string).slice(0, 7))}
          </h1>
          <p className="text-sm text-text-muted">FY {run.financial_year}</p>
        </div>
        <Badge variant={run.status === "finalized" || run.status === "paid" ? "success" : "neutral"}>{run.status}</Badge>
      </div>

      {run.notes && (
        <Card>
          <CardContent className="whitespace-pre-wrap pt-6 text-sm text-warning">{run.notes}</CardContent>
        </Card>
      )}

      <div className="flex flex-wrap gap-2">
        {canProcess && ["draft", "calculated"].includes(run.status) && (
          <form action={calculateAction}>
            <Button type="submit">{run.status === "draft" ? "Calculate" : "Recalculate"}</Button>
          </form>
        )}
        {canProcess && run.status === "calculated" && (
          <form action={submitAction}>
            <Button type="submit" variant="outline">
              Submit for approval
            </Button>
          </form>
        )}
        {canApprove && run.status === "submitted" && (
          <>
            <form action={approveAction}>
              <Button type="submit">Approve</Button>
            </form>
            <form action={rejectAction}>
              <Button type="submit" variant="outline">
                Reject
              </Button>
            </form>
          </>
        )}
        {canProcess && run.status === "approved" && (
          <form action={finalizeAction}>
            <Button type="submit">Finalize &amp; generate payslips</Button>
          </form>
        )}
        {canProcess && ["draft", "calculated"].includes(run.status) && (
          <form action={cancelAction}>
            <Button type="submit" variant="ghost">
              Cancel run
            </Button>
          </form>
        )}
      </div>

      {canProcess && run.status === "finalized" && (
        <Card>
          <CardHeader>
            <CardTitle>Mark as paid</CardTitle>
          </CardHeader>
          <CardContent>
            <form action={markPaidAction} className="flex items-end gap-3">
              <div className="space-y-1.5">
                <label className="text-xs text-text-muted">Payment date</label>
                <input type="date" name="paymentDate" className="h-9 rounded-md border border-border px-2 text-sm" required />
              </div>
              <div className="space-y-1.5">
                <label className="text-xs text-text-muted">Payment reference</label>
                <input name="paymentReference" className="h-9 rounded-md border border-border px-2 text-sm" />
              </div>
              <Button type="submit">Mark paid</Button>
            </form>
          </CardContent>
        </Card>
      )}

      {run.status === "paid" && (
        <p className="text-sm text-text-muted">
          Paid on {run.payment_date} {run.payment_reference ? `· Ref: ${run.payment_reference}` : ""}
        </p>
      )}

      <div className="grid grid-cols-4 gap-4">
        <Stat label="Gross earnings" value={totals.gross} />
        <Stat label="Deductions" value={totals.deductions} />
        <Stat label="Employer contributions" value={totals.employer} />
        <Stat label="Net pay" value={totals.net} />
      </div>

      <Card>
        <CardHeader>
          <CardTitle>Employees ({(lines ?? []).length})</CardTitle>
        </CardHeader>
        <CardContent className="p-0">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Employee</TableHead>
                <TableHead>Paid days</TableHead>
                <TableHead>Gross</TableHead>
                <TableHead>Deductions</TableHead>
                <TableHead>Net pay</TableHead>
                <TableHead></TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {(lines ?? []).map((l) => (
                <TableRow key={l.id}>
                  <TableCell>
                    {l.employee_snapshot?.first_name} {l.employee_snapshot?.last_name ?? ""}
                    <div className="text-xs text-text-muted">{l.employee_snapshot?.employee_code}</div>
                  </TableCell>
                  <TableCell>
                    {["draft", "calculated"].includes(run.status) && canProcess ? (
                      <PaidDaysForm runId={id} employeeId={l.employee_id} currentPaidDays={Number(l.paid_days)} />
                    ) : (
                      `${l.paid_days}/${l.total_days}`
                    )}
                  </TableCell>
                  <TableCell>{formatINR(l.gross_earnings)}</TableCell>
                  <TableCell>{formatINR(l.total_deductions)}</TableCell>
                  <TableCell className="font-medium">{formatINR(l.net_pay)}</TableCell>
                  <TableCell>
                    <Link href={`/payroll/${id}/employees/${l.employee_id}`} className="text-sm text-primary hover:underline">
                      Details
                    </Link>
                  </TableCell>
                </TableRow>
              ))}
              {(lines ?? []).length === 0 && (
                <TableRow>
                  <TableCell colSpan={6} className="py-10 text-center text-text-muted">
                    No employees calculated yet. Click Calculate above.
                  </TableCell>
                </TableRow>
              )}
            </TableBody>
          </Table>
        </CardContent>
      </Card>

      {canProcess && ["draft", "calculated"].includes(run.status) && (
        <Card>
          <CardHeader>
            <CardTitle>Add one-time earning or deduction</CardTitle>
          </CardHeader>
          <CardContent>
            <AdjustmentForm runId={id} employees={employees ?? []} />
            <p className="mt-2 text-xs text-text-muted">
              After adding an adjustment, click Calculate/Recalculate above to apply it.
            </p>
          </CardContent>
        </Card>
      )}
    </div>
  );
}

function Stat({ label, value }: { label: string; value: number }) {
  return (
    <Card>
      <CardHeader className="pb-1">
        <CardTitle className="text-sm text-text-muted">{label}</CardTitle>
      </CardHeader>
      <CardContent className="text-xl font-semibold">{formatINR(value)}</CardContent>
    </Card>
  );
}
