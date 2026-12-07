"use client";

import { useTransition } from "react";
import { Button } from "@/components/ui/button";
import { seedDefaultClearanceTasks } from "../actions";

export function SeedClearanceButton({ exitId }: { exitId: string }) {
  const [pending, startTransition] = useTransition();

  return (
    <div className="space-y-2">
      <p className="text-sm text-text-muted">No clearance checklist yet (this exit was likely self-initiated).</p>
      <Button
        size="sm"
        variant="outline"
        disabled={pending}
        onClick={() => startTransition(() => seedDefaultClearanceTasks(exitId))}
      >
        Generate default clearance checklist
      </Button>
    </div>
  );
}
