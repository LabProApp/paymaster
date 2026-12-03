import Decimal from "decimal.js";

export class SalaryStructureError extends Error {}

export type ComponentCategory =
  | "earning"
  | "deduction"
  | "reimbursement"
  | "benefit"
  | "employer_contribution"
  | "provision";

export type ComponentCalcType = "fixed_amount" | "percentage" | "formula_balance";
export type PercentageBase = "ctc" | "gross" | "basic" | "other_component" | null;

export interface ComponentDefinition {
  id: string;
  code: string;
  name: string;
  category: ComponentCategory;
  calcType: ComponentCalcType;
  percentageBase: PercentageBase;
  percentageBaseComponentId: string | null;
  percentageValue: number | null;
  minAmount: number | null;
  maxAmount: number | null;
  includedInGross: boolean;
  includedInCtc: boolean;
  includedInTakeHome: boolean;
  proratable: boolean;
  isTaxable: boolean;
}

/** A component as attached to a structure template, with per-template overrides. */
export interface TemplateComponent {
  component: ComponentDefinition;
  overridePercentageValue: number | null;
  overrideFixedAmount: number | null;
  isBalancingComponent: boolean;
}

export interface ResolvedComponentAmount {
  componentId: string;
  code: string;
  name: string;
  category: ComponentCategory;
  annualAmount: Decimal;
  includedInGross: boolean;
  includedInCtc: boolean;
  includedInTakeHome: boolean;
  proratable: boolean;
  isTaxable: boolean;
}

export interface StructureResolution {
  annualCtc: Decimal;
  components: ResolvedComponentAmount[];
  annualGross: Decimal;
  annualEmployeeDeductions: Decimal;
  annualEmployerContributions: Decimal;
  annualTakeHome: Decimal;
}

const BASIC_CODE = "BASIC";

/**
 * Resolves a CTC amount against a salary structure template into per-component
 * annual amounts. Percentage components may reference CTC, the resolved
 * BASIC component, or another specific component (topologically resolved);
 * at most one component may be a "balancing" component that absorbs
 * CTC - sum(other included-in-CTC components).
 *
 * Throws SalaryStructureError for circular references or a CTC too low to
 * satisfy the fixed/percentage components (negative balancing amount) —
 * callers must surface this for correction rather than silently clamping.
 */
export function resolveSalaryStructure(annualCtc: number, templateComponents: TemplateComponent[]): StructureResolution {
  const ctc = new Decimal(annualCtc);
  const resolved = new Map<string, Decimal>();
  const byId = new Map(templateComponents.map((tc) => [tc.component.id, tc]));

  const balancing = templateComponents.filter((tc) => tc.isBalancingComponent);
  if (balancing.length > 1) {
    throw new SalaryStructureError("Only one component may be configured as the balancing component.");
  }
  const nonBalancing = templateComponents.filter((tc) => !tc.isBalancingComponent);

  function effectivePercentage(tc: TemplateComponent): Decimal {
    const v = tc.overridePercentageValue ?? tc.component.percentageValue;
    if (v === null || v === undefined) {
      throw new SalaryStructureError(`Component ${tc.component.code} is percentage-based but has no percentage value.`);
    }
    return new Decimal(v).dividedBy(100);
  }

  function clamp(tc: TemplateComponent, amount: Decimal): Decimal {
    let a = amount;
    if (tc.component.minAmount !== null && a.lessThan(tc.component.minAmount)) a = new Decimal(tc.component.minAmount);
    if (tc.component.maxAmount !== null && a.greaterThan(tc.component.maxAmount)) a = new Decimal(tc.component.maxAmount);
    return a;
  }

  // Iteratively resolve components whose dependencies are already known.
  // Fixed amounts and CTC-based percentages have no dependency; basic- and
  // other-component-based percentages depend on another component having
  // resolved first.
  let remaining = [...nonBalancing];
  let progressed = true;
  while (remaining.length > 0 && progressed) {
    progressed = false;
    const next: TemplateComponent[] = [];

    for (const tc of remaining) {
      const c = tc.component;

      if (c.calcType === "fixed_amount") {
        const annual = tc.overrideFixedAmount ?? null;
        if (annual === null) throw new SalaryStructureError(`Component ${c.code} has no fixed amount configured.`);
        resolved.set(c.id, clamp(tc, new Decimal(annual)));
        progressed = true;
        continue;
      }

      if (c.calcType !== "percentage") {
        next.push(tc);
        continue;
      }

      if (c.percentageBase === "ctc") {
        resolved.set(c.id, clamp(tc, ctc.times(effectivePercentage(tc))));
        progressed = true;
      } else if (c.percentageBase === "basic") {
        const basicEntry = [...byId.values()].find((t) => t.component.code === BASIC_CODE);
        if (!basicEntry) throw new SalaryStructureError("No BASIC component found for a basic-percentage component.");
        const basicAmount = resolved.get(basicEntry.component.id);
        if (basicAmount === undefined) {
          next.push(tc); // BASIC not resolved yet; retry next pass
        } else {
          resolved.set(c.id, clamp(tc, basicAmount.times(effectivePercentage(tc))));
          progressed = true;
        }
      } else if (c.percentageBase === "other_component") {
        if (!c.percentageBaseComponentId) throw new SalaryStructureError(`Component ${c.code} is missing its percentage base component.`);
        const baseAmount = resolved.get(c.percentageBaseComponentId);
        if (baseAmount === undefined) {
          next.push(tc);
        } else {
          resolved.set(c.id, clamp(tc, baseAmount.times(effectivePercentage(tc))));
          progressed = true;
        }
      } else {
        throw new SalaryStructureError(`Component ${c.code} has percentage calc type but no valid base.`);
      }
    }

    remaining = next;
  }

  if (remaining.length > 0) {
    throw new SalaryStructureError(
      `Could not resolve components (circular or missing reference): ${remaining.map((t) => t.component.code).join(", ")}`,
    );
  }

  // Balancing component absorbs CTC minus everything else counted in CTC.
  if (balancing.length === 1) {
    const tc = balancing[0];
    const sumInCtc = [...resolved.entries()].reduce((sum, [id, amt]) => {
      const def = byId.get(id)!.component;
      return def.includedInCtc ? sum.plus(amt) : sum;
    }, new Decimal(0));
    const amount = ctc.minus(sumInCtc);
    if (amount.lessThan(0)) {
      throw new SalaryStructureError(
        "The configured fixed and percentage components exceed the CTC; the balancing component would be negative.",
      );
    }
    resolved.set(tc.component.id, amount);
  }

  const components: ResolvedComponentAmount[] = templateComponents.map((tc) => ({
    componentId: tc.component.id,
    code: tc.component.code,
    name: tc.component.name,
    category: tc.component.category,
    annualAmount: resolved.get(tc.component.id) ?? new Decimal(0),
    includedInGross: tc.component.includedInGross,
    includedInCtc: tc.component.includedInCtc,
    includedInTakeHome: tc.component.includedInTakeHome,
    proratable: tc.component.proratable,
    isTaxable: tc.component.isTaxable,
  }));

  const sumWhere = (pred: (c: ResolvedComponentAmount) => boolean) =>
    components.filter(pred).reduce((s, c) => s.plus(c.annualAmount), new Decimal(0));

  const annualGross = sumWhere((c) => c.includedInGross);
  const annualEmployeeDeductions = sumWhere((c) => c.category === "deduction");
  const annualEmployerContributions = sumWhere((c) => c.category === "employer_contribution");
  const annualTakeHome = sumWhere((c) => c.includedInTakeHome && c.category !== "deduction").minus(
    annualEmployeeDeductions,
  );

  return {
    annualCtc: ctc,
    components,
    annualGross,
    annualEmployeeDeductions,
    annualEmployerContributions,
    annualTakeHome,
  };
}

export interface MonthProrationInput {
  resolution: StructureResolution;
  paidDays: Decimal | number;
  totalDaysInMonth: Decimal | number;
  oneTimeAdjustments?: Array<{ code: string; name: string; category: ComponentCategory; amount: number }>;
}

export interface PayrollLineItem {
  code: string;
  name: string;
  category: ComponentCategory;
  amount: Decimal;
}

export interface MonthlyPayrollResult {
  lineItems: PayrollLineItem[];
  grossEarnings: Decimal;
  totalDeductions: Decimal;
  employerContributions: Decimal;
  netPay: Decimal;
}

/**
 * Computes one employee's monthly payroll for a given run: the annual
 * structure is divided by 12, proratable components are scaled by
 * paidDays/totalDaysInMonth (for mid-month joining, exit, or unpaid leave),
 * and one-time adjustments (bonus, reimbursement, loan recovery, arrears)
 * are layered on top unprorated.
 */
export function computeMonthlyPayroll(input: MonthProrationInput): MonthlyPayrollResult {
  const paidDays = new Decimal(input.paidDays);
  const totalDays = new Decimal(input.totalDaysInMonth);
  if (totalDays.lessThanOrEqualTo(0)) throw new SalaryStructureError("totalDaysInMonth must be positive.");
  const factor = Decimal.min(paidDays.dividedBy(totalDays), 1);

  const lineItems: PayrollLineItem[] = input.resolution.components
    .filter((c) => c.category !== "benefit" && c.category !== "provision")
    .map((c) => {
      const monthly = c.annualAmount.dividedBy(12);
      const amount = c.proratable ? monthly.times(factor) : monthly;
      return { code: c.code, name: c.name, category: c.category, amount: round2(amount) };
    });

  for (const adj of input.oneTimeAdjustments ?? []) {
    lineItems.push({ code: adj.code, name: adj.name, category: adj.category, amount: round2(new Decimal(adj.amount)) });
  }

  const sumWhere = (pred: (l: PayrollLineItem) => boolean) =>
    lineItems.filter(pred).reduce((s, l) => s.plus(l.amount), new Decimal(0));

  const grossEarnings = sumWhere((l) => l.category === "earning" || l.category === "reimbursement");
  const totalDeductions = sumWhere((l) => l.category === "deduction");
  const employerContributions = sumWhere((l) => l.category === "employer_contribution");
  const netPay = grossEarnings.minus(totalDeductions);

  return { lineItems, grossEarnings, totalDeductions, employerContributions, netPay };
}

export function round2(value: Decimal): Decimal {
  return value.toDecimalPlaces(2, Decimal.ROUND_HALF_UP);
}

export function roundToRupee(value: Decimal): Decimal {
  return value.toDecimalPlaces(0, Decimal.ROUND_HALF_UP);
}
