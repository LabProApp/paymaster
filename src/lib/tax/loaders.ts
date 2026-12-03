import "server-only";
import type { SupabaseClient } from "@supabase/supabase-js";
import type { RegimeConfig, Regime } from "./calculation";

interface TaxSlabRow {
  income_from: number | string;
  income_to: number | string | null;
  rate_percent: number | string;
}
interface SurchargeRow {
  income_threshold: number | string;
  surcharge_percent: number | string;
}
interface RegimeConfigRow {
  regime: Regime;
  standard_deduction: number | string;
  rebate_income_limit: number | string | null;
  rebate_max_amount: number | string | null;
  cess_percent: number | string;
  tax_slabs: TaxSlabRow[];
  tax_surcharge_brackets: SurchargeRow[];
}

export interface LoadedTaxYear {
  id: string;
  financialYear: string;
  status: string;
  regimes: Record<Regime, RegimeConfig>;
}

/**
 * Loads the tax year to use for a financial year: prefers a company-specific
 * override, falls back to the global default, and only returns a year whose
 * status is 'reviewed' or 'active' — a draft year is never used for an
 * employee-facing estimate, however close the slabs may look.
 */
export async function loadUsableTaxYear(
  supabase: SupabaseClient,
  companyId: string,
  financialYear: string,
): Promise<LoadedTaxYear | null> {
  const { data } = await supabase
    .from("tax_years")
    .select("id, financial_year, status, company_id, tax_regime_configs(regime, standard_deduction, rebate_income_limit, rebate_max_amount, cess_percent, tax_slabs(*), tax_surcharge_brackets(*))")
    .eq("financial_year", financialYear)
    .in("status", ["reviewed", "active"])
    .or(`company_id.eq.${companyId},company_id.is.null`)
    .order("company_id", { ascending: false, nullsFirst: false }) // company-specific override wins over global
    .limit(1)
    .maybeSingle();

  if (!data) return null;

  const configs = (data as unknown as { tax_regime_configs: RegimeConfigRow[] }).tax_regime_configs;
  const regimes = {} as Record<Regime, RegimeConfig>;

  for (const cfg of configs) {
    regimes[cfg.regime] = {
      regime: cfg.regime,
      standardDeduction: Number(cfg.standard_deduction),
      rebateIncomeLimit: cfg.rebate_income_limit === null ? null : Number(cfg.rebate_income_limit),
      rebateMaxAmount: cfg.rebate_max_amount === null ? null : Number(cfg.rebate_max_amount),
      cessPercent: Number(cfg.cess_percent),
      slabs: cfg.tax_slabs
        .map((s) => ({
          incomeFrom: Number(s.income_from),
          incomeTo: s.income_to === null ? null : Number(s.income_to),
          ratePercent: Number(s.rate_percent),
        }))
        .sort((a, b) => a.incomeFrom - b.incomeFrom),
      surchargeBrackets: cfg.tax_surcharge_brackets.map((b) => ({
        incomeThreshold: Number(b.income_threshold),
        surchargePercent: Number(b.surcharge_percent),
      })),
    };
  }

  if (!regimes.old || !regimes.new) return null;

  return {
    id: (data as { id: string }).id,
    financialYear: (data as { financial_year: string }).financial_year,
    status: (data as { status: string }).status,
    regimes,
  };
}
