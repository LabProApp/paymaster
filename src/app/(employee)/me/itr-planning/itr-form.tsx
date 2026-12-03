"use client";

import { useState } from "react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { suggestItrForm, type ItrQuestionnaireInput, type ItrGuidanceResult } from "@/lib/tax/itr-eligibility";

const QUESTIONS: Array<{ key: keyof ItrQuestionnaireInput; label: string; invert?: boolean }> = [
  { key: "isResident", label: "Were you a resident of India for tax purposes this financial year?" },
  { key: "hasBusinessOrProfessionalIncome", label: "Do you have business or professional income?" },
  { key: "usesPresumptiveTaxation", label: "If yes, is it taxed under presumptive scheme 44AD/44ADA?" },
  { key: "hasCapitalGains", label: "Did you have any capital gains (shares, mutual funds, property, etc.)?" },
  { key: "hasMultipleHouseProperties", label: "Do you own more than one house property?" },
  { key: "hasForeignAssetsOrIncome", label: "Do you hold any foreign assets or have foreign income?" },
  { key: "totalIncomeExceeds50Lakh", label: "Is your total income for the year above ₹50 lakh?" },
];

const DEFAULTS: ItrQuestionnaireInput = {
  isResident: true,
  hasBusinessOrProfessionalIncome: false,
  usesPresumptiveTaxation: false,
  hasCapitalGains: false,
  hasMultipleHouseProperties: false,
  hasForeignAssetsOrIncome: false,
  totalIncomeExceeds50Lakh: false,
};

export function ItrPlanningForm() {
  const [answers, setAnswers] = useState<ItrQuestionnaireInput>(DEFAULTS);
  const [result, setResult] = useState<ItrGuidanceResult | null>(null);

  return (
    <Card>
      <CardHeader>
        <CardTitle>Indicative ITR form questionnaire</CardTitle>
      </CardHeader>
      <CardContent className="space-y-4">
        {QUESTIONS.map((q) => (
          <div key={q.key} className="flex items-center justify-between gap-4 border-b border-border pb-2">
            <label htmlFor={q.key} className="text-sm">
              {q.label}
            </label>
            <input
              id={q.key}
              type="checkbox"
              className="h-4 w-4"
              checked={answers[q.key]}
              onChange={(e) => setAnswers((prev) => ({ ...prev, [q.key]: e.target.checked }))}
            />
          </div>
        ))}

        <Button type="button" onClick={() => setResult(suggestItrForm(answers))}>
          Get indicative guidance
        </Button>

        {result && (
          <div className="rounded-md border border-border bg-surface-muted p-4 text-sm">
            <p className="font-semibold">Indicative form: {result.indicativeForm}</p>
            <ul className="mt-2 list-disc pl-5 text-text-muted">
              {result.reasons.map((r) => (
                <li key={r}>{r}</li>
              ))}
            </ul>
            {result.requiresProfessionalReview && (
              <p className="mt-2 text-warning">
                This situation has nuances this application does not fully model. Please confirm the correct form
                and schedules with a qualified tax professional before filing.
              </p>
            )}
          </div>
        )}
      </CardContent>
    </Card>
  );
}
