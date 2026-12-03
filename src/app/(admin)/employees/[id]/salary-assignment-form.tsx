"use client";

import { useActionState } from "react";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Button } from "@/components/ui/button";
import { assignSalaryStructure, type AssignSalaryState } from "./compensation-actions";

const initialState: AssignSalaryState = {};

export function SalaryAssignmentForm({
  employeeId,
  templates,
}: {
  employeeId: string;
  templates: Array<{ id: string; name: string }>;
}) {
  const action = assignSalaryStructure.bind(null, employeeId);
  const [state, formAction, pending] = useActionState(action, initialState);

  if (templates.length === 0) {
    return (
      <p className="text-sm text-text-muted">
        No salary structures exist yet. Create one under Compensation → Salary Structures first.
      </p>
    );
  }

  return (
    <form action={formAction} className="grid grid-cols-1 gap-4 sm:grid-cols-2">
      <div className="space-y-1.5">
        <Label htmlFor="templateId">Salary structure</Label>
        <select
          id="templateId"
          name="templateId"
          required
          className="h-9 w-full rounded-md border border-border bg-white px-3 text-sm shadow-sm"
        >
          {templates.map((t) => (
            <option key={t.id} value={t.id}>
              {t.name}
            </option>
          ))}
        </select>
      </div>
      <div className="space-y-1.5">
        <Label htmlFor="annualCtc">Annual CTC (₹)</Label>
        <Input id="annualCtc" name="annualCtc" type="number" step="0.01" min="0" required />
      </div>
      <div className="space-y-1.5">
        <Label htmlFor="effectiveFrom">Effective from</Label>
        <Input id="effectiveFrom" name="effectiveFrom" type="date" required />
      </div>
      <div className="space-y-1.5">
        <Label htmlFor="revisionReason">Reason (optional)</Label>
        <Input id="revisionReason" name="revisionReason" placeholder="Annual increment, promotion, …" />
      </div>

      {state.error && (
        <p role="alert" className="col-span-full rounded-md bg-danger-bg px-3 py-2 text-sm text-danger">
          {state.error}
        </p>
      )}

      <div className="col-span-full">
        <Button type="submit" disabled={pending}>
          {pending ? "Saving…" : "Assign salary structure"}
        </Button>
      </div>
    </form>
  );
}
