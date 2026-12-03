import { requireAdminUser } from "@/lib/auth/session";
import { createClient } from "@/lib/supabase/server";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { formatINR } from "@/lib/utils";
import { promoteTaxYearStatus } from "./actions";

const STATUS_VARIANT: Record<string, "success" | "warning" | "danger" | "neutral"> = {
  draft: "warning",
  reviewed: "neutral",
  active: "success",
  archived: "neutral",
};

interface TaxSlabRow {
  id: string;
  slab_order: number;
  income_from: number;
  income_to: number | null;
  rate_percent: number;
}
interface RegimeConfigRow {
  id: string;
  regime: string;
  is_default_regime: boolean;
  standard_deduction: number;
  rebate_max_amount: number | null;
  rebate_income_limit: number | null;
  cess_percent: number;
  tax_slabs: TaxSlabRow[];
}
interface TaxYearRow {
  id: string;
  financial_year: string;
  assessment_year: string | null;
  governing_act: string;
  company_id: string | null;
  status: string;
  source_reference: string;
  notes: string | null;
  tax_regime_configs: RegimeConfigRow[];
}

export default async function TaxConfigPage() {
  const user = await requireAdminUser();
  const supabase = await createClient();

  const { data: yearsRaw } = await supabase
    .from("tax_years")
    .select("*, tax_regime_configs(*, tax_slabs(*), tax_surcharge_brackets(*))")
    .order("financial_year", { ascending: false });
  const years = (yearsRaw ?? []) as unknown as TaxYearRow[];

  return (
    <div className="mx-auto max-w-4xl space-y-6">
      <div>
        <h1 className="text-xl font-semibold text-foreground">Tax configuration</h1>
        <p className="text-sm text-text-muted">
          Versioned, source-referenced Indian income tax rules by financial year and regime.
        </p>
      </div>

      <Card>
        <CardContent className="pt-6 text-sm text-warning">
          Rules shown as <strong>draft</strong> are unverified and must not be used for real payroll
          or employee tax estimates until a qualified payroll or tax professional has reviewed them
          against the Finance Act / Gazette notification and a super admin has promoted the status.
        </CardContent>
      </Card>

      {years.map((year) => (
        <Card key={year.id}>
          <CardHeader className="flex flex-row items-center justify-between space-y-0">
            <div>
              <CardTitle>
                FY {year.financial_year} {year.assessment_year ? `(AY ${year.assessment_year})` : ""}
              </CardTitle>
              <p className="text-xs text-text-muted">
                {year.governing_act === "income_tax_act_2025" ? "Income-tax Act, 2025" : "Income-tax Act, 1961"}
                {year.company_id ? " · Company-specific override" : " · Global default"}
              </p>
            </div>
            <Badge variant={STATUS_VARIANT[year.status]}>{year.status}</Badge>
          </CardHeader>
          <CardContent className="space-y-4">
            <p className="text-sm text-text-muted">{year.source_reference}</p>
            {year.notes && <p className="text-sm italic text-text-muted">{year.notes}</p>}

            {(year.tax_regime_configs ?? []).map((cfg) => (
              <div key={cfg.id} className="rounded-md border border-border p-3">
                <p className="mb-2 text-sm font-medium">
                  {cfg.regime === "new" ? "New regime (115BAC)" : "Old regime"}
                  {cfg.is_default_regime && <span className="ml-2 text-xs text-primary">Default</span>}
                </p>
                <p className="mb-2 text-xs text-text-muted">
                  Standard deduction {formatINR(cfg.standard_deduction)} · Rebate up to{" "}
                  {cfg.rebate_max_amount ? formatINR(cfg.rebate_max_amount) : "—"} if taxable income ≤{" "}
                  {cfg.rebate_income_limit ? formatINR(cfg.rebate_income_limit) : "—"} · Cess {cfg.cess_percent}%
                </p>
                <table className="w-full text-xs">
                  <tbody>
                    {(cfg.tax_slabs ?? [])
                      .sort((a, b) => a.slab_order - b.slab_order)
                      .map((s) => (
                        <tr key={s.id} className="border-t border-border">
                          <td className="py-1">
                            {formatINR(s.income_from)} – {s.income_to ? formatINR(s.income_to) : "above"}
                          </td>
                          <td className="py-1 text-right">{s.rate_percent}%</td>
                        </tr>
                      ))}
                  </tbody>
                </table>
              </div>
            ))}

            {user.isSuperAdmin && (
              <div className="flex gap-2 border-t border-border pt-3">
                {year.status !== "reviewed" && (
                  <form action={promoteTaxYearStatus.bind(null, year.id, "reviewed")}>
                    <Button type="submit" size="sm" variant="outline">
                      Mark reviewed
                    </Button>
                  </form>
                )}
                {year.status !== "active" && (
                  <form action={promoteTaxYearStatus.bind(null, year.id, "active")}>
                    <Button type="submit" size="sm">
                      Mark active
                    </Button>
                  </form>
                )}
                {year.status !== "draft" && (
                  <form action={promoteTaxYearStatus.bind(null, year.id, "draft")}>
                    <Button type="submit" size="sm" variant="ghost">
                      Revert to draft
                    </Button>
                  </form>
                )}
              </div>
            )}
          </CardContent>
        </Card>
      ))}
    </div>
  );
}
