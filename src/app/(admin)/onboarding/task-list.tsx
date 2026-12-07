"use client";

import { useTransition } from "react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { setOnboardingTaskStatus } from "./actions";

interface Task {
  id: string;
  task_name: string;
  owner_role: string;
  status: string;
}

const STATUS_VARIANT: Record<string, "success" | "warning" | "neutral"> = {
  pending: "neutral",
  in_progress: "warning",
  completed: "success",
  not_applicable: "neutral",
};

export function OnboardingTaskList({ employeeId, tasks }: { employeeId: string; tasks: Task[] }) {
  const [pending, startTransition] = useTransition();

  return (
    <ul className="divide-y divide-border">
      {tasks.map((t) => (
        <li key={t.id} className="flex items-center justify-between gap-3 py-2.5 text-sm">
          <div>
            <p>{t.task_name}</p>
            <p className="text-xs text-text-muted">Owner: {t.owner_role.replace("_", " ")}</p>
          </div>
          <div className="flex items-center gap-2">
            <Badge variant={STATUS_VARIANT[t.status]}>{t.status.replace("_", " ")}</Badge>
            {t.status !== "completed" && (
              <Button
                size="sm"
                variant="outline"
                disabled={pending}
                onClick={() => startTransition(() => setOnboardingTaskStatus(t.id, employeeId, "completed"))}
              >
                Mark done
              </Button>
            )}
          </div>
        </li>
      ))}
      {tasks.length === 0 && <li className="py-4 text-center text-sm text-text-muted">No onboarding tasks yet.</li>}
    </ul>
  );
}
