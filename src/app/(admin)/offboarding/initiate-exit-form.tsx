"use client";

import { useState } from "react";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Button } from "@/components/ui/button";
import { initiateExit } from "./actions";

interface EmployeeOption {
  id: string;
  first_name: string;
  last_name: string | null;
  employee_code: string;
}

export function InitiateExitForm({ employees }: { employees: EmployeeOption[] }) {
  const [employeeId, setEmployeeId] = useState("");
  if (employees.length === 0) {
    return <p className="text-sm text-text-muted">No active employees without an open exit.</p>;
  }

  const action = initiateExit.bind(null, employeeId);

  return (
    <form action={action} className="grid grid-cols-1 gap-4 sm:grid-cols-2">
      <div className="space-y-1.5">
        <Label htmlFor="employeeId">Employee</Label>
        <select
          id="employeeId"
          value={employeeId}
          onChange={(e) => setEmployeeId(e.target.value)}
          required
          className="h-9 w-full rounded-md border border-border bg-white px-3 text-sm"
        >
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
        <Label htmlFor="resignationDate">Resignation date</Label>
        <Input id="resignationDate" name="resignationDate" type="date" required />
      </div>
      <div className="space-y-1.5">
        <Label htmlFor="lastWorkingDay">Last working day</Label>
        <Input id="lastWorkingDay" name="lastWorkingDay" type="date" required />
      </div>
      <div className="space-y-1.5">
        <Label htmlFor="noticePeriodDays">Notice period (days)</Label>
        <Input id="noticePeriodDays" name="noticePeriodDays" type="number" min="0" />
      </div>
      <div className="col-span-full space-y-1.5">
        <Label htmlFor="reason">Reason (optional)</Label>
        <Input id="reason" name="reason" placeholder="Resignation, termination, end of contract…" />
      </div>
      <div className="col-span-full">
        <Button type="submit" disabled={!employeeId}>
          Initiate exit
        </Button>
      </div>
    </form>
  );
}
