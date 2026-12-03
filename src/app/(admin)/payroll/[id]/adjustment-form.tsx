"use client";

import { useTransition } from "react";
import { Button } from "@/components/ui/button";
import { addAdjustment } from "../actions";

interface EmployeeOption {
  id: string;
  first_name: string;
  last_name: string | null;
  employee_code: string;
}

export function AdjustmentForm({ runId, employees }: { runId: string; employees: EmployeeOption[] }) {
  const [pending, startTransition] = useTransition();

  return (
    <form
      action={(formData) => startTransition(() => addAdjustment(runId, formData))}
      className="flex flex-wrap items-end gap-2"
    >
      <div className="space-y-1">
        <label className="text-xs text-text-muted">Employee</label>
        <select name="employeeId" required className="h-9 rounded-md border border-border bg-white px-2 text-sm">
          {employees.map((e) => (
            <option key={e.id} value={e.id}>
              {e.first_name} {e.last_name ?? ""} ({e.employee_code})
            </option>
          ))}
        </select>
      </div>
      <div className="space-y-1">
        <label className="text-xs text-text-muted">Label</label>
        <input name="label" required placeholder="Diwali bonus" className="h-9 rounded-md border border-border px-2 text-sm" />
      </div>
      <div className="space-y-1">
        <label className="text-xs text-text-muted">Type</label>
        <select name="category" className="h-9 rounded-md border border-border bg-white px-2 text-sm" defaultValue="earning">
          <option value="earning">Earning (bonus, arrears)</option>
          <option value="reimbursement">Reimbursement</option>
          <option value="deduction">Deduction (loan recovery, etc.)</option>
        </select>
      </div>
      <div className="space-y-1">
        <label className="text-xs text-text-muted">Amount (₹)</label>
        <input name="amount" type="number" step="0.01" min="0" required className="h-9 w-32 rounded-md border border-border px-2 text-sm" />
      </div>
      <Button type="submit" size="sm" disabled={pending}>
        Add
      </Button>
    </form>
  );
}
