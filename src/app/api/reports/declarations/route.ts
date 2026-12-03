import { NextRequest } from "next/server";
import { requireAdminUser } from "@/lib/auth/session";
import { getActiveCompany } from "@/lib/auth/company-context";
import { createClient } from "@/lib/supabase/server";
import { buildWorkbook, workbookResponse } from "@/lib/reports/excel";
import { logReportExport } from "@/lib/reports/audit";
import { financialYearLabel } from "@/lib/utils";

interface DeclarationRow {
  section_code: string;
  declared_amount: number;
  approved_amount: number | null;
  status: string;
  proof_submitted: boolean;
  employees: { employee_code: string; first_name: string; last_name: string | null } | null;
}

export async function GET(request: NextRequest) {
  const user = await requireAdminUser();
  const activeCompany = await getActiveCompany(user);
  if (!activeCompany) return new Response("No active company selected.", { status: 400 });
  // Matches the 'reports.export' permission holders (company_admin, payroll_admin) — approver
  // can view and review declarations but exporting data is a distinct, narrower permission.
  const allowed = user.isSuperAdmin || ["company_admin", "payroll_admin"].includes(activeCompany.roleCode);
  if (!allowed) return new Response("Not authorized.", { status: 403 });

  const financialYear = request.nextUrl.searchParams.get("financialYear") || financialYearLabel();

  const supabase = await createClient();
  const { data: rowsRaw } = await supabase
    .from("employee_tax_declarations")
    .select("section_code, declared_amount, approved_amount, status, proof_submitted, employees!inner(employee_code, first_name, last_name, company_id)")
    .eq("financial_year", financialYear)
    .eq("employees.company_id", activeCompany.companyId);
  const rows = (rowsRaw ?? []) as unknown as DeclarationRow[];

  const workbook = await buildWorkbook(
    "Declaration Status",
    [
      { header: "Employee Code", key: "code", width: 16 },
      { header: "Name", key: "name", width: 24 },
      { header: "Section", key: "section", width: 12 },
      { header: "Declared Amount", key: "declared", width: 16 },
      { header: "Approved Amount", key: "approved", width: 16 },
      { header: "Status", key: "status", width: 16 },
      { header: "Proof Submitted", key: "proof", width: 14 },
    ],
    rows.map((r) => ({
      code: r.employees?.employee_code ?? "",
      name: `${r.employees?.first_name ?? ""} ${r.employees?.last_name ?? ""}`.trim(),
      section: r.section_code,
      declared: Number(r.declared_amount),
      approved: r.approved_amount === null ? "" : Number(r.approved_amount),
      status: r.status,
      proof: r.proof_submitted ? "Yes" : "No",
    })),
  );

  await logReportExport(supabase, activeCompany.companyId, user.id, "declaration_status", rows.length);
  return workbookResponse(workbook, `declaration-status-${financialYear}.xlsx`);
}
