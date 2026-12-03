import { notFound } from "next/navigation";
import Link from "next/link";
import { requireAdminUser } from "@/lib/auth/session";
import { getActiveCompany } from "@/lib/auth/company-context";
import { createClient } from "@/lib/supabase/server";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Table, TableBody, TableCell, TableRow } from "@/components/ui/table";
import { Button } from "@/components/ui/button";
import { formatINR } from "@/lib/utils";
import { formatPeriodLabel } from "@/lib/payroll/period";

export default async function PayrollEmployeeDetailPage({
  params,
}: {
  params: Promise<{ id: string; employeeId: string }>;
}) {
  const { id, employeeId } = await params;
  const user = await requireAdminUser();
  const activeCompany = await getActiveCompany(user);
  if (!activeCompany) return <p className="text-sm text-text-muted">No active company selected.</p>;

  const supabase = await createClient();
  const { data: run } = await supabase
    .from("payroll_runs")
    .select("id, period_month, status")
    .eq("id", id)
    .eq("company_id", activeCompany.companyId)
    .single();
  if (!run) notFound();

  const { data: line } = await supabase
    .from("payroll_run_employees")
    .select("*")
    .eq("payroll_run_id", id)
    .eq("employee_id", employeeId)
    .single();
  if (!line) notFound();

  const lineItems = line.line_items as Array<{ name: string; category: string; amount: number }>;
  const earnings = lineItems.filter((l) => l.category === "earning" || l.category === "reimbursement");
  const deductions = lineItems.filter((l) => l.category === "deduction");
  const employerContributions = lineItems.filter((l) => l.category === "employer_contribution");

  const canDownload = run.status === "finalized" || run.status === "paid";

  return (
    <div className="mx-auto max-w-2xl space-y-6">
      <div>
        <Link href={`/payroll/${id}`} className="text-sm text-primary hover:underline">
          ← Back to payroll run
        </Link>
        <h1 className="mt-2 text-xl font-semibold text-foreground">
          {line.employee_snapshot.first_name} {line.employee_snapshot.last_name ?? ""}
        </h1>
        <p className="text-sm text-text-muted">
          {line.employee_snapshot.employee_code} · {formatPeriodLabel((run.period_month as string).slice(0, 7))} · Paid{" "}
          {line.paid_days}/{line.total_days} days
        </p>
      </div>

      {canDownload && (
        <Button asChild variant="outline">
          <a href={`/api/payslips/${line.id}`} target="_blank" rel="noreferrer">
            Download payslip PDF
          </a>
        </Button>
      )}

      <LineItemCard title="Earnings" items={earnings} />
      <LineItemCard title="Deductions" items={deductions} />
      <LineItemCard title="Employer contributions" items={employerContributions} />

      <Card>
        <CardContent className="grid grid-cols-3 gap-4 pt-6 text-sm">
          <div>
            <p className="text-text-muted">Gross earnings</p>
            <p className="font-semibold">{formatINR(line.gross_earnings)}</p>
          </div>
          <div>
            <p className="text-text-muted">Total deductions</p>
            <p className="font-semibold">{formatINR(line.total_deductions)}</p>
          </div>
          <div>
            <p className="text-text-muted">Net pay</p>
            <p className="font-semibold text-primary-dark">{formatINR(line.net_pay)}</p>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}

function LineItemCard({ title, items }: { title: string; items: Array<{ name: string; amount: number }> }) {
  if (items.length === 0) return null;
  return (
    <Card>
      <CardHeader>
        <CardTitle>{title}</CardTitle>
      </CardHeader>
      <CardContent className="p-0">
        <Table>
          <TableBody>
            {items.map((item, idx) => (
              <TableRow key={idx}>
                <TableCell>{item.name}</TableCell>
                <TableCell className="text-right">{formatINR(item.amount)}</TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </CardContent>
    </Card>
  );
}
