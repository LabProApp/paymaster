"use client";

import { useActionState } from "react";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Button } from "@/components/ui/button";
import { createPayrollRun, type RunActionState } from "./actions";

const initialState: RunActionState = {};

export function NewRunForm({ defaultMonth }: { defaultMonth: string }) {
  const [state, formAction, pending] = useActionState(createPayrollRun, initialState);

  return (
    <form action={formAction} className="flex items-end gap-3">
      <div className="space-y-1.5">
        <Label htmlFor="periodMonth">Month</Label>
        <Input id="periodMonth" name="periodMonth" type="month" defaultValue={defaultMonth} required />
      </div>
      <Button type="submit" disabled={pending}>
        {pending ? "Creating…" : "Create run"}
      </Button>
      {state.error && <p className="text-sm text-danger">{state.error}</p>}
    </form>
  );
}
