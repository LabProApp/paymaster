"use client";

import { useActionState } from "react";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Button } from "@/components/ui/button";
import { createPlacement, type PlacementFormState } from "./actions";

interface EmployeeOption {
  id: string;
  first_name: string;
  last_name: string | null;
  employee_code: string;
}

const initialState: PlacementFormState = {};

export function PlacementForm({ employees }: { employees: EmployeeOption[] }) {
  const [state, formAction, pending] = useActionState(createPlacement, initialState);

  return (
    <form action={formAction} className="grid grid-cols-1 gap-4 sm:grid-cols-2">
      <div className="space-y-1.5">
        <Label htmlFor="employeeId">Employee / contractor</Label>
        <select id="employeeId" name="employeeId" required defaultValue="" className="h-9 w-full rounded-md border border-border bg-white px-3 text-sm">
          <option value="" disabled>
            Select employee
          </option>
          {employees.map((e) => (
            <option key={e.id} value={e.id}>
              {e.first_name} {e.last_name ?? ""} ({e.employee_code})
            </option>
          ))}
        </select>
      </div>
      <div className="space-y-1.5">
        <Label htmlFor="clientName">Client name</Label>
        <Input id="clientName" name="clientName" required />
      </div>
      <div className="space-y-1.5">
        <Label htmlFor="clientContactName">Client contact name</Label>
        <Input id="clientContactName" name="clientContactName" />
      </div>
      <div className="space-y-1.5">
        <Label htmlFor="clientContactEmail">Client contact email</Label>
        <Input id="clientContactEmail" name="clientContactEmail" type="email" />
      </div>
      <div className="space-y-1.5">
        <Label htmlFor="roleAtClient">Role at client</Label>
        <Input id="roleAtClient" name="roleAtClient" />
      </div>
      <div className="space-y-1.5">
        <Label htmlFor="placementStartDate">Start date</Label>
        <Input id="placementStartDate" name="placementStartDate" type="date" required />
      </div>
      <div className="space-y-1.5">
        <Label htmlFor="billingRate">Billing rate (₹)</Label>
        <Input id="billingRate" name="billingRate" type="number" step="0.01" min="0" />
      </div>
      <div className="space-y-1.5">
        <Label htmlFor="billingFrequency">Billing frequency</Label>
        <select id="billingFrequency" name="billingFrequency" className="h-9 w-full rounded-md border border-border bg-white px-3 text-sm">
          <option value="">—</option>
          <option value="hourly">Hourly</option>
          <option value="daily">Daily</option>
          <option value="monthly">Monthly</option>
          <option value="fixed">Fixed</option>
        </select>
      </div>
      <div className="col-span-full">
        <Button type="submit" disabled={pending}>
          {pending ? "Saving…" : "Add placement"}
        </Button>
        {state.error && <p className="mt-2 text-sm text-danger">{state.error}</p>}
      </div>
    </form>
  );
}
