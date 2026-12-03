"use client";

import { useTransition } from "react";
import { Button } from "@/components/ui/button";
import { submitRegimePreference } from "../declarations/actions";

export function RegimePreferenceForm({
  financialYear,
  current,
  recommended,
}: {
  financialYear: string;
  current?: "old" | "new";
  recommended: "old" | "new";
}) {
  const [pending, startTransition] = useTransition();

  return (
    <div className="flex items-center gap-3">
      <p className="text-sm">
        Current preference: <strong>{current ? current : "Not set (default regime applies)"}</strong>
      </p>
      {(["old", "new"] as const).map((regime) => (
        <Button
          key={regime}
          size="sm"
          variant={current === regime ? "default" : "outline"}
          disabled={pending}
          onClick={() => startTransition(() => submitRegimePreference(financialYear, regime))}
        >
          Choose {regime} {regime === recommended ? "(recommended)" : ""}
        </Button>
      ))}
    </div>
  );
}
