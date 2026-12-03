"use client";

import { useTransition } from "react";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Button } from "@/components/ui/button";
import { submitPriorEmployerIncome } from "./actions";

interface Existing {
  employer_name: string | null;
  gross_salary: number;
  tds_deducted: number;
}

export function PriorEmployerForm({ financialYear, existing }: { financialYear: string; existing?: Existing }) {
  const [pending, startTransition] = useTransition();
  const action = submitPriorEmployerIncome.bind(null, financialYear);

  return (
    <form
      action={(formData) => startTransition(() => action(formData))}
      className="grid grid-cols-1 gap-4 sm:grid-cols-3"
    >
      <div className="space-y-1.5">
        <Label htmlFor="employerName">Employer name</Label>
        <Input id="employerName" name="employerName" defaultValue={existing?.employer_name ?? ""} />
      </div>
      <div className="space-y-1.5">
        <Label htmlFor="grossSalary">Gross salary paid (₹)</Label>
        <Input id="grossSalary" name="grossSalary" type="number" step="0.01" defaultValue={existing?.gross_salary} />
      </div>
      <div className="space-y-1.5">
        <Label htmlFor="tdsDeducted">TDS deducted (₹)</Label>
        <Input id="tdsDeducted" name="tdsDeducted" type="number" step="0.01" defaultValue={existing?.tds_deducted} />
      </div>
      <div className="col-span-full">
        <Button type="submit" disabled={pending}>
          {pending ? "Saving…" : "Save"}
        </Button>
      </div>
    </form>
  );
}
