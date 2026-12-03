import { describe, expect, it } from "vitest";
import Decimal from "decimal.js";
import {
  resolveSalaryStructure,
  computeMonthlyPayroll,
  SalaryStructureError,
  type ComponentDefinition,
  type TemplateComponent,
} from "./calculation";

function component(overrides: Partial<ComponentDefinition> & { id: string; code: string }): ComponentDefinition {
  return {
    name: overrides.code,
    category: "earning",
    calcType: "fixed_amount",
    percentageBase: null,
    percentageBaseComponentId: null,
    percentageValue: null,
    minAmount: null,
    maxAmount: null,
    includedInGross: true,
    includedInCtc: true,
    includedInTakeHome: true,
    proratable: true,
    isTaxable: true,
    ...overrides,
  };
}

function tc(component: ComponentDefinition, opts: Partial<Omit<TemplateComponent, "component">> = {}): TemplateComponent {
  return {
    component,
    overridePercentageValue: null,
    overrideFixedAmount: null,
    isBalancingComponent: false,
    ...opts,
  };
}

describe("resolveSalaryStructure", () => {
  it("resolves BASIC % of CTC, HRA % of BASIC, and a balancing special allowance", () => {
    // Independently computed expectation: CTC 12,00,000.
    // BASIC = 40% of CTC = 4,80,000. HRA = 50% of BASIC = 2,40,000.
    // Employer PF = 12% of BASIC = 57,600 (employer_contribution, counted in CTC, not gross).
    // Special allowance balances: 12,00,000 - 4,80,000 - 2,40,000 - 57,600 = 4,22,400.
    const basic = component({ id: "basic", code: "BASIC", calcType: "percentage", percentageBase: "ctc", percentageValue: 40 });
    const hra = component({ id: "hra", code: "HRA", calcType: "percentage", percentageBase: "basic", percentageValue: 50 });
    const employerPf = component({
      id: "er-pf",
      code: "ER_PF",
      category: "employer_contribution",
      calcType: "percentage",
      percentageBase: "basic",
      percentageValue: 12,
      includedInGross: false,
      includedInTakeHome: false,
      isTaxable: false,
    });
    const special = component({ id: "special", code: "SPECIAL", calcType: "formula_balance" });

    const result = resolveSalaryStructure(1_200_000, [
      tc(basic),
      tc(hra),
      tc(employerPf),
      tc(special, { isBalancingComponent: true }),
    ]);

    const amounts = Object.fromEntries(result.components.map((c) => [c.code, c.annualAmount.toNumber()]));
    expect(amounts.BASIC).toBe(480_000);
    expect(amounts.HRA).toBe(240_000);
    expect(amounts.ER_PF).toBe(57_600);
    expect(amounts.SPECIAL).toBe(422_400);
    expect(result.annualGross.toNumber()).toBe(480_000 + 240_000 + 422_400);
  });

  it("throws when fixed + percentage components exceed CTC (negative balancing amount)", () => {
    const basic = component({ id: "basic", code: "BASIC", calcType: "fixed_amount" });
    const special = component({ id: "special", code: "SPECIAL", calcType: "formula_balance" });

    expect(() =>
      resolveSalaryStructure(100_000, [
        tc(basic, { overrideFixedAmount: 200_000 }),
        tc(special, { isBalancingComponent: true }),
      ]),
    ).toThrow(SalaryStructureError);
  });

  it("throws on a circular other_component reference", () => {
    const a = component({ id: "a", code: "A", calcType: "percentage", percentageBase: "other_component", percentageBaseComponentId: "b", percentageValue: 10 });
    const b = component({ id: "b", code: "B", calcType: "percentage", percentageBase: "other_component", percentageBaseComponentId: "a", percentageValue: 10 });

    expect(() => resolveSalaryStructure(1_000_000, [tc(a), tc(b)])).toThrow(SalaryStructureError);
  });

  it("clamps a percentage component to its configured max", () => {
    const basic = component({ id: "basic", code: "BASIC", calcType: "percentage", percentageBase: "ctc", percentageValue: 40 });
    const conveyance = component({
      id: "conv",
      code: "CONVEYANCE",
      calcType: "percentage",
      percentageBase: "basic",
      percentageValue: 10,
      maxAmount: 19_200,
    });

    const result = resolveSalaryStructure(2_000_000, [tc(basic), tc(conveyance)]);
    const conv = result.components.find((c) => c.code === "CONVEYANCE")!;
    expect(conv.annualAmount.toNumber()).toBe(19_200);
  });
});

describe("computeMonthlyPayroll", () => {
  const basic = component({ id: "basic", code: "BASIC", calcType: "fixed_amount" });
  const special = component({ id: "special", code: "SPECIAL", calcType: "formula_balance" });
  const pf = component({
    id: "pf",
    code: "EMP_PF",
    category: "deduction",
    calcType: "percentage",
    percentageBase: "basic",
    percentageValue: 12,
    includedInGross: false,
    includedInTakeHome: true,
  });

  const resolution = resolveSalaryStructure(600_000, [
    tc(basic, { overrideFixedAmount: 240_000 }),
    tc(pf),
    tc(special, { isBalancingComponent: true }),
  ]);

  it("pays full month when paidDays equals totalDays", () => {
    const result = computeMonthlyPayroll({ resolution, paidDays: 30, totalDaysInMonth: 30 });
    // Monthly gross = (240,000 + special)/12; special = 600,000 - 240,000 - 28,800(PF) = 331,200.
    expect(result.grossEarnings.toNumber()).toBeCloseTo((240_000 + 331_200) / 12, 2);
    expect(result.totalDeductions.toNumber()).toBeCloseTo(28_800 / 12, 2);
    expect(result.netPay.toNumber()).toBeCloseTo(result.grossEarnings.toNumber() - result.totalDeductions.toNumber(), 2);
  });

  it("prorates earnings and deductions for a mid-month joiner (15 of 30 days)", () => {
    const full = computeMonthlyPayroll({ resolution, paidDays: 30, totalDaysInMonth: 30 });
    const half = computeMonthlyPayroll({ resolution, paidDays: 15, totalDaysInMonth: 30 });
    expect(half.grossEarnings.toNumber()).toBeCloseTo(full.grossEarnings.toNumber() / 2, 1);
    expect(half.totalDeductions.toNumber()).toBeCloseTo(full.totalDeductions.toNumber() / 2, 1);
  });

  it("adds one-time adjustments without prorating them", () => {
    const result = computeMonthlyPayroll({
      resolution,
      paidDays: 15,
      totalDaysInMonth: 30,
      oneTimeAdjustments: [{ code: "BONUS", name: "Performance bonus", category: "earning", amount: 10_000 }],
    });
    const withoutBonus = computeMonthlyPayroll({ resolution, paidDays: 15, totalDaysInMonth: 30 });
    expect(result.grossEarnings.toNumber()).toBeCloseTo(withoutBonus.grossEarnings.toNumber() + 10_000, 2);
  });

  it("never pays more than a full month even if paidDays exceeds totalDays", () => {
    const result = computeMonthlyPayroll({ resolution, paidDays: 31, totalDaysInMonth: 30 });
    const full = computeMonthlyPayroll({ resolution, paidDays: 30, totalDaysInMonth: 30 });
    expect(result.grossEarnings.toNumber()).toBeCloseTo(full.grossEarnings.toNumber(), 2);
  });
});

describe("Decimal precision", () => {
  it("does not lose precision the way floating point would", () => {
    // 0.1 + 0.2 !== 0.3 in IEEE754; Decimal must get this exactly right.
    expect(new Decimal("0.1").plus("0.2").toString()).toBe("0.3");
  });
});
