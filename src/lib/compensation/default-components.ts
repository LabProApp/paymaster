/**
 * A starter set of common Indian salary components, inserted on request via
 * "Load default component set" rather than automatically, so a company
 * that wants a different structure from day one doesn't have to delete
 * rows first. Percentages/limits are reasonable starting points only —
 * the README and setup checklist flag that these must be reviewed by a
 * qualified payroll professional before real use (e.g. the 19,200/yr
 * conveyance ceiling and standard-deduction-era allowances referenced here
 * reflect pre-2018 rules in some cases and must be checked against the
 * financial year actually in use).
 */
export interface DefaultComponentSeed {
  code: string;
  name: string;
  category: "earning" | "deduction" | "reimbursement" | "employer_contribution";
  calcType: "fixed_amount" | "percentage" | "formula_balance";
  percentageBase?: "ctc" | "basic";
  percentageValue?: number;
  maxAmount?: number;
  includedInGross: boolean;
  includedInCtc: boolean;
  includedInTakeHome: boolean;
  proratable: boolean;
  isTaxable: boolean;
  displayOrder: number;
}

export const DEFAULT_COMPONENTS: DefaultComponentSeed[] = [
  {
    code: "BASIC",
    name: "Basic Salary",
    category: "earning",
    calcType: "percentage",
    percentageBase: "ctc",
    percentageValue: 40,
    includedInGross: true,
    includedInCtc: true,
    includedInTakeHome: true,
    proratable: true,
    isTaxable: true,
    displayOrder: 1,
  },
  {
    code: "HRA",
    name: "House Rent Allowance",
    category: "earning",
    calcType: "percentage",
    percentageBase: "basic",
    percentageValue: 50,
    includedInGross: true,
    includedInCtc: true,
    includedInTakeHome: true,
    proratable: true,
    isTaxable: true,
    displayOrder: 2,
  },
  {
    code: "SPECIAL_ALLOWANCE",
    name: "Special Allowance",
    category: "earning",
    calcType: "formula_balance",
    includedInGross: true,
    includedInCtc: true,
    includedInTakeHome: true,
    proratable: true,
    isTaxable: true,
    displayOrder: 3,
  },
  {
    code: "MEAL_VOUCHER",
    name: "Meal Vouchers",
    category: "reimbursement",
    calcType: "fixed_amount",
    includedInGross: true,
    includedInCtc: true,
    includedInTakeHome: true,
    proratable: true,
    isTaxable: false,
    displayOrder: 4,
  },
  {
    code: "EMP_PF",
    name: "Employee PF Contribution",
    category: "deduction",
    calcType: "percentage",
    percentageBase: "basic",
    percentageValue: 12,
    includedInGross: false,
    includedInCtc: false,
    includedInTakeHome: true,
    proratable: true,
    isTaxable: false,
    displayOrder: 10,
  },
  {
    code: "ER_PF",
    name: "Employer PF Contribution",
    category: "employer_contribution",
    calcType: "percentage",
    percentageBase: "basic",
    percentageValue: 12,
    includedInGross: false,
    includedInCtc: true,
    includedInTakeHome: false,
    proratable: true,
    isTaxable: false,
    displayOrder: 20,
  },
];
