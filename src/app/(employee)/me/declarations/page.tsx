import { requireUser } from "@/lib/auth/session";
import { createClient } from "@/lib/supabase/server";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { formatINR, financialYearLabel } from "@/lib/utils";
import { SUPPORTED_SECTIONS } from "@/lib/tax/deduction-caps";
import { DeclarationForm } from "./declaration-form";
import { HraClaimForm } from "./hra-claim-form";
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

  const [{ data: declarations }, { data: hraClaim }, { data: otherIncome }, { data: priorEmployer }] =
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
    ]);

  return (
    <div className="mx-auto max-w-3xl space-y-6">
      <div>
        <h1 className="text-xl font-semibold text-foreground">Investment Declarations — FY {financialYear}</h1>
        <p className="text-sm text-text-muted">
          Document upload is not available yet; declarations are self-attested amounts pending HR/payroll review.
        </p>
      </div>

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
          <HraClaimForm financialYear={financialYear} existing={hraClaim} />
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
