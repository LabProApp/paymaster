"use client";

import { useActionState } from "react";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Button } from "@/components/ui/button";
import { createTemplate, type TemplateFormState } from "./actions";

const initialState: TemplateFormState = {};

export function NewTemplateForm() {
  const [state, formAction, pending] = useActionState(createTemplate, initialState);

  return (
    <form action={formAction} className="grid grid-cols-1 gap-4 sm:grid-cols-2">
      <div className="space-y-1.5">
        <Label htmlFor="name">Structure name</Label>
        <Input id="name" name="name" placeholder="Standard - Engineering" required />
      </div>
      <div className="space-y-1.5">
        <Label htmlFor="description">Description (optional)</Label>
        <Input id="description" name="description" />
      </div>
      {state.error && (
        <p role="alert" className="col-span-full rounded-md bg-danger-bg px-3 py-2 text-sm text-danger">
          {state.error}
        </p>
      )}
      <div className="col-span-full">
        <Button type="submit" disabled={pending}>
          {pending ? "Creating…" : "Create structure"}
        </Button>
      </div>
    </form>
  );
}
