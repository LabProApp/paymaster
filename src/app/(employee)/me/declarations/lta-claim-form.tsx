"use client";

import { useTransition } from "react";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Button } from "@/components/ui/button";
import { submitLtaClaim } from "./actions";

interface ExistingClaim {
  amount_spent_annual: number;
  travel_details: string | null;
}

export function LtaClaimForm({ financialYear, existing }: { financialYear: string; existing?: ExistingClaim | null }) {
  const [pending, startTransition] = useTransition();
  const action = submitLtaClaim.bind(null, financialYear);

  return (
    <form
      action={(formData) => startTransition(() => action(formData))}
      className="grid grid-cols-1 gap-4 sm:grid-cols-3"
    >
      <div className="space-y-1.5">
        <Label htmlFor="amountSpentAnnual">Amount spent on travel (₹)</Label>
        <Input
          id="amountSpentAnnual"
          name="amountSpentAnnual"
          type="number"
          step="0.01"
          min="0"
          defaultValue={existing?.amount_spent_annual}
        />
      </div>
      <div className="col-span-2 space-y-1.5">
        <Label htmlFor="travelDetails">Travel details (optional)</Label>
        <Input
          id="travelDetails"
          name="travelDetails"
          placeholder="Destination, dates, who travelled"
          defaultValue={existing?.travel_details ?? ""}
        />
      </div>
      <div className="col-span-full">
        <Button type="submit" disabled={pending}>
          {pending ? "Saving…" : "Save LTA claim"}
        </Button>
      </div>
    </form>
  );
}
