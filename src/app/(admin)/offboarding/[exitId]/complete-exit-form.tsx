"use client";

import { useTransition } from "react";
import { Button } from "@/components/ui/button";
import { completeExit } from "../actions";

export function CompleteExitForm({ exitId, employeeId }: { exitId: string; employeeId: string }) {
  const [pending, startTransition] = useTransition();

  return (
    <div className="flex flex-wrap gap-2">
      <Button
        disabled={pending}
        onClick={() => startTransition(() => completeExit(exitId, employeeId, "resigned"))}
      >
        Complete as resignation
      </Button>
      <Button
        variant="outline"
        disabled={pending}
        onClick={() => startTransition(() => completeExit(exitId, employeeId, "terminated"))}
      >
        Complete as termination
      </Button>
    </div>
  );
}
