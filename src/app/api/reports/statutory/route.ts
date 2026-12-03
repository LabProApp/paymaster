import { NextRequest } from "next/server";
import { requireAdminUser } from "@/lib/auth/session";
import { getActiveCompany } from "@/lib/auth/company-context";
import { createClient } from "@/lib/supabase/server";
import { buildWorkbook, workbookResponse } from "@/lib/reports/excel";
import { logReportExport } from "@/lib/reports/audit";
import { formatPeriodLabel } from "@/lib/payroll/period";

interface LineItem {
  code: string;
  name: string;
  category: string;
  amount: number;
}

interface RunEmployeeRow {
  employee_snapshot: { employee_code: string; first_name: string; last_name: string | null };
  line_items: LineItem[];
}

function sumByCodeSubstring(items: LineItem[], substrings: string[]): number {
  return items
    .filter((i) => substrings.some((s) => i.code.toUpperCase().includes(s)))
    .reduce((sum, i) => sum + i.amount, 0);
}

export async function GET(request: NextRequest) {
  const user = await requireAdminUser();
  const activeCompany = await getActiveCompany(user);
  if (!activeCompany) return new Response("No active company selected.", { status: 400 });
  const allowed = user.isSuperAdmin || ["company_admin", "payroll_admin"].includes(activeCompany.roleCode);
  if (!allowed) return new Response("Not authorized.", { status: 403 });

  const runId = request.nextUrl.searchParams.get("runId");
  if (!runId) return new Response("runId is required.", { status: 400 });

  const supabase = await createClient();
  const { data: run } = await supabase
    .from("payroll_runs")
    .select("id, period_month")
    .eq("id", runId)
    .eq("company_id", activeCompany.companyId)
    .maybeSingle();
  if (!run) return new Response("Payroll run not found.", { status: 404 });

  const { data: rowsRaw } = await supabase
    .from("payroll_run_employees")
    .select("employee_snapshot, line_items")
    .eq("payroll_run_id", runId);
  const rows = (rowsRaw ?? []) as unknown as RunEmployeeRow[];

  const workbook = await buildWorkbook(
    "Statutory Contributions",
    [
      { header: "Employee Code", key: "code", width: 16 },
      { header: "Name", key: "name", width: 24 },
      { header: "Employee PF", key: "eePf", width: 14 },
      { header: "Employer PF", key: "erPf", width: 14 },
      { header: "ESI", key: "esi", width: 14 },
      { header: "Professional Tax", key: "pt", width: 16 },
    ],
    rows.map((r) => ({
      code: r.employee_snapshot.employee_code,
      name: `${r.employee_snapshot.first_name} ${r.employee_snapshot.last_name ?? ""}`.trim(),
      eePf: sumByCodeSubstring(r.line_items, ["EMP_PF", "EE_PF"]),
      erPf: sumByCodeSubstring(r.line_items, ["ER_PF"]),
      esi: sumByCodeSubstring(r.line_items, ["ESI"]),
      pt: sumByCodeSubstring(r.line_items, ["_PT", "PTAX"]),
    })),
  );

  await logReportExport(supabase, activeCompany.companyId, user.id, "statutory_contributions", rows.length);

  const label = formatPeriodLabel(run.period_month as unknown as string).replace(/\s+/g, "_");
  return workbookResponse(workbook, `statutory-${label}.xlsx`);
}
