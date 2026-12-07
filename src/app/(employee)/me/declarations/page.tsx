import { requireUser } from "@/lib/auth/session";
import { createClient } from "@/lib/supabase/server";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { formatINR, financialYearLabel } from "@/lib/utils";
import { SUPPORTED_SECTIONS } from "@/lib/tax/deduction-caps";
import { loadTemplateComponents } from "@/lib/compensation/loaders";
import { resolveSalaryStructure } from "@/lib/payroll/calculation";
import { DeclarationForm } from "./declaration-form";
import { HraClaimForm } from "./hra-claim-form";
import { LtaClaimForm } from "./lta-claim-form";
import { OtherIncomeForm } from "./other-income-form";
import { PriorEmployerForm } from "./prior-employer-form";

const STATUS_VARIANT: Record<string, "success" | "warning" | "danger" | "neutral"> = {
  draft: "neutral",
  submitted: "warning",
  approved: "success",
  rejected: "danger",
  needs_correction: "warning",
};

export default async function MyDeclarationsPage() {
  const user = await requireUser();
  const financialYear = financialYearLabel();
  const supabase = await createClient();

  const { data: employee } = await supabase.from("employees").select("id").eq("user_id", user.id).maybeSingle();
  if (!employee) {
    return (
      <Card>
        <CardContent className="pt-6 text-sm text-text-muted">No employee record linked to your account.</CardContent>
      </Card>
    );
  }

  const [{ data: declarations }, { data: hraClaim }, { data: ltaClaim }, { data: otherIncome }, { data: priorEmployer }, { data: assignment }] =
    await Promise.all([
      supabase
        .from("employee_tax_declarations")
        .select("*")
        .eq("employee_id", employee.id)
        .eq("financial_year", financialYear)
        .order("created_at", { ascending: false }),
      supabase
        .from("employee_hra_claims")
        .select("*")
        .eq("employee_id", employee.id)
        .eq("financial_year", financialYear)
        .maybeSingle(),
      supabase
        .from("employee_lta_claims")
        .select("*")
        .eq("employee_id", employee.id)
        .eq("financial_year", financialYear)
        .maybeSingle(),
      supabase
        .from("employee_other_income")
        .select("*")
        .eq("employee_id", employee.id)
        .eq("financial_year", financialYear)
        .order("created_at", { ascending: false }),
      supabase
        .from("employee_prior_employer_income")
        .select("*")
        .eq("employee_id", employee.id)
        .eq("financial_year", financialYear),
      supabase
        .from("employee_salary_assignments")
        .select("template_id, annual_ctc")
        .eq("employee_id", employee.id)
        .is("effective_to", null)
        .maybeSingle(),
    ]);

  let computedBasicDaAnnual = 0;
  let computedHraReceivedAnnual = 0;
  let computedLtaComponentAnnual: number | null = null;
  let salaryComponents: { code: string; name: string; annualAmount: number }[] = [];

  if (assignment) {
    const templateComponents = await loadTemplateComponents(supabase, assignment.template_id);
    const resolution = resolveSalaryStructure(Number(assignment.annual_ctc), templateComponents);
    computedBasicDaAnnual = resolution.components.find((c) => c.code === "BASIC")?.annualAmount.toNumber() ?? 0;
    computedHraReceivedAnnual = resolution.components.find((c) => c.code === "HRA")?.annualAmount.toNumber() ?? 0;
    const ltaComponent = resolution.components.find((c) => c.code === "LTA");
    computedLtaComponentAnnual = ltaComponent ? ltaComponent.annualAmount.toNumber() : null;
    salaryComponents = resolution.components
      .filter((c) => c.category === "earning" || c.category === "reimbursement")
      .map((c) => ({ code: c.code, name: c.name, annualAmount: c.annualAmount.toNumber() }));
  }

  return (
    <div className="mx-auto max-w-3xl space-y-6">
      <div>
        <h1 className="text-xl font-semibold text-foreground">Investment Declarations — FY {financialYear}</h1>
        <p className="text-sm text-text-muted">
          Document upload is not available yet; declarations are self-attested amounts pending HR/payroll review.
        </p>
      </div>

      {salaryComponents.length > 0 && (
        <Card>
          <CardHeader>
            <CardTitle>Your current salary components (annual)</CardTitle>
          </CardHeader>
          <CardContent>
            <p className="mb-2 text-sm text-text-muted">
              Auto-calculated from your current salary structure. Used to prefill the HRA and LTA claims below.
            </p>
            <ul className="divide-y divide-border text-sm">
              {salaryComponents.map((c) => (
                <li key={c.code} className="flex items-center justify-between py-1.5">
                  <span>{c.name}</span>
                  <span className="font-medium">{formatINR(c.annualAmount)}</span>
                </li>
              ))}
            </ul>
          </CardContent>
        </Card>
      )}

      <Card>
        <CardHeader>
          <CardTitle>Declare an investment or expense</CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          <DeclarationForm financialYear={financialYear} sections={SUPPORTED_SECTIONS} />
          <ul className="divide-y divide-border">
            {(declarations ?? []).map((d) => (
              <li key={d.id} className="flex items-center justify-between py-2 text-sm">
                <span>
                  {d.section_code} — {formatINR(d.declared_amount)}
                  {d.description ? ` (${d.description})` : ""}
                </span>
                <Badge variant={STATUS_VARIANT[d.status]}>{d.status.replace("_", " ")}</Badge>
              </li>
            ))}
            {(declarations ?? []).length === 0 && (
              <li className="py-4 text-center text-sm text-text-muted">No declarations yet.</li>
            )}
          </ul>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>HRA claim</CardTitle>
        </CardHeader>
        <CardContent>
          <HraClaimForm
            financialYear={financialYear}
            existing={hraClaim}
            computedBasicDaAnnual={computedBasicDaAnnual}
            computedHraReceivedAnnual={computedHraReceivedAnnual}
          />
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>LTA claim</CardTitle>
        </CardHeader>
        <CardContent className="space-y-2">
          <p className="text-sm text-text-muted">
            Section 10(5) exemption for travel costs, limited to the lower of what you spent and any LTA component
            your employer pays.{" "}
            {computedLtaComponentAnnual === null
              ? "Your salary structure has no LTA component, so any claim here will need manual review."
              : `Your LTA component is ${formatINR(computedLtaComponentAnnual)}/year.`}
          </p>
          <LtaClaimForm financialYear={financialYear} existing={ltaClaim} />
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>Other income</CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          <OtherIncomeForm financialYear={financialYear} />
          <ul className="divide-y divide-border">
            {(otherIncome ?? []).map((i) => (
              <li key={i.id} className="py-2 text-sm">
                {i.income_type.replace("_", " ")}: {i.is_loss ? "-" : ""}
                {formatINR(i.amount)}
              </li>
            ))}
          </ul>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>Previous employer income &amp; TDS (this financial year)</CardTitle>
        </CardHeader>
        <CardContent>
          <PriorEmployerForm financialYear={financialYear} existing={(priorEmployer ?? [])[0]} />
        </CardContent>
      </Card>
    </div>
  );
}
