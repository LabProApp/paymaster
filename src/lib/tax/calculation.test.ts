import { describe, expect, it } from "vitest";
import Decimal from "decimal.js";
import { computeSlabTax, estimateAnnualTax, computeHraExemption, computeLtaExemption, type RegimeConfig } from "./calculation";

// FY 2025-26 configs as seeded in supabase/migrations/0016_seed_tax_years.sql.
const NEW_REGIME: RegimeConfig = {
  regime: "new",
  standardDeduction: 75_000,
  rebateIncomeLimit: 1_200_000,
  rebateMaxAmount: 60_000,
  cessPercent: 4,
  slabs: [
    { incomeFrom: 0, incomeTo: 400_000, ratePercent: 0 },
    { incomeFrom: 400_000, incomeTo: 800_000, ratePercent: 5 },
    { incomeFrom: 800_000, incomeTo: 1_200_000, ratePercent: 10 },
    { incomeFrom: 1_200_000, incomeTo: 1_600_000, ratePercent: 15 },
    { incomeFrom: 1_600_000, incomeTo: 2_000_000, ratePercent: 20 },
    { incomeFrom: 2_000_000, incomeTo: 2_400_000, ratePercent: 25 },
    { incomeFrom: 2_400_000, incomeTo: null, ratePercent: 30 },
  ],
  surchargeBrackets: [
    { incomeThreshold: 5_000_000, surchargePercent: 10 },
    { incomeThreshold: 10_000_000, surchargePercent: 15 },
    { incomeThreshold: 20_000_000, surchargePercent: 25 },
  ],
};

const OLD_REGIME: RegimeConfig = {
  regime: "old",
  standardDeduction: 50_000,
  rebateIncomeLimit: 500_000,
  rebateMaxAmount: 12_500,
  cessPercent: 4,
  slabs: [
    { incomeFrom: 0, incomeTo: 250_000, ratePercent: 0 },
    { incomeFrom: 250_000, incomeTo: 500_000, ratePercent: 5 },
    { incomeFrom: 500_000, incomeTo: 1_000_000, ratePercent: 20 },
    { incomeFrom: 1_000_000, incomeTo: null, ratePercent: 30 },
  ],
  surchargeBrackets: [
    { incomeThreshold: 5_000_000, surchargePercent: 10 },
    { incomeThreshold: 10_000_000, surchargePercent: 15 },
    { incomeThreshold: 20_000_000, surchargePercent: 25 },
    { incomeThreshold: 50_000_000, surchargePercent: 37 },
  ],
};

describe("computeSlabTax", () => {
  it("matches a hand-computed new-regime slab tax at 15,00,000 taxable income", () => {
    // 0-4L: 0; 4-8L: 20,000; 8-12L: 40,000; 12-15L: 45,000 => 1,05,000
    expect(computeSlabTax(new Decimal(1_500_000), NEW_REGIME.slabs).toNumber()).toBe(105_000);
  });

  it("matches a hand-computed old-regime slab tax at 6,00,000 taxable income", () => {
    // 0-2.5L: 0; 2.5-5L: 12,500; 5-6L: 20,000 => 32,500
    expect(computeSlabTax(new Decimal(600_000), OLD_REGIME.slabs).toNumber()).toBe(32_500);
  });
});

describe("estimateAnnualTax — new regime", () => {
  it("wipes out tax via the 87A rebate exactly at the 12,00,000 taxable-income cliff", () => {
    // Gross salary chosen so taxable income lands exactly at 12,00,000:
    // 12,75,000 - 75,000 standard deduction = 12,00,000.
    const result = estimateAnnualTax({ grossSalary: 1_275_000, config: NEW_REGIME });
    expect(result.taxableIncome.toNumber()).toBe(1_200_000);
    expect(result.slabTax.toNumber()).toBe(60_000);
    expect(result.rebate.toNumber()).toBe(60_000);
    expect(result.totalTaxLiability.toNumber()).toBe(0);
  });

  it("applies slab tax plus 4% cess just above the rebate cliff", () => {
    // Taxable income 12,00,001 is NOT eligible for the rebate per the
    // >= limit check (rebate applies only at/below the limit).
    const result = estimateAnnualTax({ grossSalary: 1_575_000, config: NEW_REGIME });
    expect(result.taxableIncome.toNumber()).toBe(1_500_000);
    expect(result.slabTax.toNumber()).toBe(105_000);
    expect(result.rebate.toNumber()).toBe(0);
    expect(result.cess.toNumber()).toBeCloseTo(105_000 * 0.04, 6);
    expect(result.totalTaxLiability.toNumber()).toBeCloseTo(105_000 * 1.04, 6);
  });

  it("flags surcharge cases as requiring manual review instead of silently computing marginal relief", () => {
    const result = estimateAnnualTax({ grossSalary: 60_000_000, config: NEW_REGIME });
    expect(result.surcharge.requiresManualReview).toBe(true);
    expect(result.surcharge.percent).toBe(25);
  });
});

describe("estimateAnnualTax — old regime with Chapter VI-A deductions", () => {
  it("reduces taxable income by approved 80C/80D-style deductions before slab tax", () => {
    const withoutDeductions = estimateAnnualTax({ grossSalary: 1_000_000, config: OLD_REGIME });
    const withDeductions = estimateAnnualTax({
      grossSalary: 1_000_000,
      otherChapterVIADeductions: 150_000,
      config: OLD_REGIME,
    });
    expect(withDeductions.taxableIncome.toNumber()).toBe(withoutDeductions.taxableIncome.toNumber() - 150_000);
    expect(withDeductions.totalTaxLiability.lessThan(withoutDeductions.totalTaxLiability)).toBe(true);
  });

  it("ignores Chapter VI-A deductions entirely under the new regime", () => {
    const result = estimateAnnualTax({
      grossSalary: 1_000_000,
      otherChapterVIADeductions: 150_000,
      config: NEW_REGIME,
    });
    expect(result.chapterVIADeductions.toNumber()).toBe(0);
  });
});

describe("computeHraExemption", () => {
  it("matches a hand-computed least-of-three HRA exemption (non-metro)", () => {
    // basic+DA 4,80,000/yr, HRA received 2,40,000/yr, rent paid 1,80,000/yr, non-metro.
    // (a) HRA received = 2,40,000
    // (b) rent - 10% of basic = 1,80,000 - 48,000 = 1,32,000
    // (c) 40% of basic (non-metro) = 1,92,000
    // least = 1,32,000
    const exemption = computeHraExemption({
      basicPlusDaAnnual: 480_000,
      hraReceivedAnnual: 240_000,
      rentPaidAnnual: 180_000,
      isMetro: false,
    });
    expect(exemption.toNumber()).toBe(132_000);
  });

  it("is capped by HRA actually received even if rent is very high", () => {
    const exemption = computeHraExemption({
      basicPlusDaAnnual: 480_000,
      hraReceivedAnnual: 100_000,
      rentPaidAnnual: 1_000_000,
      isMetro: true,
    });
    expect(exemption.toNumber()).toBe(100_000);
  });
});

describe("computeLtaExemption", () => {
  it("exempts the lower of amount spent and the LTA component received, no review needed", () => {
    const result = computeLtaExemption({ amountSpentAnnual: 20_000, ltaComponentReceivedAnnual: 30_000 });
    expect(result.exemption.toNumber()).toBe(20_000);
    expect(result.requiresManualReview).toBe(false);
  });

  it("caps the exemption at the LTA component and flags for review when the claim exceeds it", () => {
    const result = computeLtaExemption({ amountSpentAnnual: 50_000, ltaComponentReceivedAnnual: 30_000 });
    expect(result.exemption.toNumber()).toBe(30_000);
    expect(result.requiresManualReview).toBe(true);
  });

  it("exempts the full claimed amount but flags for review when there is no LTA component at all", () => {
    const result = computeLtaExemption({ amountSpentAnnual: 20_000, ltaComponentReceivedAnnual: null });
    expect(result.exemption.toNumber()).toBe(20_000);
    expect(result.requiresManualReview).toBe(true);
  });
});
