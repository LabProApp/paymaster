import { NextResponse } from "next/server";
import { renderToBuffer } from "@react-pdf/renderer";
import { createClient } from "@/lib/supabase/server";
import { requireUser } from "@/lib/auth/session";
import { PayslipDocument } from "@/lib/pdf/payslip-document";
import { amountInWords } from "@/lib/pdf/number-to-words";
import { formatPeriodLabel } from "@/lib/payroll/period";

/**
 * Streams a payslip PDF for a finalized/paid payroll run line. Access is
 * enforced by Postgres RLS on payroll_run_employees (staff with
 * payroll.view, or the employee for their own finalized/paid payslip) —
 * this route does no additional authorization beyond requiring a session.
 */
export async function GET(_request: Request, { params }: { params: Promise<{ lineId: string }> }) {
  const { lineId } = await params;
  await requireUser();

  const supabase = await createClient();
  const { data: line } = await supabase
    .from("payroll_run_employees")
    .select("*, payroll_runs(period_month, status, company_id)")
    .eq("id", lineId)
    .single();

  if (!line || !["finalized", "paid"].includes(line.payroll_runs?.status)) {
    return NextResponse.json({ error: "Payslip not found or not yet available." }, { status: 404 });
  }

  const { data: employeeRaw } = await supabase
    .from("employees")
    .select("date_of_joining, departments(name), designations(name)")
    .eq("id", line.employee_id)
    .single();
  const employee = employeeRaw as unknown as {
    date_of_joining: string;
    departments: { name: string } | null;
    designations: { name: string } | null;
  } | null;

  const { data: company } = await supabase
    .from("companies")
    .select("display_name, address")
    .eq("id", line.payroll_runs.company_id)
    .single();

  const lineItems = line.line_items as Array<{ name: string; category: string; amount: number }>;
  const earnings = lineItems.filter((l) => l.category === "earning" || l.category === "reimbursement");
  const deductions = lineItems.filter((l) => l.category === "deduction");

  const pdfBuffer = await renderToBuffer(
    <PayslipDocument
      companyName={company?.display_name ?? "Company"}
      companyAddress={
        company?.address && typeof company.address === "object"
          ? ((company.address as Record<string, unknown>).line1 as string | undefined)
          : undefined
      }
      periodLabel={formatPeriodLabel((line.payroll_runs.period_month as string).slice(0, 7))}
      employeeName={`${line.employee_snapshot.first_name} ${line.employee_snapshot.last_name ?? ""}`.trim()}
      employeeCode={line.employee_snapshot.employee_code}
      designation={employee?.designations?.name}
      department={employee?.departments?.name}
      dateOfJoining={employee?.date_of_joining}
      paidDays={Number(line.paid_days)}
      totalDays={Number(line.total_days)}
      earnings={earnings}
      deductions={deductions}
      grossEarnings={Number(line.gross_earnings)}
      totalDeductions={Number(line.total_deductions)}
      netPay={Number(line.net_pay)}
      netPayInWords={amountInWords(Number(line.net_pay))}
    />,
  );

  return new NextResponse(new Uint8Array(pdfBuffer), {
    headers: {
      "Content-Type": "application/pdf",
      "Content-Disposition": `inline; filename="payslip-${line.employee_snapshot.employee_code}-${(line.payroll_runs.period_month as string).slice(0, 7)}.pdf"`,
      "Cache-Control": "private, no-store",
    },
  });
}
