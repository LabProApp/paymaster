import { describe, expect, it } from "vitest";
import { suggestItrForm, type ItrQuestionnaireInput } from "./itr-eligibility";

const BASE: ItrQuestionnaireInput = {
  hasBusinessOrProfessionalIncome: false,
  usesPresumptiveTaxation: false,
  hasCapitalGains: false,
  hasMultipleHouseProperties: false,
  hasForeignAssetsOrIncome: false,
  isResident: true,
  totalIncomeExceeds50Lakh: false,
};

describe("suggestItrForm", () => {
  it("suggests ITR-1 for a simple salaried case", () => {
    expect(suggestItrForm(BASE).indicativeForm).toBe("ITR-1");
  });

  it("suggests ITR-2 for capital gains", () => {
    const result = suggestItrForm({ ...BASE, hasCapitalGains: true });
    expect(result.indicativeForm).toBe("ITR-2");
    expect(result.requiresProfessionalReview).toBe(false);
  });

  it("suggests ITR-3 for regular business income", () => {
    const result = suggestItrForm({ ...BASE, hasBusinessOrProfessionalIncome: true });
    expect(result.indicativeForm).toBe("ITR-3");
    expect(result.requiresProfessionalReview).toBe(true);
  });

  it("suggests ITR-4 for presumptive business income", () => {
    const result = suggestItrForm({ ...BASE, hasBusinessOrProfessionalIncome: true, usesPresumptiveTaxation: true });
    expect(result.indicativeForm).toBe("ITR-4");
  });

  it("flags non-residents as unsupported", () => {
    const result = suggestItrForm({ ...BASE, isResident: false });
    expect(result.indicativeForm).toBe("Unsupported — needs professional review");
    expect(result.requiresProfessionalReview).toBe(true);
  });

  it("flags foreign assets as unsupported even with otherwise simple income", () => {
    const result = suggestItrForm({ ...BASE, hasForeignAssetsOrIncome: true });
    expect(result.indicativeForm).toBe("Unsupported — needs professional review");
  });
});
