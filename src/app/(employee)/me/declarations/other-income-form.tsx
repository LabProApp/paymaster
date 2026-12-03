"use client";

import { useTransition } from "react";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { submitOtherIncome } from "./actions";

export function OtherIncomeForm({ financialYear }: { financialYear: string }) {
  const [pending, startTransition] = useTransition();
  const action = submitOtherIncome.bind(null, financialYear);

  return (
    <form action={(formData) => startTransition(() => action(formData))} className="flex flex-wrap items-end gap-2">
      <div className="space-y-1">
        <label className="text-xs text-text-muted">Type</label>
        <select name="incomeType" className="h-9 rounded-md border border-border bg-white px-2 text-sm" defaultValue="other_sources">
          <option value="house_property">House property</option>
          <option value="other_sources">Other sources (interest, etc.)</option>
          <option value="capital_gains">Capital gains</option>
          <option value="business_professional">Business/professional</option>
          <option value="presumptive_business">Presumptive business</option>
        </select>
      </div>
      <div className="space-y-1">
        <label className="text-xs text-text-muted">Amount (₹)</label>
        <Input name="amount" type="number" step="0.01" required className="w-36" />
      </div>
      <label className="flex items-center gap-2 pb-2 text-sm">
        <input type="checkbox" name="isLoss" /> This is a loss
      </label>
      <div className="min-w-[160px] flex-1 space-y-1">
        <label className="text-xs text-text-muted">Note</label>
        <Input name="description" />
      </div>
      <Button type="submit" disabled={pending}>
        Add
      </Button>
      <p className="w-full text-xs text-text-muted">
        Losses are recorded but not automatically set off against other income heads — this application does not
        compute inter-head set-off or carry-forward; a loss here is flagged for manual review on your tax summary.
      </p>
    </form>
  );
}
