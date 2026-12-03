"use client";

import { useTransition } from "react";
import { Button } from "@/components/ui/button";
import { updateEmployeeStatus } from "../actions";
import type { EmployeeStatus } from "@/lib/database.types";

const NEXT_STATUS: Partial<Record<EmployeeStatus, { label: string; status: EmployeeStatus }>> = {
  active: { label: "Mark inactive", status: "inactive" },
  inactive: { label: "Reactivate", status: "active" },
  on_leave: { label: "Mark active", status: "active" },
};

export function StatusActions({ employeeId, currentStatus }: { employeeId: string; currentStatus: EmployeeStatus }) {
  const [pending, startTransition] = useTransition();
  const next = NEXT_STATUS[currentStatus];
  if (!next) return null;

  return (
    <Button
      variant="outline"
      size="sm"
      disabled={pending}
      onClick={() => startTransition(() => updateEmployeeStatus(employeeId, next.status))}
    >
      {pending ? "Updating…" : next.label}
    </Button>
  );
}
