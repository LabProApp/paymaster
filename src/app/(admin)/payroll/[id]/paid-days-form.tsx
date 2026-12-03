"use client";

import { useTransition } from "react";
import { updatePaidDays } from "../actions";

export function PaidDaysForm({ runId, employeeId, currentPaidDays }: { runId: string; employeeId: string; currentPaidDays: number }) {
  const [pending, startTransition] = useTransition();

  return (
    <form
      action={(formData) => startTransition(() => updatePaidDays(runId, employeeId, formData))}
      className="flex items-center gap-1"
    >
      <input
        type="number"
        name="paidDays"
        defaultValue={currentPaidDays}
        step="0.5"
        min="0"
        className="h-8 w-16 rounded-md border border-border px-2 text-sm"
      />
      <button type="submit" disabled={pending} className="text-xs text-primary hover:underline">
        Save
      </button>
    </form>
  );
}
