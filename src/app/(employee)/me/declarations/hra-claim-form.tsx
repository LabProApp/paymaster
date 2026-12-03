"use client";

import { useTransition } from "react";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Button } from "@/components/ui/button";
import { submitHraClaim } from "./actions";

interface ExistingClaim {
  rent_paid_annual: number;
  city_type: string;
  landlord_pan: string | null;
}

export function HraClaimForm({ financialYear, existing }: { financialYear: string; existing?: ExistingClaim | null }) {
  const [pending, startTransition] = useTransition();
  const action = submitHraClaim.bind(null, financialYear);

  return (
    <form
      action={(formData) => startTransition(() => action(formData))}
      className="grid grid-cols-1 gap-4 sm:grid-cols-3"
    >
      <div className="space-y-1.5">
        <Label htmlFor="rentPaidAnnual">Annual rent paid (₹)</Label>
        <Input
          id="rentPaidAnnual"
          name="rentPaidAnnual"
          type="number"
          step="0.01"
          min="0"
          defaultValue={existing?.rent_paid_annual}
        />
      </div>
      <div className="space-y-1.5">
        <Label htmlFor="cityType">City</Label>
        <select
          id="cityType"
          name="cityType"
          defaultValue={existing?.city_type ?? "non_metro"}
          className="h-9 w-full rounded-md border border-border bg-white px-3 text-sm"
        >
          <option value="metro">Metro (Delhi, Mumbai, Kolkata, Chennai)</option>
          <option value="non_metro">Non-metro</option>
        </select>
      </div>
      <div className="space-y-1.5">
        <Label htmlFor="landlordPan">Landlord PAN (if rent &gt; ₹1,00,000/yr)</Label>
        <Input id="landlordPan" name="landlordPan" defaultValue={existing?.landlord_pan ?? ""} className="uppercase" />
      </div>
      <div className="col-span-full">
        <Button type="submit" disabled={pending}>
          {pending ? "Saving…" : "Save HRA claim"}
        </Button>
      </div>
    </form>
  );
}
