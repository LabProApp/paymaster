/**
 * Indicative ITR form guidance only — not a determination of the legally
 * correct form, which depends on the taxpayer's complete facts (residency,
 * exact nature and amount of each income head, asset holdings, etc.) and on
 * rules this application does not fully model. Always surfaced to the user
 * as "indicative" and recommends professional review for anything beyond
 * the simplest case.
 */
export interface ItrQuestionnaireInput {
  hasBusinessOrProfessionalIncome: boolean;
  usesPresumptiveTaxation: boolean;
  hasCapitalGains: boolean;
  hasMultipleHouseProperties: boolean;
  hasForeignAssetsOrIncome: boolean;
  isResident: boolean;
  totalIncomeExceeds50Lakh: boolean;
}

export interface ItrGuidanceResult {
  indicativeForm: "ITR-1" | "ITR-2" | "ITR-3" | "ITR-4" | "Unsupported — needs professional review";
  reasons: string[];
  requiresProfessionalReview: boolean;
}

export function suggestItrForm(input: ItrQuestionnaireInput): ItrGuidanceResult {
  const reasons: string[] = [];

  if (!input.isResident) {
    return {
      indicativeForm: "Unsupported — needs professional review",
      reasons: ["Non-resident / RNOR status involves rules this application does not model."],
      requiresProfessionalReview: true,
    };
  }

  if (input.hasForeignAssetsOrIncome) {
    return {
      indicativeForm: "Unsupported — needs professional review",
      reasons: ["Foreign assets or foreign income require schedules (FA/FSI) this application does not support."],
      requiresProfessionalReview: true,
    };
  }

  if (input.hasBusinessOrProfessionalIncome && !input.usesPresumptiveTaxation) {
    reasons.push("Regular books-of-account business/professional income typically requires ITR-3.");
    return { indicativeForm: "ITR-3", reasons, requiresProfessionalReview: true };
  }

  if (input.usesPresumptiveTaxation) {
    reasons.push("Presumptive business/professional income (44AD/44ADA) typically fits ITR-4, subject to eligibility limits.");
    return { indicativeForm: "ITR-4", reasons, requiresProfessionalReview: true };
  }

  if (input.hasCapitalGains || input.hasMultipleHouseProperties || input.totalIncomeExceeds50Lakh) {
    reasons.push(
      input.hasCapitalGains ? "Capital gains income requires ITR-2 or above." : "",
      input.hasMultipleHouseProperties ? "More than one house property requires ITR-2 or above." : "",
      input.totalIncomeExceeds50Lakh ? "Total income above ₹50 lakh requires ITR-2 or above (and asset/liability schedule)." : "",
    );
    return { indicativeForm: "ITR-2", reasons: reasons.filter(Boolean), requiresProfessionalReview: false };
  }

  reasons.push("Salary income, at most one house property, other sources, total income ≤ ₹50 lakh: typically ITR-1.");
  return { indicativeForm: "ITR-1", reasons, requiresProfessionalReview: false };
}
