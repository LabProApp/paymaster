"use client";

import { useActionState } from "react";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Button } from "@/components/ui/button";
import { inviteUser, type InviteUserState } from "./actions";

const initialState: InviteUserState = {};

export function InviteUserForm() {
  const [state, formAction, pending] = useActionState(inviteUser, initialState);

  return (
    <form action={formAction} className="grid grid-cols-1 gap-4 sm:grid-cols-3">
      <div className="space-y-1.5">
        <Label htmlFor="fullName">Full name</Label>
        <Input id="fullName" name="fullName" required />
      </div>
      <div className="space-y-1.5">
        <Label htmlFor="email">Email</Label>
        <Input id="email" name="email" type="email" required />
      </div>
      <div className="space-y-1.5">
        <Label htmlFor="roleCode">Role</Label>
        <select
          id="roleCode"
          name="roleCode"
          required
          defaultValue=""
          className="h-9 w-full rounded-md border border-border bg-white px-3 text-sm shadow-sm focus:outline-none focus:ring-2 focus:ring-primary/40"
        >
          <option value="" disabled>
            Select role
          </option>
          <option value="company_admin">Company Admin</option>
          <option value="payroll_admin">Payroll Administrator</option>
          <option value="hr_user">HR User</option>
          <option value="approver">Reviewer / Approver</option>
          <option value="employee">Employee</option>
        </select>
      </div>

      {state.error && (
        <p role="alert" className="col-span-full rounded-md bg-danger-bg px-3 py-2 text-sm text-danger">
          {state.error}
        </p>
      )}
      {state.success && <p className="col-span-full text-sm text-success">Invitation sent.</p>}

      <div className="col-span-full">
        <Button type="submit" disabled={pending}>
          {pending ? "Sending…" : "Send invitation"}
        </Button>
      </div>
    </form>
  );
}
