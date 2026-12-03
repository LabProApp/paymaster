"use client";

import { useActionState, useState } from "react";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Button } from "@/components/ui/button";
import { createComponent, type ComponentFormState } from "./actions";

const initialState: ComponentFormState = {};

const selectClass =
  "h-9 w-full rounded-md border border-border bg-white px-3 text-sm shadow-sm focus:outline-none focus:ring-2 focus:ring-primary/40";

export function NewComponentForm() {
  const [state, formAction, pending] = useActionState(createComponent, initialState);
  const [calcType, setCalcType] = useState("fixed_amount");

  return (
    <form action={formAction} className="grid grid-cols-1 gap-4 sm:grid-cols-2">
      <div className="space-y-1.5">
        <Label htmlFor="code">Code</Label>
        <Input id="code" name="code" placeholder="LTA" required className="uppercase" />
      </div>
      <div className="space-y-1.5">
        <Label htmlFor="name">Name</Label>
        <Input id="name" name="name" placeholder="Leave Travel Allowance" required />
      </div>

      <div className="space-y-1.5">
        <Label htmlFor="category">Category</Label>
        <select id="category" name="category" className={selectClass} defaultValue="earning">
          <option value="earning">Earning</option>
          <option value="deduction">Deduction</option>
          <option value="reimbursement">Reimbursement</option>
          <option value="benefit">Benefit</option>
          <option value="employer_contribution">Employer contribution</option>
          <option value="provision">Provision</option>
        </select>
      </div>
      <div className="space-y-1.5">
        <Label htmlFor="calcType">Calculation type</Label>
        <select
          id="calcType"
          name="calcType"
          className={selectClass}
          value={calcType}
          onChange={(e) => setCalcType(e.target.value)}
        >
          <option value="fixed_amount">Fixed amount (set per structure/employee)</option>
          <option value="percentage">Percentage of CTC or Basic</option>
          <option value="formula_balance">Balances the CTC (at most one per structure)</option>
        </select>
      </div>

      {calcType === "percentage" && (
        <>
          <div className="space-y-1.5">
            <Label htmlFor="percentageBase">Percentage of</Label>
            <select id="percentageBase" name="percentageBase" className={selectClass} defaultValue="ctc">
              <option value="ctc">Total CTC</option>
              <option value="basic">Basic salary</option>
            </select>
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="percentageValue">Percentage</Label>
            <Input id="percentageValue" name="percentageValue" type="number" step="0.01" min="0" max="100" required />
          </div>
        </>
      )}

      <div className="space-y-1.5">
        <Label htmlFor="maxAmount">Annual maximum (optional)</Label>
        <Input id="maxAmount" name="maxAmount" type="number" step="0.01" min="0" />
      </div>

      <div className="col-span-full grid grid-cols-2 gap-2 sm:grid-cols-5">
        <label className="flex items-center gap-2 text-sm">
          <input type="checkbox" name="includedInGross" defaultChecked /> In gross
        </label>
        <label className="flex items-center gap-2 text-sm">
          <input type="checkbox" name="includedInCtc" defaultChecked /> In CTC
        </label>
        <label className="flex items-center gap-2 text-sm">
          <input type="checkbox" name="includedInTakeHome" defaultChecked /> In take-home
        </label>
        <label className="flex items-center gap-2 text-sm">
          <input type="checkbox" name="proratable" defaultChecked /> Proratable
        </label>
        <label className="flex items-center gap-2 text-sm">
          <input type="checkbox" name="isTaxable" defaultChecked /> Taxable
        </label>
      </div>

      {state.error && (
        <p role="alert" className="col-span-full rounded-md bg-danger-bg px-3 py-2 text-sm text-danger">
          {state.error}
        </p>
      )}

      <div className="col-span-full">
        <Button type="submit" disabled={pending}>
          {pending ? "Saving…" : "Add component"}
        </Button>
      </div>
    </form>
  );
}
