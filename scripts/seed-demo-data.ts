/**
 * Populates a freshly-migrated Supabase project with realistic-looking demo
 * data for every screen: employees across departments/locations, a salary
 * structure, salary assignments, several payroll runs in different lifecycle
 * states, employee logins, and tax declarations for one "rich data" employee.
 *
 * Fictitious data only — PANs, bank details, and salaries are made up. Uses
 * the service role key (bypasses RLS) so it must only ever be run against a
 * dev/demo project, never production, and never committed with real values.
 *
 * Usage: npm run seed:demo
 */
import fs from "node:fs";
import path from "node:path";
import { createClient, type SupabaseClient } from "@supabase/supabase-js";
import { DEFAULT_COMPONENTS } from "../src/lib/compensation/default-components";
import {
  resolveSalaryStructure,
  computeMonthlyPayroll,
  type ComponentDefinition,
  type TemplateComponent,
} from "../src/lib/payroll/calculation";
import { daysInMonth, financialYearForPeriod } from "../src/lib/payroll/period";

function loadEnvLocal(): Record<string, string> {
  const envPath = path.resolve(__dirname, "..", ".env.local");
  const env: Record<string, string> = {};
  for (const line of fs.readFileSync(envPath, "utf8").split(/\r?\n/)) {
    const m = line.match(/^([A-Z0-9_]+)=(.*)$/);
    if (m) env[m[1]] = m[2].replace(/^"(.*)"$/, "$1");
  }
  return env;
}

const env = loadEnvLocal();

const PRODUCTION_PROJECT_REFS = (env.SEED_BLOCKED_PROJECT_REFS ?? "")
  .split(",")
  .map((s) => s.trim())
  .filter(Boolean);

function assertSafeToSeed(supabaseUrl: string): void {
  const projectRef = supabaseUrl.match(/^https?:\/\/([a-z0-9-]+)\.supabase\.co/i)?.[1] ?? supabaseUrl;
  if (PRODUCTION_PROJECT_REFS.includes(projectRef)) {
    throw new Error(
      `Refusing to seed: Supabase project "${projectRef}" is listed in SEED_BLOCKED_PROJECT_REFS as production.`,
    );
  }
  if (process.env.ALLOW_DEMO_SEED !== "true") {
    throw new Error(
      `Refusing to seed demo data into ${supabaseUrl}.\n` +
        "This script uses the service role key (bypasses RLS), inserts fake employee logins with a shared " +
        'known password, and mutates tax year status — never run it against production.\n' +
        "If this is really a dev/demo project, re-run with ALLOW_DEMO_SEED=true.",
    );
  }
  console.log(`Seeding demo data into ${supabaseUrl} (ALLOW_DEMO_SEED=true).`);
}

assertSafeToSeed(env.NEXT_PUBLIC_SUPABASE_URL);

const supabase: SupabaseClient = createClient(env.NEXT_PUBLIC_SUPABASE_URL, env.SUPABASE_SERVICE_ROLE_KEY);

const COMPANY_ID = "00000000-0000-0000-0000-000000000001";
const EMPLOYEE_PASSWORD = "Abcd1234";
const ADMIN_EMAIL = "admin@demo-softworks.test";

async function requireSingle<T>(promise: PromiseLike<{ data: T | null; error: unknown }>, label: string): Promise<T> {
  const { data, error } = await promise;
  if (error || !data) throw new Error(`${label} failed: ${JSON.stringify(error)}`);
  return data;
}

async function getIdByName(table: string, column: string, value: string): Promise<string> {
  const { data, error } = await supabase.from(table).select("id").eq(column, value).eq("company_id", COMPANY_ID).single();
  if (error || !data) throw new Error(`Could not find ${table}.${column} = ${value}: ${JSON.stringify(error)}`);
  return (data as { id: string }).id;
}

async function ensureDesignation(name: string, code: string): Promise<string> {
  const { data: existing } = await supabase
    .from("designations")
    .select("id")
    .eq("company_id", COMPANY_ID)
    .eq("name", name)
    .maybeSingle();
  if (existing) return (existing as { id: string }).id;
  const inserted = await requireSingle<{ id: string }>(
    supabase.from("designations").insert({ company_id: COMPANY_ID, name, code }).select("id").single(),
    `insert designation ${name}`,
  );
  return inserted.id;
}

async function ensureSalaryComponents(): Promise<void> {
  const { count } = await supabase
    .from("salary_components")
    .select("id", { count: "exact", head: true })
    .eq("company_id", COMPANY_ID);
  if (count && count > 0) {
    console.log("Salary components already exist — skipping.");
    return;
  }
  await supabase.from("salary_components").insert(
    DEFAULT_COMPONENTS.map((c) => ({
      company_id: COMPANY_ID,
      code: c.code,
      name: c.name,
      category: c.category,
      calc_type: c.calcType,
      percentage_base: c.percentageBase ?? null,
      percentage_value: c.percentageValue ?? null,
      max_amount: c.maxAmount ?? null,
      included_in_gross: c.includedInGross,
      included_in_ctc: c.includedInCtc,
      included_in_take_home: c.includedInTakeHome,
      proratable: c.proratable,
      is_taxable: c.isTaxable,
      display_order: c.displayOrder,
    })),
  );
  console.log("Inserted default salary components.");
}

async function ensureStructureTemplate(): Promise<string> {
  const { data: existing } = await supabase
    .from("salary_structure_templates")
    .select("id")
    .eq("company_id", COMPANY_ID)
    .eq("name", "Standard CTC Structure")
    .maybeSingle();
  if (existing) return (existing as { id: string }).id;

  const template = await requireSingle<{ id: string }>(
    supabase
      .from("salary_structure_templates")
      .insert({
        company_id: COMPANY_ID,
        name: "Standard CTC Structure",
        description: "Basic / HRA / Special Allowance / PF — the common structure used across departments.",
      })
      .select("id")
      .single(),
    "insert template",
  );

  const { data: componentRows } = await supabase
    .from("salary_components")
    .select("id, code")
    .eq("company_id", COMPANY_ID);
  const componentIdByCode = new Map((componentRows ?? []).map((c: { id: string; code: string }) => [c.code, c.id]));

  await supabase.from("salary_structure_template_components").insert(
    ["BASIC", "HRA", "SPECIAL_ALLOWANCE", "EMP_PF", "ER_PF"].map((code) => ({
      template_id: template.id,
      component_id: componentIdByCode.get(code),
      is_balancing_component: code === "SPECIAL_ALLOWANCE",
    })),
  );

  console.log("Created 'Standard CTC Structure' template.");
  return template.id;
}

interface SeedEmployee {
  code: string;
  firstName: string;
  lastName: string;
  departmentName: string;
  designationName: string;
  designationCode: string;
  locationName: string;
  dateOfJoining: string;
  annualCtc: number;
  gender: "male" | "female";
}

const EMPLOYEES: SeedEmployee[] = [
  { code: "EMP-001", firstName: "Rohan", lastName: "Sharma", departmentName: "Engineering", designationName: "Software Engineer", designationCode: "SE", locationName: "Bengaluru HQ", dateOfJoining: "2023-06-01", annualCtc: 1_200_000, gender: "male" },
  { code: "EMP-002", firstName: "Priya", lastName: "Nair", departmentName: "Engineering", designationName: "Senior Software Engineer", designationCode: "SSE", locationName: "Bengaluru HQ", dateOfJoining: "2022-01-15", annualCtc: 1_800_000, gender: "female" },
  { code: "EMP-003", firstName: "Ananya", lastName: "Iyer", departmentName: "Human Resources", designationName: "HR Manager", designationCode: "HRM", locationName: "Gurugram Office", dateOfJoining: "2021-03-01", annualCtc: 1_500_000, gender: "female" },
  { code: "EMP-004", firstName: "Vikram", lastName: "Singh", departmentName: "Finance", designationName: "Finance Analyst", designationCode: "FA", locationName: "Gurugram Office", dateOfJoining: "2024-07-01", annualCtc: 900_000, gender: "male" },
  { code: "EMP-005", firstName: "Fatima", lastName: "Khan", departmentName: "Engineering", designationName: "Software Engineer", designationCode: "SE", locationName: "Bengaluru HQ", dateOfJoining: "2023-11-01", annualCtc: 1_100_000, gender: "female" },
  { code: "EMP-006", firstName: "Kavya", lastName: "Reddy", departmentName: "Engineering", designationName: "Senior Software Engineer", designationCode: "SSE", locationName: "Bengaluru HQ", dateOfJoining: "2020-08-15", annualCtc: 2_000_000, gender: "female" },
  { code: "EMP-007", firstName: "Deepak", lastName: "Kumar", departmentName: "Finance", designationName: "Finance Analyst", designationCode: "FA", locationName: "Bengaluru HQ", dateOfJoining: "2025-02-01", annualCtc: 950_000, gender: "male" },
  { code: "EMP-008", firstName: "Meera", lastName: "Pillai", departmentName: "Human Resources", designationName: "HR Manager", designationCode: "HRM", locationName: "Gurugram Office", dateOfJoining: "2024-01-10", annualCtc: 1_300_000, gender: "female" },
];

function emailFor(e: SeedEmployee) {
  return `${e.firstName.toLowerCase()}.${e.lastName.toLowerCase()}@demo-softworks.test`;
}

function fakePan(seed: number) {
  const letters = "ABCDE".split("");
  return `${letters[seed % 5]}${letters[(seed + 1) % 5]}ZPK${String(1000 + seed).slice(-4)}${letters[(seed + 2) % 5]}`;
}

async function ensureAuthUser(email: string, fullName: string): Promise<string> {
  const { data: list } = await supabase.auth.admin.listUsers({ perPage: 200 });
  const existing = list?.users.find((u) => u.email === email);
  if (existing) {
    await supabase.auth.admin.updateUserById(existing.id, { password: EMPLOYEE_PASSWORD });
    return existing.id;
  }

  const { data, error } = await supabase.auth.admin.createUser({
    email,
    password: EMPLOYEE_PASSWORD,
    email_confirm: true,
    user_metadata: { full_name: fullName },
  });
  if (error || !data.user) throw new Error(`Could not create auth user ${email}: ${JSON.stringify(error)}`);
  return data.user.id;
}

async function loadTemplateComponentsLocal(templateId: string): Promise<TemplateComponent[]> {
  const { data, error } = await supabase
    .from("salary_structure_template_components")
    .select("override_percentage_value, override_fixed_amount, is_balancing_component, salary_components(*)")
    .eq("template_id", templateId);
  if (error) throw new Error(`loadTemplateComponentsLocal failed: ${JSON.stringify(error)}`);

  const rows = (data ?? []) as unknown as Array<{
    override_percentage_value: number | string | null;
    override_fixed_amount: number | string | null;
    is_balancing_component: boolean;
    salary_components: {
      id: string;
      code: string;
      name: string;
      category: ComponentDefinition["category"];
      calc_type: ComponentDefinition["calcType"];
      percentage_base: ComponentDefinition["percentageBase"];
      percentage_base_component_id: string | null;
      percentage_value: number | string | null;
      min_amount: number | string | null;
      max_amount: number | string | null;
      included_in_gross: boolean;
      included_in_ctc: boolean;
      included_in_take_home: boolean;
      proratable: boolean;
      is_taxable: boolean;
    };
  }>;

  return rows.map((row) => ({
    component: {
      id: row.salary_components.id,
      code: row.salary_components.code,
      name: row.salary_components.name,
      category: row.salary_components.category,
      calcType: row.salary_components.calc_type,
      percentageBase: row.salary_components.percentage_base,
      percentageBaseComponentId: row.salary_components.percentage_base_component_id,
      percentageValue: row.salary_components.percentage_value === null ? null : Number(row.salary_components.percentage_value),
      minAmount: row.salary_components.min_amount === null ? null : Number(row.salary_components.min_amount),
      maxAmount: row.salary_components.max_amount === null ? null : Number(row.salary_components.max_amount),
      includedInGross: row.salary_components.included_in_gross,
      includedInCtc: row.salary_components.included_in_ctc,
      includedInTakeHome: row.salary_components.included_in_take_home,
      proratable: row.salary_components.proratable,
      isTaxable: row.salary_components.is_taxable,
    },
    overridePercentageValue: row.override_percentage_value === null ? null : Number(row.override_percentage_value),
    overrideFixedAmount: row.override_fixed_amount === null ? null : Number(row.override_fixed_amount),
    isBalancingComponent: row.is_balancing_component,
  }));
}

async function main() {
  console.log("Seeding demo data for company", COMPANY_ID);

  await ensureSalaryComponents();
  const templateId = await ensureStructureTemplate();
  const templateComponents = await loadTemplateComponentsLocal(templateId);

  const designationIdByName = new Map<string, string>();
  for (const e of EMPLOYEES) {
    if (!designationIdByName.has(e.designationName)) {
      designationIdByName.set(e.designationName, await ensureDesignation(e.designationName, e.designationCode));
    }
  }

  const employeeIds: Record<string, string> = {};
  const userIds: Record<string, string> = {};

  for (const [i, e] of EMPLOYEES.entries()) {
    const departmentId = await getIdByName("departments", "name", e.departmentName);
    const designationId = designationIdByName.get(e.designationName)!;
    const locationId = await getIdByName("locations", "name", e.locationName);
    const email = emailFor(e);

    const { data: existingEmp } = await supabase
      .from("employees")
      .select("id, user_id")
      .eq("company_id", COMPANY_ID)
      .eq("employee_code", e.code)
      .maybeSingle();

    let employeeId: string;
    if (existingEmp) {
      employeeId = (existingEmp as { id: string }).id;
      console.log(`Employee ${e.code} already exists — skipping insert.`);
    } else {
      const inserted = await requireSingle<{ id: string }>(
        supabase
          .from("employees")
          .insert({
            company_id: COMPANY_ID,
            employee_code: e.code,
            first_name: e.firstName,
            last_name: e.lastName,
            official_email: email,
            personal_email: email.replace("@demo-softworks.test", "@gmail-demo.test"),
            mobile: `98${String(10000000 + i * 111111).slice(0, 8)}`,
            date_of_birth: `19${88 + (i % 8)}-0${(i % 9) + 1}-1${i % 2}`,
            gender: e.gender,
            date_of_joining: e.dateOfJoining,
            employment_type: "full_time",
            status: "active",
            department_id: departmentId,
            designation_id: designationId,
            location_id: locationId,
            pan_number: fakePan(i),
            bank_account_number: `50100${String(123456000 + i)}`,
            bank_ifsc: "HDFC0001234",
            bank_name: "HDFC Bank",
            bank_account_holder_name: `${e.firstName} ${e.lastName}`,
          })
          .select("id")
          .single(),
        `insert employee ${e.code}`,
      );
      employeeId = inserted.id;
      console.log(`Created employee ${e.code} (${e.firstName} ${e.lastName}).`);
    }
    employeeIds[e.code] = employeeId;

    const userId = await ensureAuthUser(email, `${e.firstName} ${e.lastName}`);
    userIds[e.code] = userId;

    await supabase.from("employees").update({ user_id: userId }).eq("id", employeeId);

    const { data: roleRow } = await supabase.from("roles").select("id").eq("code", "employee").single();
    await supabase
      .from("company_memberships")
      .upsert(
        {
          company_id: COMPANY_ID,
          user_id: userId,
          role_id: (roleRow as { id: string }).id,
          status: "active",
          accepted_at: new Date().toISOString(),
        },
        { onConflict: "company_id,user_id,role_id" },
      );

    const { data: existingAssignment } = await supabase
      .from("employee_salary_assignments")
      .select("id")
      .eq("employee_id", employeeId)
      .is("effective_to", null)
      .maybeSingle();

    if (!existingAssignment) {
      await supabase.from("employee_salary_assignments").insert({
        employee_id: employeeId,
        template_id: templateId,
        annual_ctc: e.annualCtc,
        effective_from: e.dateOfJoining,
        revision_reason: "Joining salary",
      });
      console.log(`  Assigned salary structure (CTC ${e.annualCtc}) to ${e.code}.`);
    }
  }

  // --- Payroll runs: Aug/Sep/Oct 2026 paid, Nov 2026 pending approval ---
  const { data: companyRow } = await supabase
    .from("companies")
    .select("financial_year_start_month")
    .eq("id", COMPANY_ID)
    .single();
  const fyStartMonth = (companyRow as { financial_year_start_month: number }).financial_year_start_month;

  const RUNS: Array<{ month: string; status: "paid" | "finalized" | "submitted" }> = [
    { month: "2026-08", status: "paid" },
    { month: "2026-09", status: "paid" },
    { month: "2026-10", status: "finalized" },
    { month: "2026-11", status: "submitted" },
  ];

  for (const run of RUNS) {
    const { data: existingRun } = await supabase
      .from("payroll_runs")
      .select("id, status")
      .eq("company_id", COMPANY_ID)
      .eq("period_month", `${run.month}-01`)
      .neq("status", "cancelled")
      .maybeSingle();

    if (existingRun) {
      console.log(`Payroll run for ${run.month} already exists (status ${(existingRun as { status: string }).status}) — skipping.`);
      continue;
    }

    const totalDays = daysInMonth(run.month);
    const financialYear = financialYearForPeriod(run.month, fyStartMonth);

    const runInsert = await requireSingle<{ id: string }>(
      supabase
        .from("payroll_runs")
        .insert({
          company_id: COMPANY_ID,
          period_month: `${run.month}-01`,
          financial_year: financialYear,
          status: "calculated",
          notes: null,
        })
        .select("id")
        .single(),
      `insert payroll run ${run.month}`,
    );
    const runId = runInsert.id;

    const rows = [];
    for (const e of EMPLOYEES) {
      if (e.dateOfJoining > `${run.month}-28`) continue; // not yet joined
      const resolution = resolveSalaryStructure(e.annualCtc, templateComponents);
      const monthly = computeMonthlyPayroll({ resolution, paidDays: totalDays, totalDaysInMonth: totalDays });

      rows.push({
        payroll_run_id: runId,
        employee_id: employeeIds[e.code],
        employee_snapshot: {
          employee_code: e.code,
          first_name: e.firstName,
          last_name: e.lastName,
          department: e.departmentName,
          designation: e.designationName,
        },
        paid_days: totalDays,
        total_days: totalDays,
        lop_days: 0,
        gross_earnings: monthly.grossEarnings.toDecimalPlaces(2).toNumber(),
        total_deductions: monthly.totalDeductions.toDecimalPlaces(2).toNumber(),
        employer_contributions: monthly.employerContributions.toDecimalPlaces(2).toNumber(),
        tds_amount: 0,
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

    await supabase.from("payroll_run_employees").upsert(rows, { onConflict: "payroll_run_id,employee_id" });

    const finalStatus = run.status;
    const updatePayload: Record<string, unknown> = { status: finalStatus === "paid" ? "finalized" : finalStatus };
    if (finalStatus === "paid" || finalStatus === "finalized") {
      updatePayload.finalized_at = new Date().toISOString();
    }
    await supabase.from("payroll_runs").update(updatePayload).eq("id", runId);
    await supabase.from("payroll_approvals").insert([
      { payroll_run_id: runId, action: "submitted" },
      ...(finalStatus !== "submitted" ? [{ payroll_run_id: runId, action: "approved" }, { payroll_run_id: runId, action: "finalized" }] : []),
    ]);

    if (finalStatus === "paid") {
      await supabase
        .from("payroll_runs")
        .update({
          status: "paid",
          payment_date: `${run.month}-28`,
          payment_reference: `NEFT-DEMO-${run.month.replace("-", "")}`,
        })
        .eq("id", runId);
    }

    console.log(`Created payroll run for ${run.month} (${rows.length} employees, status ${finalStatus}).`);
  }

  // --- Tax declarations for the "rich data" employee (Kavya Reddy, EMP-006) ---
  const richEmployeeId = employeeIds["EMP-006"];
  const financialYear = "2025-26";

  const { data: existingDecl } = await supabase
    .from("employee_tax_declarations")
    .select("id")
    .eq("employee_id", richEmployeeId)
    .eq("financial_year", financialYear)
    .limit(1);

  if (!existingDecl || existingDecl.length === 0) {
    await supabase.from("employee_tax_declarations").insert([
      { employee_id: richEmployeeId, financial_year: financialYear, section_code: "80C", declared_amount: 150000, approved_amount: 150000, proof_submitted: true, status: "approved" },
      { employee_id: richEmployeeId, financial_year: financialYear, section_code: "80D", declared_amount: 25000, approved_amount: 25000, proof_submitted: true, status: "approved" },
      { employee_id: richEmployeeId, financial_year: financialYear, section_code: "80CCD1B", declared_amount: 50000, approved_amount: 50000, proof_submitted: true, status: "approved" },
    ]);

    await supabase.from("employee_hra_claims").insert({
      employee_id: richEmployeeId,
      financial_year: financialYear,
      rent_paid_annual: 480000,
      city_type: "metro",
      landlord_pan: "BXYPR4321Q",
      status: "approved",
    });

    await supabase.from("employee_other_income").insert({
      employee_id: richEmployeeId,
      financial_year: financialYear,
      income_type: "other_sources",
      amount: 18000,
      is_loss: false,
      description: "Savings account interest",
    });

    await supabase.from("employee_prior_employer_income").insert({
      employee_id: richEmployeeId,
      financial_year: financialYear,
      employer_name: "Previous Co Pvt Ltd",
      gross_salary: 600000,
      tds_deducted: 42000,
    });

    await supabase.from("employee_regime_preferences").upsert(
      { employee_id: richEmployeeId, financial_year: financialYear, regime: "old" },
      { onConflict: "employee_id,financial_year" },
    );

    console.log("Seeded declarations/HRA/other-income/prior-employer/regime preference for EMP-006 (Kavya Reddy).");
  } else {
    console.log("Tax declarations for EMP-006 already exist — skipping.");
  }

  // A second, lighter-touch employee with a submitted-but-unreviewed declaration,
  // to show the pending-review state on the admin declarations screen.
  const secondEmployeeId = employeeIds["EMP-002"];
  const { data: existingDecl2 } = await supabase
    .from("employee_tax_declarations")
    .select("id")
    .eq("employee_id", secondEmployeeId)
    .eq("financial_year", financialYear)
    .limit(1);
  if (!existingDecl2 || existingDecl2.length === 0) {
    await supabase.from("employee_tax_declarations").insert({
      employee_id: secondEmployeeId,
      financial_year: financialYear,
      section_code: "80C",
      declared_amount: 120000,
      proof_submitted: false,
      status: "submitted",
    });
    console.log("Seeded a pending declaration for EMP-002 (Priya Nair).");
  }

  // --- Promote both tax years to 'active' for demo purposes ---
  const { error: promoteError } = await supabase
    .from("tax_years")
    .update({ status: "active" })
    .is("company_id", null)
    .in("financial_year", ["2025-26", "2026-27"]);
  if (promoteError) throw new Error(`Could not promote tax years: ${JSON.stringify(promoteError)}`);
  console.log("Promoted FY2025-26 and FY2026-27 tax years to 'active'.");

  // --- Admin login: super admin + company_admin, so you can see the admin side too ---
  const adminUserId = await ensureAuthUser(ADMIN_EMAIL, "Demo Admin");
  await supabase.from("user_profiles").update({ is_super_admin: true }).eq("id", adminUserId);
  const { data: companyAdminRole } = await supabase.from("roles").select("id").eq("code", "company_admin").single();
  await supabase
    .from("company_memberships")
    .upsert(
      {
        company_id: COMPANY_ID,
        user_id: adminUserId,
        role_id: (companyAdminRole as { id: string }).id,
        status: "active",
        accepted_at: new Date().toISOString(),
      },
      { onConflict: "company_id,user_id,role_id" },
    );
  console.log(`Admin login ready: ${ADMIN_EMAIL} (super admin + company admin).`);

  console.log("\nDone. Logins (password for all: " + EMPLOYEE_PASSWORD + "):");
  console.log(`  ${ADMIN_EMAIL}  (Demo Admin, super admin + company admin)`);
  for (const e of EMPLOYEES) {
    console.log(`  ${emailFor(e)}  (${e.firstName} ${e.lastName}, ${e.designationName})`);
  }
  console.log("\nEMP-006 (Kavya Reddy) has the fullest tax/declarations data for demo purposes.");
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
