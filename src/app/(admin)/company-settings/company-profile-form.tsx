"use client";

import { useActionState } from "react";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Button } from "@/components/ui/button";
import { updateCompanyProfile, type CompanySettingsState } from "./actions";
import type { Database } from "@/lib/database.types";

const initialState: CompanySettingsState = {};

export function CompanyProfileForm({ company }: { company: Database["public"]["Tables"]["companies"]["Row"] }) {
  const [state, formAction, pending] = useActionState(updateCompanyProfile, initialState);

  return (
    <form action={formAction} className="grid grid-cols-2 gap-4">
      <div className="space-y-1.5">
        <Label htmlFor="legalName">Legal name</Label>
        <Input id="legalName" name="legalName" defaultValue={company.legal_name} required />
      </div>
      <div className="space-y-1.5">
        <Label htmlFor="displayName">Display name</Label>
        <Input id="displayName" name="displayName" defaultValue={company.display_name} required />
      </div>
      <div className="space-y-1.5">
        <Label htmlFor="pan">PAN</Label>
        <Input id="pan" name="pan" defaultValue={company.pan ?? ""} className="uppercase" />
      </div>
      <div className="space-y-1.5">
        <Label htmlFor="tan">TAN</Label>
        <Input id="tan" name="tan" defaultValue={company.tan ?? ""} className="uppercase" />
      </div>
      <div className="space-y-1.5">
        <Label htmlFor="website">Website</Label>
        <Input id="website" name="website" defaultValue={company.website ?? ""} />
      </div>
      <div className="space-y-1.5">
        <Label htmlFor="contactEmail">Contact email</Label>
        <Input id="contactEmail" name="contactEmail" type="email" defaultValue={company.contact_email ?? ""} />
      </div>

      {state.error && <p className="col-span-2 rounded-md bg-danger-bg px-3 py-2 text-sm text-danger">{state.error}</p>}
      {state.success && <p className="col-span-2 text-sm text-success">Saved.</p>}

      <div className="col-span-2">
        <Button type="submit" disabled={pending}>
          {pending ? "Saving…" : "Save company profile"}
        </Button>
      </div>
    </form>
  );
}
