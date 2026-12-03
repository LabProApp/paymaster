"use client";

import { useTransition } from "react";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { reviewDeclaration } from "./actions";

export function ReviewForm({ declarationId, declaredAmount }: { declarationId: string; declaredAmount: number }) {
  const [pending, startTransition] = useTransition();

  function act(decision: "approved" | "rejected" | "needs_correction") {
    return (formData: FormData) => startTransition(() => reviewDeclaration(declarationId, decision, formData));
  }

  return (
    <form className="mt-2 flex flex-wrap items-end gap-2">
      <div className="space-y-1">
        <label className="text-xs text-text-muted">Approved amount (₹)</label>
        <Input name="approvedAmount" type="number" step="0.01" defaultValue={declaredAmount} className="w-32" />
      </div>
      <div className="min-w-[160px] flex-1 space-y-1">
        <label className="text-xs text-text-muted">Comments</label>
        <Input name="comments" />
      </div>
      <Button type="submit" size="sm" disabled={pending} formAction={act("approved")}>
        Approve
      </Button>
      <Button type="submit" size="sm" variant="outline" disabled={pending} formAction={act("needs_correction")}>
        Needs correction
      </Button>
      <Button type="submit" size="sm" variant="ghost" disabled={pending} formAction={act("rejected")}>
        Reject
      </Button>
    </form>
  );
}
