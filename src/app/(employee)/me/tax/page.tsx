import { requireUser } from "@/lib/auth/session";
import { createClient } from "@/lib/supabase/server";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { formatINR, financialYearLabel } from "@/lib/utils";
import { loadTemplateComponents } from "@/lib/compensation/loaders";
import { resolveSalaryStructure } from "@/lib/payroll/calculation";
import { loadUsableTaxYear } from "@/lib/tax/loaders";
import { estimateAnnualTax, computeHraExemption, computeLtaExemption, type AnnualTaxEstimateResult } from "@/lib/tax/calculation";
import { applySectionCap } from "@/lib/tax/deduction-caps";
import { RegimePreferenceForm } from "./regime-preference-form";

export default async function MyTaxSummaryPage() {
  const user = await requireUser();
  const financialYear = financialYearLabel();
  const supabase = await createClient();

  const { data: employee } = await supabase
    .from("employees")
    .select("id, company_id")
    .eq("user_id", user.id)
    .maybeSingle();

  if (!employee) {
    return (
      <Card>
        <CardContent className="pt-6 text-sm text-text-muted">No employee record linked to your account.</CardContent>
      </Card>
    );
  }

  const taxYear = await loadUsableTaxYear(supabase, employee.company_id, financialYear);
  if (!taxYear) {
    return (
      <Card>
        <CardHeader>
          <CardTitle>My Tax Summary — FY {financialYear}</CardTitle>
        </CardHeader>
        <CardContent className="text-sm text-text-muted">
          No reviewed tax configuration is available for FY {financialYear} yet. Your company admin needs to have
          a super admin review and activate a tax year under Tax Configuration before estimates can be shown here.
        </CardContent>
      </Card>
    );
  }

  const { data: assignment } = await supabase
    .from("employee_salary_assignments")
    .select("template_id, annual_ctc")
    .eq("employee_id", employee.id)
    .is("effective_to", null)
    .maybeSingle();

  if (!assignment) {
    return (
      <Card>
        <CardContent className="pt-6 text-sm text-text-muted">
          No salary structure is assigned yet, so an annual tax estimate can&apos;t be computed.
        </CardContent>
      </Card>
    );
  }

  const templateComponents = await loadTemplateComponents(supabase, assignment.template_id);
  const resolution = resolveSalaryStructure(Number(assignment.annual_ctc), templateComponents);
  const basicComponent = resolution.components.find((c) => c.code === "BASIC");
  const basicAnnual = basicComponent?.annualAmount.toNumber() ?? 0;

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

  const chapterVIADeductions = (declarations ?? []).reduce(
    (sum, d) => sum + applySectionCap(d.section_code, Number(d.approved_amount ?? 0)),
    0,
  );

  const hraReceivedAnnual = resolution.components.find((c) => c.code === "HRA")?.annualAmount.toNumber() ?? 0;
  const hraExemption = hraClaim
    ? computeHraExemption({
        basicPlusDaAnnual: hraClaim.basic_da_annual_override ?? basicAnnual,
        hraReceivedAnnual: hraClaim.hra_received_annual_override ?? hraReceivedAnnual,
        rentPaidAnnual: Number(hraClaim.rent_paid_annual),
        isMetro: hraClaim.city_type === "metro",
      }).toNumber()
    : 0;

  const ltaComponentAnnual = resolution.components.find((c) => c.code === "LTA")?.annualAmount.toNumber() ?? null;
  const ltaExemptionResult = ltaClaim
    ? computeLtaExemption({
        amountSpentAnnual: Number(ltaClaim.amount_spent_annual),
        ltaComponentReceivedAnnual: ltaComponentAnnual,
      })
    : null;
  const ltaExemption = ltaExemptionResult?.exemption.toNumber() ?? 0;

  const otherIncomeNet = (otherIncome ?? []).reduce((sum, i) => sum + (i.is_loss ? -Number(i.amount) : Number(i.amount)), 0);
  const priorEmployerGross = (priorEmployer ?? []).reduce((sum, p) => sum + Number(p.gross_salary), 0);
  const priorEmployerTds = (priorEmployer ?? []).reduce((sum, p) => sum + Number(p.tds_deducted), 0);

  const totalGrossSalary = resolution.annualGross.toNumber() + priorEmployerGross;

  const oldRegimeResult = estimateAnnualTax({
    grossSalary: totalGrossSalary,
    hraExemption,
    otherSalaryExemptions: ltaExemption,
    otherChapterVIADeductions: chapterVIADeductions,
    otherIncomeNet,
    config: taxYear.regimes.old,
  });
  const newRegimeResult = estimateAnnualTax({
    grossSalary: totalGrossSalary,
    otherIncomeNet,
    config: taxYear.regimes.new,
  });

  const recommended = oldRegimeResult.totalTaxLiability.lessThan(newRegimeResult.totalTaxLiability) ? "old" : "new";

  return (
    <div className="mx-auto max-w-4xl space-y-6">
      <div>
        <h1 className="text-xl font-semibold text-foreground">My Tax Summary — FY {financialYear}</h1>
        <p className="text-sm text-text-muted">
          Estimate only, based on {taxYear.status} tax rules for FY {taxYear.financialYear}. This is not a filed
          return and does not determine your ITR regime choice.
        </p>
      </div>

      {(oldRegimeResult.hasUnsupportedLoss || newRegimeResult.hasUnsupportedLoss) && (
        <Card>
          <CardContent className="pt-6 text-sm text-warning">
            A declared loss is present in your other income. This application does not compute inter-head set-off
            or carry-forward of losses — the loss has been excluded from this estimate. Consult a tax professional.
          </CardContent>
        </Card>
      )}

      {ltaExemptionResult?.requiresManualReview && (
        <Card>
          <CardContent className="pt-6 text-sm text-warning">
            {ltaComponentAnnual === null
              ? "Your salary structure has no LTA component, so your LTA claim could not be validated against anything your employer pays — it was still applied as an exemption here, but needs manual review before relying on it."
              : "Your LTA claim exceeds the LTA component your employer pays — the exemption has been capped to that amount. Verify the claim."}
          </CardContent>
        </Card>
      )}

      <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
        <RegimeCard title="Old regime" result={oldRegimeResult} highlighted={recommended === "old"} />
        <RegimeCard title="New regime (115BAC, default)" result={newRegimeResult} highlighted={recommended === "new"} />
      </div>

      <Card>
        <CardHeader>
          <CardTitle>Prior employer &amp; TDS so far</CardTitle>
        </CardHeader>
        <CardContent className="grid grid-cols-2 gap-4 text-sm">
          <div>
            <p className="text-text-muted">Prior employer gross salary</p>
            <p className="font-semibold">{formatINR(priorEmployerGross)}</p>
          </div>
          <div>
            <p className="text-text-muted">Prior employer TDS deducted</p>
            <p className="font-semibold">{formatINR(priorEmployerTds)}</p>
          </div>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>Payroll regime preference</CardTitle>
        </CardHeader>
        <CardContent className="space-y-2">
          <p className="text-sm text-text-muted">
            Tell payroll which regime to use for your monthly TDS. This is independent of — and does not decide —
            the regime you choose when filing your own income tax return.
          </p>
          <RegimePreferenceForm financialYear={financialYear} current={preference?.regime} recommended={recommended} />
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>ITR-1 pre-fill JSON (draft)</CardTitle>
        </CardHeader>
        <CardContent className="space-y-2 text-sm">
          <p className="text-text-muted">
            Downloads a best-effort ITR-1 pre-fill JSON built from your salary, declarations, and TDS data on file.
            This is <strong>not</strong> a government-validated schema for the current assessment year — verify every
            field against the official e-filing utility and a tax professional before uploading anything.
          </p>
          <a
            href={`/api/reports/itr-json?financialYear=${financialYear}`}
            className="inline-block text-sm font-medium text-primary underline underline-offset-2"
          >
            Download ITR-1 pre-fill JSON
          </a>
        </CardContent>
      </Card>
    </div>
  );
}

function RegimeCard({
  title,
  result,
  highlighted,
}: {
  title: string;
  result: AnnualTaxEstimateResult;
  highlighted: boolean;
}) {
  return (
    <Card className={highlighted ? "border-primary" : undefined}>
      <CardHeader>
        <CardTitle className="flex items-center justify-between">
          {title}
          {highlighted && <span className="text-xs font-normal text-primary">Lower estimated tax</span>}
        </CardTitle>
      </CardHeader>
      <CardContent className="space-y-1 text-sm">
        <Row label="Gross salary" value={result.grossSalary} />
        <Row label="HRA exemption" value={result.hraExemption} />
        <Row label="Standard deduction" value={result.standardDeduction} />
        <Row label="Chapter VI-A deductions" value={result.chapterVIADeductions} />
        <Row label="Taxable income" value={result.taxableIncome} bold />
        <Row label="Tax before rebate" value={result.slabTax} />
        <Row label="Rebate (87A)" value={result.rebate} />
        {result.surcharge.amount.greaterThan(0) && (
          <>
            <Row label={`Surcharge (${result.surcharge.percent}%)`} value={result.surcharge.amount} />
            <p className="text-xs text-warning">
              Surcharge applies — marginal relief is not computed by this application; consult a tax professional.
            </p>
          </>
        )}
        <Row label="Health &amp; education cess" value={result.cess} />
        <Row label="Estimated annual tax" value={result.totalTaxLiability} bold />
      </CardContent>
    </Card>
  );
}

function Row({ label, value, bold }: { label: string; value: import("decimal.js").default; bold?: boolean }) {
  return (
    <div className={`flex justify-between ${bold ? "font-semibold border-t border-border pt-1 mt-1" : ""}`}>
      <span className="text-text-muted">{label}</span>
      <span>{formatINR(value.toNumber())}</span>
    </div>
  );
}
