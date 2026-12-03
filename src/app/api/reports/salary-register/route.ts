import { requireAdminUser } from "@/lib/auth/session";
import { getActiveCompany } from "@/lib/auth/company-context";
import { createClient } from "@/lib/supabase/server";
import { buildWorkbook, workbookResponse } from "@/lib/reports/excel";
import { logReportExport } from "@/lib/reports/audit";
import { loadTemplateComponents } from "@/lib/compensation/loaders";
import { resolveSalaryStructure, SalaryStructureError } from "@/lib/payroll/calculation";
import { maskAccountNumber, maskPan } from "@/lib/employees/mask";

interface EmployeeAssignmentRow {
  id: string;
  employee_code: string;
  first_name: string;
  last_name: string | null;
  pan_number: string | null;
  bank_account_number: string | null;
  employee_salary_assignments: Array<{ template_id: string; annual_ctc: number; effective_to: string | null }>;
}

export async function GET() {
  const user = await requireAdminUser();
  const activeCompany = await getActiveCompany(user);
  if (!activeCompany) return new Response("No active company selected.", { status: 400 });
  const allowed = user.isSuperAdmin || ["company_admin", "payroll_admin"].includes(activeCompany.roleCode);
  if (!allowed) return new Response("Not authorized.", { status: 403 });

  const supabase = await createClient();
  const { data: employeesRaw } = await supabase
    .from("employees")
    .select(
      "id, employee_code, first_name, last_name, pan_number, bank_account_number, employee_salary_assignments(template_id, annual_ctc, effective_to)",
    )
    .eq("company_id", activeCompany.companyId)
    .eq("status", "active");
  const employees = (employeesRaw ?? []) as unknown as EmployeeAssignmentRow[];

  const templateCache = new Map<string, Awaited<ReturnType<typeof loadTemplateComponents>>>();
  const rows: Record<string, unknown>[] = [];

  for (const emp of employees) {
    const current = (emp.employee_salary_assignments ?? []).find((a) => a.effective_to === null);
    if (!current) {
      rows.push({
        code: emp.employee_code,
        name: `${emp.first_name} ${emp.last_name ?? ""}`.trim(),
        pan: maskPan(emp.pan_number),
        bank: maskAccountNumber(emp.bank_account_number),
        annualCtc: "",
        basic: "",
        hra: "",
        gross: "",
        note: "No current salary assignment",
      });
      continue;
    }

    let components = templateCache.get(current.template_id);
    if (!components) {
      components = await loadTemplateComponents(supabase, current.template_id);
      templateCache.set(current.template_id, components);
    }

    try {
      const resolution = resolveSalaryStructure(Number(current.annual_ctc), components);
      const basic = resolution.components.find((c) => c.code === "BASIC")?.annualAmount.toNumber() ?? 0;
      const hra = resolution.components.find((c) => c.code === "HRA")?.annualAmount.toNumber() ?? 0;

      rows.push({
        code: emp.employee_code,
        name: `${emp.first_name} ${emp.last_name ?? ""}`.trim(),
        pan: maskPan(emp.pan_number),
        bank: maskAccountNumber(emp.bank_account_number),
        annualCtc: Number(current.annual_ctc),
        basic,
        hra,
        gross: resolution.annualGross.toNumber(),
        note: "",
      });
    } catch (err) {
      rows.push({
        code: emp.employee_code,
        name: `${emp.first_name} ${emp.last_name ?? ""}`.trim(),
        pan: maskPan(emp.pan_number),
        bank: maskAccountNumber(emp.bank_account_number),
        annualCtc: Number(current.annual_ctc),
        basic: "",
        hra: "",
        gross: "",
        note: err instanceof SalaryStructureError ? err.message : "Could not resolve structure",
      });
    }
  }

  const workbook = await buildWorkbook(
    "Salary Register",
    [
      { header: "Employee Code", key: "code", width: 16 },
      { header: "Name", key: "name", width: 24 },
      { header: "PAN (masked)", key: "pan", width: 14 },
      { header: "Bank Account (masked)", key: "bank", width: 20 },
      { header: "Annual CTC", key: "annualCtc", width: 16 },
      { header: "Annual Basic", key: "basic", width: 16 },
      { header: "Annual HRA", key: "hra", width: 16 },
      { header: "Annual Gross", key: "gross", width: 16 },
      { header: "Notes", key: "note", width: 30 },
    ],
    rows,
  );

  await logReportExport(supabase, activeCompany.companyId, user.id, "salary_register", rows.length);
  return workbookResponse(workbook, "salary-register.xlsx");
}
