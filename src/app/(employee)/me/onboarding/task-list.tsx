"use client";

import { useTransition } from "react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { completeMyOnboardingTask } from "./actions";

interface Task {
  id: string;
  task_name: string;
  owner_role: string;
  status: string;
}

export function MyOnboardingTaskList({ tasks }: { tasks: Task[] }) {
  const [pending, startTransition] = useTransition();

  return (
    <ul className="divide-y divide-border">
      {tasks.map((t) => (
        <li key={t.id} className="flex items-center justify-between gap-3 py-2.5 text-sm">
          <span>{t.task_name}</span>
          <div className="flex items-center gap-2">
            <Badge variant={t.status === "completed" ? "success" : "warning"}>{t.status.replace("_", " ")}</Badge>
            {t.owner_role === "employee" && t.status !== "completed" && (
              <Button
                size="sm"
                disabled={pending}
                onClick={() => startTransition(() => completeMyOnboardingTask(t.id))}
              >
                Mark done
              </Button>
            )}
          </div>
        </li>
      ))}
      {tasks.length === 0 && <li className="py-4 text-center text-sm text-text-muted">Nothing here.</li>}
    </ul>
  );
}
