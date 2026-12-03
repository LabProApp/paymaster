"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { requireAdminUser } from "@/lib/auth/session";
import { getActiveCompany } from "@/lib/auth/company-context";
import { loadTemplateComponents } from "@/lib/compensation/loaders";
import { resolveSalaryStructure, computeMonthlyPayroll, SalaryStructureError } from "@/lib/payroll/calculation";
import { daysInMonth, defaultPaidDays, financialYearForPeriod, formatPeriodLabel } from "@/lib/payroll/period";
import { sendEmail } from "@/lib/email/send";
import { payrollApprovalRequestEmail, payslipAvailableEmail } from "@/lib/email/templates";

export interface RunActionState {
  error?: string;
}

async function assertPermission(permission: "payroll.process" | "payroll.approve") {
  const user = await requireAdminUser();
  const activeCompany = await getActiveCompany(user);
  if (!activeCompany) throw new Error("No active company selected.");
  const allowed =
    user.isSuperAdmin ||
    activeCompany.roleCode === "company_admin" ||
    (permission === "payroll.process" && activeCompany.roleCode === "payroll_admin") ||
    (permission === "payroll.approve" && activeCompany.roleCode === "approver");
  if (!allowed) throw new Error("Not authorized for this action.");
  return { user, activeCompany };
}

export async function createPayrollRun(_prevState: RunActionState, formData: FormData): Promise<RunActionState> {
  const { user, activeCompany } = await assertPermission("payroll.process");
  const month = String(formData.get("periodMonth") ?? ""); // "YYYY-MM"
  if (!/^\d{4}-\d{2}$/.test(month)) return { error: "Choose a valid month." };

  const supabase = await createClient();
  const { data: company } = await supabase
    .from("companies")
    .select("financial_year_start_month")
    .eq("id", activeCompany.companyId)
    .single();

  const { data: existing } = await supabase
    .from("payroll_runs")
    .select("id")
    .eq("company_id", activeCompany.companyId)
    .eq("period_month", `${month}-01`)
    .neq("status", "cancelled")
    .maybeSingle();

  if (existing) return { error: "A payroll run already exists for this period." };

  const { data: run, error } = await supabase
    .from("payroll_runs")
    .insert({
      company_id: activeCompany.companyId,
      period_month: `${month}-01`,
      financial_year: financialYearForPeriod(month, company?.financial_year_start_month ?? 4),
      status: "draft",
      created_by: user.id,
    })
    .select("id")
    .single();

  if (error || !run) return { error: "Could not create the payroll run." };

  redirect(`/payroll/${run.id}`);
}

async function loadRunOrThrow(runId: string, companyId: string) {
  const supabase = await createClient();
  const { data: run } = await supabase.from("payroll_runs").select("*").eq("id", runId).eq("company_id", companyId).single();
  if (!run) throw new Error("Payroll run not found.");
  return run;
}

/**
 * Computes (or recomputes) every eligible employee's pay for this run.
 * Idempotent: existing paid_days overrides and adjustments are preserved,
 * only the derived amounts are replaced. Refuses to run against a
 * finalized/paid run so a corrected figure can never silently appear on an
 * already-issued payslip.
 */
export async function calculatePayrollRun(runId: string) {
  const { activeCompany } = await assertPermission("payroll.process");
  const supabase = await createClient();
  const run = await loadRunOrThrow(runId, activeCompany.companyId);

  if (run.status === "finalized" || run.status === "paid" || run.status === "cancelled") {
    throw new Error(`Cannot recalculate a ${run.status} payroll run.`);
  }

  const periodMonth = (run.period_month as string).slice(0, 7);
  const totalDays = daysInMonth(periodMonth);

  const { data: employeesRaw } = await supabase
    .from("employees")
    .select("id, employee_code, first_name, last_name, date_of_joining, date_of_exit, departments(name), designations(name)")
    .eq("company_id", activeCompany.companyId)
    .in("status", ["active", "on_leave"]);

  const employees = (employeesRaw ?? []) as unknown as Array<{
    id: string;
    employee_code: string;
    first_name: string;
    last_name: string | null;
    date_of_joining: string;
    date_of_exit: string | null;
    departments: { name: string } | null;
    designations: { name: string } | null;
  }>;

  const { data: existingRows } = await supabase
    .from("payroll_run_employees")
    .select("employee_id, paid_days")
    .eq("payroll_run_id", runId);
  const priorPaidDays = new Map((existingRows ?? []).map((r) => [r.employee_id, Number(r.paid_days)]));

  const { data: adjustmentRowsRaw } = await supabase
    .from("payroll_run_adjustments")
    .select("employee_id, label, category, amount, salary_components(code)")
    .eq("payroll_run_id", runId);
  // supabase-js infers the joined relation as an array without a Database
  // generic; salary_components is joined on its primary key (nullable FK).
  const adjustmentRows = (adjustmentRowsRaw ?? []) as unknown as Array<{
    employee_id: string;
    label: string;
    category: string;
    amount: number;
    salary_components: { code: string } | null;
  }>;
  const adjustmentsByEmployee = new Map<string, Array<{ code: string; name: string; category: string; amount: number }>>();
  for (const adj of adjustmentRows) {
    const list = adjustmentsByEmployee.get(adj.employee_id) ?? [];
    list.push({
      code: adj.salary_components?.code ?? "ADJUSTMENT",
      name: adj.label,
      category: adj.category,
      amount: Number(adj.amount),
    });
    adjustmentsByEmployee.set(adj.employee_id, list);
  }

  interface PayrollRunEmployeeRow {
    payroll_run_id: string;
    employee_id: string;
    employee_snapshot: Record<string, unknown>;
    paid_days: number;
    total_days: number;
    lop_days: number;
    gross_earnings: number;
    total_deductions: number;
    employer_contributions: number;
    tds_amount: number;
    net_pay: number;
    line_items: Array<{ code: string; name: string; category: string; amount: number }>;
    has_exception: boolean;
  }

  const resolutionCache = new Map<string, ReturnType<typeof resolveSalaryStructure>>();
  const rows: PayrollRunEmployeeRow[] = [];
  const exceptions: string[] = [];

  for (const emp of employees) {
    const { data: assignment } = await supabase
      .from("employee_salary_assignments")
      .select("template_id, annual_ctc")
      .eq("employee_id", emp.id)
      .lte("effective_from", run.period_month)
      .or(`effective_to.is.null,effective_to.gte.${run.period_month}`)
      .order("effective_from", { ascending: false })
      .limit(1)
      .maybeSingle();

    if (!assignment) {
      exceptions.push(`${emp.first_name} ${emp.last_name ?? ""} (${emp.employee_code}) has no active salary assignment`);
      continue;
    }

    const cacheKey = `${assignment.template_id}:${assignment.annual_ctc}`;
    let resolution = resolutionCache.get(cacheKey);
    if (!resolution) {
      try {
        const templateComponents = await loadTemplateComponents(supabase, assignment.template_id);
        resolution = resolveSalaryStructure(Number(assignment.annual_ctc), templateComponents);
        resolutionCache.set(cacheKey, resolution);
      } catch (err) {
        const message = err instanceof SalaryStructureError ? err.message : "Could not resolve salary structure";
        exceptions.push(`${emp.first_name} ${emp.last_name ?? ""}: ${message}`);
        continue;
      }
    }

    const paidDays = priorPaidDays.get(emp.id) ?? defaultPaidDays(periodMonth, emp.date_of_joining, emp.date_of_exit);
    const monthly = computeMonthlyPayroll({
      resolution,
      paidDays,
      totalDaysInMonth: totalDays,
      oneTimeAdjustments: (adjustmentsByEmployee.get(emp.id) ?? []) as never,
    });

    rows.push({
      payroll_run_id: runId,
      employee_id: emp.id,
      employee_snapshot: {
        employee_code: emp.employee_code,
        first_name: emp.first_name,
        last_name: emp.last_name,
        department: emp.departments?.name ?? null,
        designation: emp.designations?.name ?? null,
      },
      paid_days: paidDays,
      total_days: totalDays,
      lop_days: Math.max(0, totalDays - paidDays),
      gross_earnings: monthly.grossEarnings.toDecimalPlaces(2).toNumber(),
      total_deductions: monthly.totalDeductions.toDecimalPlaces(2).toNumber(),
      employer_contributions: monthly.employerContributions.toDecimalPlaces(2).toNumber(),
      tds_amount: 0, // populated once the tax engine (Phase 3) is wired into payroll
      net_pay: monthly.netPay.toDecimalPlaces(2).toNumber(),
      line_items: monthly.lineItems.map((l) => ({
        code: l.code,
        name: l.name,
        category: l.category,
        amount: l.amount.toDecimalPlaces(2).toNumber(),
      })),
      has_exception: false,
    });
  }

  if (rows.length > 0) {
    await supabase.from("payroll_run_employees").upsert(rows, { onConflict: "payroll_run_id,employee_id" });
  }

  await supabase
    .from("payroll_runs")
    .update({
      status: "calculated",
      notes: exceptions.length > 0 ? `Exceptions:\n${exceptions.join("\n")}` : null,
    })
    .eq("id", runId);

  revalidatePath(`/payroll/${runId}`);
}

export async function updatePaidDays(runId: string, employeeId: string, formData: FormData) {
  const { activeCompany } = await assertPermission("payroll.process");
  const run = await loadRunOrThrow(runId, activeCompany.companyId);
  if (run.status === "finalized" || run.status === "paid") throw new Error("Cannot edit a finalized payroll run.");

  const paidDays = Number(formData.get("paidDays") ?? 0);
  const totalDays = daysInMonth((run.period_month as string).slice(0, 7));
  const supabase = await createClient();
  await supabase
    .from("payroll_run_employees")
    .update({ paid_days: paidDays, lop_days: Math.max(0, totalDays - paidDays) })
    .eq("payroll_run_id", runId)
    .eq("employee_id", employeeId);

  revalidatePath(`/payroll/${runId}`);
}

export async function addAdjustment(runId: string, formData: FormData) {
  const { user, activeCompany } = await assertPermission("payroll.process");
  const run = await loadRunOrThrow(runId, activeCompany.companyId);
  if (run.status === "finalized" || run.status === "paid") throw new Error("Cannot edit a finalized payroll run.");

  const employeeId = String(formData.get("employeeId") ?? "");
  const label = String(formData.get("label") ?? "").trim();
  const category = String(formData.get("category") ?? "earning");
  const amount = Number(formData.get("amount") ?? 0);

  if (!employeeId || !label || !amount) return;

  const supabase = await createClient();
  await supabase.from("payroll_run_adjustments").insert({
    payroll_run_id: runId,
    employee_id: employeeId,
    label,
    category: category as never,
    amount,
    created_by: user.id,
  });

  revalidatePath(`/payroll/${runId}`);
}

async function transitionRun(
  runId: string,
  companyId: string,
  from: string[],
  to: string,
  action: string,
  actorId: string,
  extra: Record<string, unknown> = {},
) {
  const supabase = await createClient();
  const run = await loadRunOrThrow(runId, companyId);
  if (!from.includes(run.status)) {
    throw new Error(`Cannot ${action} a payroll run in status "${run.status}".`);
  }

  await supabase.from("payroll_runs").update({ status: to as never, ...extra }).eq("id", runId);
  await supabase.from("payroll_approvals").insert({ payroll_run_id: runId, action, actor_user_id: actorId });
  revalidatePath(`/payroll/${runId}`);
  revalidatePath("/payroll");
}

export async function submitPayrollRun(runId: string) {
  const { user, activeCompany } = await assertPermission("payroll.process");
  await transitionRun(runId, activeCompany.companyId, ["calculated"], "submitted", "submitted", user.id, {
    submitted_by: user.id,
    submitted_at: new Date().toISOString(),
  });
  await notifyApproversOfSubmission(runId, activeCompany.companyId, activeCompany.companyName);
}

async function notifyApproversOfSubmission(runId: string, companyId: string, companyName: string) {
  const supabase = await createClient();
  const { data: run } = await supabase.from("payroll_runs").select("period_month").eq("id", runId).maybeSingle();
  if (!run) return;

  const { data: approverRows } = await supabase
    .from("company_memberships")
    .select("user_profiles(email), roles(code)")
    .eq("company_id", companyId)
    .eq("status", "active");
  const approvers = (approverRows ?? []) as unknown as Array<{
    user_profiles: { email: string } | null;
    roles: { code: string } | null;
  }>;

  const siteUrl = process.env.NEXT_PUBLIC_SITE_URL || "http://localhost:3000";
  const periodLabel = formatPeriodLabel(run.period_month as unknown as string);
  const { subject, html } = payrollApprovalRequestEmail({ periodLabel, companyName, siteUrl });

  await Promise.all(
    approvers
      .filter((a) => a.roles?.code === "approver" && a.user_profiles?.email)
      .map((a) => sendEmail({ to: a.user_profiles!.email, subject, html })),
  );
}

export async function approvePayrollRun(runId: string) {
  const { user, activeCompany } = await assertPermission("payroll.approve");
  await transitionRun(runId, activeCompany.companyId, ["submitted"], "approved", "approved", user.id, {
    approved_by: user.id,
    approved_at: new Date().toISOString(),
  });
}

export async function rejectPayrollRun(runId: string) {
  const { user, activeCompany } = await assertPermission("payroll.approve");
  await transitionRun(runId, activeCompany.companyId, ["submitted"], "calculated", "rejected", user.id);
}

export async function finalizePayrollRun(runId: string) {
  const { user, activeCompany } = await assertPermission("payroll.process");
  await transitionRun(runId, activeCompany.companyId, ["approved"], "finalized", "finalized", user.id, {
    finalized_at: new Date().toISOString(),
  });
  await notifyEmployeesOfFinalizedPayslips(runId);
}

async function notifyEmployeesOfFinalizedPayslips(runId: string) {
  const supabase = await createClient();
  const { data: run } = await supabase.from("payroll_runs").select("period_month").eq("id", runId).maybeSingle();
  if (!run) return;

  const { data: rows } = await supabase
    .from("payroll_run_employees")
    .select("employee_id, employees(user_profiles(email))")
    .eq("payroll_run_id", runId);
  const lines = (rows ?? []) as unknown as Array<{
    employees: { user_profiles: { email: string } | null } | null;
  }>;

  const siteUrl = process.env.NEXT_PUBLIC_SITE_URL || "http://localhost:3000";
  const periodLabel = formatPeriodLabel(run.period_month as unknown as string);
  const { subject, html } = payslipAvailableEmail({ periodLabel, siteUrl });

  await Promise.all(
    lines
      .filter((l) => l.employees?.user_profiles?.email)
      .map((l) => sendEmail({ to: l.employees!.user_profiles!.email, subject, html })),
  );
}

export async function markPayrollRunPaid(runId: string, formData: FormData) {
  const { activeCompany } = await assertPermission("payroll.process");
  const supabase = await createClient();
  const run = await loadRunOrThrow(runId, activeCompany.companyId);
  if (run.status !== "finalized") throw new Error("Only a finalized run can be marked paid.");

  const paymentDate = String(formData.get("paymentDate") ?? "");
  const paymentReference = String(formData.get("paymentReference") ?? "");

  await supabase
    .from("payroll_runs")
    .update({ status: "paid", payment_date: paymentDate || null, payment_reference: paymentReference || null })
    .eq("id", runId);

  revalidatePath(`/payroll/${runId}`);
}

export async function cancelPayrollRun(runId: string) {
  const { user, activeCompany } = await assertPermission("payroll.process");
  await transitionRun(runId, activeCompany.companyId, ["draft", "calculated"], "cancelled", "cancelled", user.id);
}
