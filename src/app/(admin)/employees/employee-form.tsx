"use client";

import { useActionState } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { cn } from "@/lib/utils";
import { createEmployee, type EmployeeActionState } from "./actions";

interface Option {
  id: string;
  name: string;
}

interface EmployeeFormProps {
  departments: Option[];
  designations: Option[];
  locations: Option[];
  costCenters: Option[];
}

const initialState: EmployeeActionState = {};

function Field({
  label,
  name,
  error,
  children,
}: {
  label: string;
  name: string;
  error?: string;
  children: React.ReactNode;
}) {
  return (
    <div className="space-y-1.5">
      <Label htmlFor={name}>{label}</Label>
      {children}
      {error && <p className="text-xs text-danger">{error}</p>}
    </div>
  );
}

const selectClass =
  "h-9 w-full rounded-md border border-border bg-white px-3 text-sm shadow-sm focus:outline-none focus:ring-2 focus:ring-primary/40";

export function EmployeeForm({ departments, designations, locations, costCenters }: EmployeeFormProps) {
  const [state, formAction, pending] = useActionState(createEmployee, initialState);
  const errors = state.fieldErrors ?? {};

  return (
    <form action={formAction} className="space-y-6">
      {state.error && (
        <p role="alert" className="rounded-md bg-danger-bg px-3 py-2 text-sm text-danger">
          {state.error}
        </p>
      )}

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
        <Field label="Employee ID" name="employeeCode" error={errors.employeeCode}>
          <Input id="employeeCode" name="employeeCode" required />
        </Field>
        <Field label="Date of joining" name="dateOfJoining" error={errors.dateOfJoining}>
          <Input id="dateOfJoining" name="dateOfJoining" type="date" required />
        </Field>
        <Field label="First name" name="firstName" error={errors.firstName}>
          <Input id="firstName" name="firstName" required />
        </Field>
        <Field label="Last name" name="lastName" error={errors.lastName}>
          <Input id="lastName" name="lastName" />
        </Field>
        <Field label="Official email" name="officialEmail" error={errors.officialEmail}>
          <Input id="officialEmail" name="officialEmail" type="email" />
        </Field>
        <Field label="Personal email" name="personalEmail" error={errors.personalEmail}>
          <Input id="personalEmail" name="personalEmail" type="email" />
        </Field>
        <Field label="Mobile" name="mobile" error={errors.mobile}>
          <Input id="mobile" name="mobile" placeholder="10-digit mobile number" />
        </Field>
        <Field label="Date of birth" name="dateOfBirth" error={errors.dateOfBirth}>
          <Input id="dateOfBirth" name="dateOfBirth" type="date" />
        </Field>

        <Field label="Employment type" name="employmentType" error={errors.employmentType}>
          <select id="employmentType" name="employmentType" className={cn(selectClass)} defaultValue="full_time">
            <option value="full_time">Full-time</option>
            <option value="part_time">Part-time</option>
            <option value="contract">Contract</option>
            <option value="intern">Intern</option>
            <option value="consultant">Consultant</option>
          </select>
        </Field>
        <Field label="Gender" name="gender" error={errors.gender}>
          <select id="gender" name="gender" className={cn(selectClass)} defaultValue="">
            <option value="">Prefer not to specify</option>
            <option value="male">Male</option>
            <option value="female">Female</option>
            <option value="other">Other</option>
            <option value="prefer_not_to_say">Prefer not to say</option>
          </select>
        </Field>

        <Field label="Department" name="departmentId" error={errors.departmentId}>
          <select id="departmentId" name="departmentId" className={cn(selectClass)} defaultValue="">
            <option value="">—</option>
            {departments.map((d) => (
              <option key={d.id} value={d.id}>
                {d.name}
              </option>
            ))}
          </select>
        </Field>
        <Field label="Designation" name="designationId" error={errors.designationId}>
          <select id="designationId" name="designationId" className={cn(selectClass)} defaultValue="">
            <option value="">—</option>
            {designations.map((d) => (
              <option key={d.id} value={d.id}>
                {d.name}
              </option>
            ))}
          </select>
        </Field>
        <Field label="Location" name="locationId" error={errors.locationId}>
          <select id="locationId" name="locationId" className={cn(selectClass)} defaultValue="">
            <option value="">—</option>
            {locations.map((l) => (
              <option key={l.id} value={l.id}>
                {l.name}
              </option>
            ))}
          </select>
        </Field>
        <Field label="Cost center" name="costCenterId" error={errors.costCenterId}>
          <select id="costCenterId" name="costCenterId" className={cn(selectClass)} defaultValue="">
            <option value="">—</option>
            {costCenters.map((c) => (
              <option key={c.id} value={c.id}>
                {c.name}
              </option>
            ))}
          </select>
        </Field>

        <Field label="PAN" name="panNumber" error={errors.panNumber}>
          <Input id="panNumber" name="panNumber" placeholder="AAAAA9999A" className="uppercase" />
        </Field>
        <Field label="Bank name" name="bankName" error={errors.bankName}>
          <Input id="bankName" name="bankName" />
        </Field>
        <Field label="Bank account number" name="bankAccountNumber" error={errors.bankAccountNumber}>
          <Input id="bankAccountNumber" name="bankAccountNumber" />
        </Field>
        <Field label="Bank IFSC" name="bankIfsc" error={errors.bankIfsc}>
          <Input id="bankIfsc" name="bankIfsc" className="uppercase" />
        </Field>
      </div>

      <Button type="submit" disabled={pending}>
        {pending ? "Saving…" : "Save employee"}
      </Button>
    </form>
  );
}
