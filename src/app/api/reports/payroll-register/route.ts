import { NextRequest } from "next/server";
import { requireAdminUser } from "@/lib/auth/session";
import { getActiveCompany } from "@/lib/auth/company-context";
import { createClient } from "@/lib/supabase/server";
import { buildWorkbook, workbookResponse } from "@/lib/reports/excel";
import { logReportExport } from "@/lib/reports/audit";
import { formatPeriodLabel } from "@/lib/payroll/period";

interface RunEmployeeRow {
  employee_id: string;
  employee_snapshot: {
    employee_code: string;
    first_name: string;
    last_name: string | null;
    department: string | null;
    designation: string | null;
  };
  paid_days: number;
  total_days: number;
  lop_days: number;
  gross_earnings: number;
  total_deductions: number;
  employer_contributions: number;
  tds_amount: number;
  net_pay: number;
  has_exception: boolean;
}

export async function GET(request: NextRequest) {
  const user = await requireAdminUser();
  const activeCompany = await getActiveCompany(user);
  if (!activeCompany) return new Response("No active company selected.", { status: 400 });
  // Matches the 'reports.export' permission holders (company_admin, payroll_admin) — approver
  // can view and approve payroll but exporting data is a distinct, narrower permission.
  const allowed = user.isSuperAdmin || ["company_admin", "payroll_admin"].includes(activeCompany.roleCode);
  if (!allowed) return new Response("Not authorized.", { status: 403 });

  const runId = request.nextUrl.searchParams.get("runId");
  if (!runId) return new Response("runId is required.", { status: 400 });

  const supabase = await createClient();
  const { data: run } = await supabase
    .from("payroll_runs")
    .select("id, company_id, period_month, status")
    .eq("id", runId)
    .eq("company_id", activeCompany.companyId)
    .maybeSingle();
  if (!run) return new Response("Payroll run not found.", { status: 404 });

  const { data: rowsRaw } = await supabase
    .from("payroll_run_employees")
    .select(
      "employee_id, employee_snapshot, paid_days, total_days, lop_days, gross_earnings, total_deductions, employer_contributions, tds_amount, net_pay, has_exception",
    )
    .eq("payroll_run_id", runId);
  const rows = (rowsRaw ?? []) as unknown as RunEmployeeRow[];

  const workbook = await buildWorkbook(
    "Payroll Register",
    [
      { header: "Employee Code", key: "code", width: 16 },
      { header: "Name", key: "name", width: 24 },
      { header: "Department", key: "department", width: 18 },
      { header: "Designation", key: "designation", width: 18 },
      { header: "Paid Days", key: "paidDays", width: 10 },
      { header: "LOP Days", key: "lopDays", width: 10 },
      { header: "Gross Earnings", key: "gross", width: 16 },
      { header: "Total Deductions", key: "deductions", width: 16 },
      { header: "Employer Contributions", key: "employerContrib", width: 20 },
      { header: "TDS", key: "tds", width: 12 },
      { header: "Net Pay", key: "netPay", width: 14 },
      { header: "Exception?", key: "exception", width: 10 },
    ],
    rows.map((r) => ({
      code: r.employee_snapshot.employee_code,
      name: `${r.employee_snapshot.first_name} ${r.employee_snapshot.last_name ?? ""}`.trim(),
      department: r.employee_snapshot.department ?? "",
      designation: r.employee_snapshot.designation ?? "",
      paidDays: r.paid_days,
      lopDays: r.lop_days,
      gross: r.gross_earnings,
      deductions: r.total_deductions,
      employerContrib: r.employer_contributions,
      tds: r.tds_amount,
      netPay: r.net_pay,
      exception: r.has_exception ? "Yes" : "No",
    })),
  );

  await logReportExport(supabase, activeCompany.companyId, user.id, "payroll_register", rows.length);

  const label = formatPeriodLabel(run.period_month as unknown as string).replace(/\s+/g, "_");
  return workbookResponse(workbook, `payroll-register-${label}.xlsx`);
}
