"use client";

import { useTransition } from "react";
import { toggleClearanceTask } from "./actions";

interface ClearanceTask {
  id: string;
  task_name: string;
  owner_role: string;
  is_completed: boolean;
}

export function ClearanceList({ exitId, tasks }: { exitId: string; tasks: ClearanceTask[] }) {
  const [pending, startTransition] = useTransition();

  return (
    <ul className="divide-y divide-border">
      {tasks.map((t) => (
        <li key={t.id} className="flex items-center gap-3 py-2.5 text-sm">
          <input
            type="checkbox"
            className="h-4 w-4 rounded border-border"
            checked={t.is_completed}
            disabled={pending}
            onChange={(e) => startTransition(() => toggleClearanceTask(t.id, exitId, e.target.checked))}
          />
          <div>
            <p className={t.is_completed ? "line-through text-text-muted" : ""}>{t.task_name}</p>
            <p className="text-xs text-text-muted">Owner: {t.owner_role.replace("_", " ")}</p>
          </div>
        </li>
      ))}
      {tasks.length === 0 && <li className="py-4 text-center text-sm text-text-muted">No clearance tasks.</li>}
    </ul>
  );
}
