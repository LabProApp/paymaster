import { NextRequest, NextResponse } from "next/server";
import { requireUser } from "@/lib/auth/session";
import { createClient } from "@/lib/supabase/server";
import { financialYearLabel } from "@/lib/utils";
import { loadTemplateComponents } from "@/lib/compensation/loaders";
import { resolveSalaryStructure } from "@/lib/payroll/calculation";
import { loadUsableTaxYear } from "@/lib/tax/loaders";
import { estimateAnnualTax, computeHraExemption, computeLtaExemption } from "@/lib/tax/calculation";
import { applySectionCap } from "@/lib/tax/deduction-caps";
import { buildItr1Json } from "@/lib/tax/itr-json";

function assessmentYearFor(financialYear: string): string {
  const [startYear] = financialYear.split("-").map(Number);
  return `${startYear + 1}-${String((startYear + 2) % 100).padStart(2, "0")}`;
}

/**
 * Self-service download of a best-effort ITR-1 pre-fill JSON for the
 * logged-in employee, for the given (or current) financial year. Not a
 * government-validated schema — see itr-json.ts.
 */
export async function GET(request: NextRequest) {
  const user = await requireUser();
  const financialYear = request.nextUrl.searchParams.get("financialYear") || financialYearLabel();
  const supabase = await createClient();

  const { data: employee } = await supabase
    .from("employees")
    .select(
      "id, company_id, first_name, last_name, pan_number, date_of_birth, gender, mobile, official_email, personal_email, residential_address",
    )
    .eq("user_id", user.id)
    .maybeSingle();
  if (!employee) return NextResponse.json({ error: "No employee record linked to your account." }, { status: 404 });

  const { data: company } = await supabase
    .from("companies")
    .select("legal_name, pan, tan, address")
    .eq("id", employee.company_id)
    .single();

  const taxYear = await loadUsableTaxYear(supabase, employee.company_id, financialYear);
  if (!taxYear) {
    return NextResponse.json(
      { error: `No reviewed tax configuration available for FY ${financialYear} yet.` },
      { status: 404 },
    );
  }

  const { data: assignment } = await supabase
    .from("employee_salary_assignments")
    .select("template_id, annual_ctc")
    .eq("employee_id", employee.id)
    .is("effective_to", null)
    .maybeSingle();
  if (!assignment) {
    return NextResponse.json({ error: "No salary structure assigned." }, { status: 404 });
  }

  const templateComponents = await loadTemplateComponents(supabase, assignment.template_id);
  const resolution = resolveSalaryStructure(Number(assignment.annual_ctc), templateComponents);
  const basicAnnual = resolution.components.find((c) => c.code === "BASIC")?.annualAmount.toNumber() ?? 0;

  const [{ data: declarations }, { data: hraClaim }, { data: ltaClaim }, { data: otherIncome }, { data: priorEmployer }, { data: preference }] =
    await Promise.all([
      supabase
        .from("employee_tax_declarations")
        .select("section_code, approved_amount")
        .eq("employee_id", employee.id)
        .eq("financial_year", financialYear)
        .eq("status", "approved"),
      supabase
        .from("employee_hra_claims")
        .select("*")
        .eq("employee_id", employee.id)
        .eq("financial_year", financialYear)
        .maybeSingle(),
      supabase
        .from("employee_lta_claims")
        .select("amount_spent_annual")
        .eq("employee_id", employee.id)
        .eq("financial_year", financialYear)
        .maybeSingle(),
      supabase
        .from("employee_other_income")
        .select("amount, is_loss")
        .eq("employee_id", employee.id)
        .eq("financial_year", financialYear),
      supabase
        .from("employee_prior_employer_income")
        .select("gross_salary, tds_deducted")
        .eq("employee_id", employee.id)
        .eq("financial_year", financialYear),
      supabase
        .from("employee_regime_preferences")
        .select("regime")
        .eq("employee_id", employee.id)
        .eq("financial_year", financialYear)
        .maybeSingle(),
    ]);

  const chapterVIADeductions = (declarations ?? []).map((d) => ({
    sectionCode: d.section_code,
    amount: applySectionCap(d.section_code, Number(d.approved_amount ?? 0)),
  }));
  const totalChapterVIA = chapterVIADeductions.reduce((sum, d) => sum + d.amount, 0);

  const hraExemption = hraClaim
    ? computeHraExemption({
        basicPlusDaAnnual: hraClaim.basic_da_annual_override ?? basicAnnual,
        hraReceivedAnnual:
          hraClaim.hra_received_annual_override ??
          resolution.components.find((c) => c.code === "HRA")?.annualAmount.toNumber() ??
          0,
        rentPaidAnnual: Number(hraClaim.rent_paid_annual),
        isMetro: hraClaim.city_type === "metro",
      }).toNumber()
    : 0;

  const ltaComponentAnnual = resolution.components.find((c) => c.code === "LTA")?.annualAmount.toNumber() ?? null;
  const ltaExemption = ltaClaim
    ? computeLtaExemption({
        amountSpentAnnual: Number(ltaClaim.amount_spent_annual),
        ltaComponentReceivedAnnual: ltaComponentAnnual,
      }).exemption.toNumber()
    : 0;

  const otherIncomeNet = (otherIncome ?? []).reduce((sum, i) => sum + (i.is_loss ? -Number(i.amount) : Number(i.amount)), 0);
  const priorEmployerGross = (priorEmployer ?? []).reduce((sum, p) => sum + Number(p.gross_salary), 0);
  const priorEmployerTds = (priorEmployer ?? []).reduce((sum, p) => sum + Number(p.tds_deducted), 0);

  const totalGrossSalary = resolution.annualGross.toNumber() + priorEmployerGross;
  const regime: "old" | "new" = preference?.regime === "old" ? "old" : "new";
  const regimeConfig = regime === "old" ? taxYear.regimes.old : taxYear.regimes.new;

  const taxComputation = estimateAnnualTax({
    grossSalary: totalGrossSalary,
    hraExemption: regime === "old" ? hraExemption : 0,
    otherSalaryExemptions: regime === "old" ? ltaExemption : 0,
    otherChapterVIADeductions: totalChapterVIA,
    otherIncomeNet,
    config: regimeConfig,
  });

  const residentialAddress = (employee.residential_address ?? {}) as Record<string, unknown>;
  const companyAddress = (company?.address ?? {}) as Record<string, unknown>;

  const json = buildItr1Json({
    assessmentYear: assessmentYearFor(financialYear),
    financialYear,
    employee: {
      panNumber: employee.pan_number,
      firstName: employee.first_name,
      lastName: employee.last_name,
      dateOfBirth: employee.date_of_birth,
      gender: employee.gender,
      mobile: employee.mobile,
      email: employee.official_email ?? employee.personal_email,
      residentialAddress,
    },
    employer: {
      legalName: company?.legal_name ?? "",
      pan: company?.pan ?? null,
      tan: company?.tan ?? null,
      address: companyAddress,
    },
    regime,
    grossSalary: resolution.annualGross.toNumber(),
    hraExemptionClaimed: regime === "old" ? hraExemption : 0,
    standardDeduction: regimeConfig.standardDeduction,
    priorEmployerGrossSalary: priorEmployerGross,
    chapterVIADeductions: regime === "old" ? chapterVIADeductions : [],
    otherIncomeNet,
    totalTdsDeducted: priorEmployerTds,
    taxComputation,
  });

  return new NextResponse(JSON.stringify(json, null, 2), {
    headers: {
      "Content-Type": "application/json",
      "Content-Disposition": `attachment; filename="ITR1-prefill-${financialYear}.json"`,
      "Cache-Control": "private, no-store",
    },
  });
}
