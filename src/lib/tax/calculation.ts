import Decimal from "decimal.js";

export type Regime = "old" | "new";

export interface TaxSlabDef {
  incomeFrom: number;
  incomeTo: number | null;
  ratePercent: number;
}

export interface SurchargeBracketDef {
  incomeThreshold: number;
  surchargePercent: number;
}

export interface RegimeConfig {
  regime: Regime;
  standardDeduction: number;
  rebateIncomeLimit: number | null;
  rebateMaxAmount: number | null;
  cessPercent: number;
  slabs: TaxSlabDef[];
  surchargeBrackets: SurchargeBracketDef[];
}

/** Progressive slab tax on taxable income. Slabs must be sorted ascending and contiguous. */
export function computeSlabTax(taxableIncome: Decimal, slabs: TaxSlabDef[]): Decimal {
  let tax = new Decimal(0);
  for (const slab of slabs) {
    const from = new Decimal(slab.incomeFrom);
    const to = slab.incomeTo === null ? null : new Decimal(slab.incomeTo);
    if (taxableIncome.lessThanOrEqualTo(from)) continue;

    const upper = to === null ? taxableIncome : Decimal.min(taxableIncome, to);
    const slabAmount = upper.minus(from);
    if (slabAmount.lessThanOrEqualTo(0)) continue;

    tax = tax.plus(slabAmount.times(slab.ratePercent).dividedBy(100));
  }
  return tax;
}

/** Section 87A style rebate: full waiver up to rebateMaxAmount when taxable income is at/below the limit. */
export function computeRebate(taxableIncome: Decimal, taxBeforeRebate: Decimal, config: RegimeConfig): Decimal {
  if (config.rebateIncomeLimit === null || config.rebateMaxAmount === null) return new Decimal(0);
  if (taxableIncome.greaterThan(config.rebateIncomeLimit)) return new Decimal(0);
  return Decimal.min(taxBeforeRebate, config.rebateMaxAmount);
}

export interface SurchargeResult {
  percent: number;
  amount: Decimal;
  /** True when a non-zero surcharge bracket applies — marginal relief is not
   * computed, so the caller must flag the total as needing manual review. */
  requiresManualReview: boolean;
}

export function computeSurcharge(taxableIncome: Decimal, taxAfterRebate: Decimal, brackets: SurchargeBracketDef[]): SurchargeResult {
  const sorted = [...brackets].sort((a, b) => b.incomeThreshold - a.incomeThreshold);
  const applicable = sorted.find((b) => taxableIncome.greaterThan(b.incomeThreshold));
  if (!applicable) return { percent: 0, amount: new Decimal(0), requiresManualReview: false };

  const amount = taxAfterRebate.times(applicable.surchargePercent).dividedBy(100);
  return { percent: applicable.surchargePercent, amount, requiresManualReview: true };
}

export interface AnnualTaxEstimateInput {
  grossSalary: number;
  hraExemption?: number; // old regime only; 0 for new regime
  /** Other Section 10 salary exemptions (e.g. LTA) — old regime only; 0 for new regime. */
  otherSalaryExemptions?: number;
  otherChapterVIADeductions?: number; // sum of approved 80C/80D/80E/80G/etc, caps applied by caller
  otherIncomeNet?: number; // positive = taxable other income, negative = loss (not set off automatically)
  priorEmployerTdsAlreadyPaid?: number;
  config: RegimeConfig;
}

export interface AnnualTaxEstimateResult {
  grossSalary: Decimal;
  hraExemption: Decimal;
  otherSalaryExemptions: Decimal;
  incomeFromSalary: Decimal;
  standardDeduction: Decimal;
  chapterVIADeductions: Decimal;
  otherIncomeNet: Decimal;
  taxableIncome: Decimal;
  slabTax: Decimal;
  rebate: Decimal;
  taxAfterRebate: Decimal;
  surcharge: SurchargeResult;
  cess: Decimal;
  totalTaxLiability: Decimal;
  hasUnsupportedLoss: boolean;
}

export function estimateAnnualTax(input: AnnualTaxEstimateInput): AnnualTaxEstimateResult {
  const grossSalary = new Decimal(input.grossSalary);
  const hraExemption = new Decimal(input.hraExemption ?? 0);
  const otherSalaryExemptions = new Decimal(input.otherSalaryExemptions ?? 0);
  const standardDeduction = new Decimal(input.config.standardDeduction);
  const incomeFromSalary = Decimal.max(
    0,
    grossSalary.minus(hraExemption).minus(otherSalaryExemptions).minus(standardDeduction),
  );

  const chapterVIADeductions =
    input.config.regime === "old" ? new Decimal(input.otherChapterVIADeductions ?? 0) : new Decimal(0);

  const otherIncomeNet = new Decimal(input.otherIncomeNet ?? 0);
  const hasUnsupportedLoss = otherIncomeNet.lessThan(0);

  const taxableIncome = Decimal.max(
    0,
    incomeFromSalary.plus(hasUnsupportedLoss ? 0 : otherIncomeNet).minus(chapterVIADeductions),
  ).toDecimalPlaces(0, Decimal.ROUND_DOWN);

  const slabTax = computeSlabTax(taxableIncome, input.config.slabs);
  const rebate = computeRebate(taxableIncome, slabTax, input.config);
  const taxAfterRebate = Decimal.max(0, slabTax.minus(rebate));
  const surcharge = computeSurcharge(taxableIncome, taxAfterRebate, input.config.surchargeBrackets);
  const cess = taxAfterRebate.plus(surcharge.amount).times(input.config.cessPercent).dividedBy(100);
  const totalTaxLiability = taxAfterRebate.plus(surcharge.amount).plus(cess);

  return {
    grossSalary,
    hraExemption,
    otherSalaryExemptions,
    incomeFromSalary,
    standardDeduction,
    chapterVIADeductions,
    otherIncomeNet,
    taxableIncome,
    slabTax,
    rebate,
    taxAfterRebate,
    surcharge,
    cess,
    totalTaxLiability,
    hasUnsupportedLoss,
  };
}

export interface HraExemptionInput {
  basicPlusDaAnnual: number;
  hraReceivedAnnual: number;
  rentPaidAnnual: number;
  isMetro: boolean;
}

/**
 * Section 10(13A) HRA exemption: least of (a) HRA actually received,
 * (b) rent paid minus 10% of basic+DA, (c) 50% of basic+DA (metro) or 40%
 * (non-metro). Old regime only — the new regime does not allow this
 * exemption at all.
 */
export function computeHraExemption(input: HraExemptionInput): Decimal {
  const basicPlusDa = new Decimal(input.basicPlusDaAnnual);
  const hraReceived = new Decimal(input.hraReceivedAnnual);
  const rentPaid = new Decimal(input.rentPaidAnnual);

  const excessRent = Decimal.max(0, rentPaid.minus(basicPlusDa.times(0.1)));
  const cityLimit = basicPlusDa.times(input.isMetro ? 0.5 : 0.4);

  return Decimal.min(hraReceived, excessRent, cityLimit);
}

export interface LtaExemptionInput {
  amountSpentAnnual: number;
  /** Annual LTA salary component actually paid, or null if the employer has no such component. */
  ltaComponentReceivedAnnual: number | null;
}

export interface LtaExemptionResult {
  exemption: Decimal;
  /** True when there's no LTA component to validate the claim against, or the claim exceeds it. */
  requiresManualReview: boolean;
}

/**
 * Section 10(5) LTA exemption: lower of amount actually spent on eligible
 * travel and the LTA component the employer pays. Block-year eligibility
 * (2 journeys per 4-calendar-year block) is not validated here.
 */
export function computeLtaExemption(input: LtaExemptionInput): LtaExemptionResult {
  const spent = new Decimal(input.amountSpentAnnual);
  if (input.ltaComponentReceivedAnnual === null) {
    return { exemption: spent, requiresManualReview: true };
  }
  const componentReceived = new Decimal(input.ltaComponentReceivedAnnual);
  return {
    exemption: Decimal.min(spent, componentReceived),
    requiresManualReview: spent.greaterThan(componentReceived),
  };
}
