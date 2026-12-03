"use client";

import { useActionState } from "react";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Button } from "@/components/ui/button";
import { submitDeclaration, type DeclarationFormState } from "./actions";

const initialState: DeclarationFormState = {};

export function DeclarationForm({ financialYear, sections }: { financialYear: string; sections: string[] }) {
  const action = submitDeclaration.bind(null, financialYear);
  const [state, formAction, pending] = useActionState(action, initialState);

  return (
    <form action={formAction} className="flex flex-wrap items-end gap-2">
      <div className="space-y-1">
        <Label htmlFor="sectionCode">Section</Label>
        <select id="sectionCode" name="sectionCode" required className="h-9 rounded-md border border-border bg-white px-2 text-sm">
          {sections.map((s) => (
            <option key={s} value={s}>
              {s}
            </option>
          ))}
        </select>
      </div>
      <div className="space-y-1">
        <Label htmlFor="declaredAmount">Amount (₹)</Label>
        <Input id="declaredAmount" name="declaredAmount" type="number" step="0.01" min="0" required className="w-36" />
      </div>
      <div className="space-y-1 flex-1 min-w-[160px]">
        <Label htmlFor="description">Note (optional)</Label>
        <Input id="description" name="description" placeholder="LIC premium, PPF, …" />
      </div>
      <Button type="submit" disabled={pending}>
        {pending ? "Submitting…" : "Submit"}
      </Button>
      {state.error && <p className="w-full text-sm text-danger">{state.error}</p>}
    </form>
  );
}
