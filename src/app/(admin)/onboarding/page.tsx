import Link from "next/link";
import { requireAdminUser } from "@/lib/auth/session";
import { getActiveCompany } from "@/lib/auth/company-context";
import { createClient } from "@/lib/supabase/server";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";

export default async function OnboardingPage() {
  const user = await requireAdminUser();
  const activeCompany = await getActiveCompany(user);
  if (!activeCompany) return <p className="text-sm text-text-muted">No active company selected.</p>;

  const supabase = await createClient();
  const { data: tasksRaw } = await supabase
    .from("employee_onboarding_tasks")
    .select("employee_id, status, employees!inner(company_id, first_name, last_name, employee_code, status)")
    .eq("employees.company_id", activeCompany.companyId);

  const tasks = (tasksRaw ?? []) as unknown as Array<{
    employee_id: string;
    status: string;
    employees: { first_name: string; last_name: string | null; employee_code: string; status: string };
  }>;

  const byEmployee = new Map<
    string,
    { name: string; code: string; total: number; completed: number; status: string }
  >();
  for (const t of tasks) {
    const entry = byEmployee.get(t.employee_id) ?? {
      name: `${t.employees.first_name} ${t.employees.last_name ?? ""}`.trim(),
      code: t.employees.employee_code,
      total: 0,
      completed: 0,
      status: t.employees.status,
    };
    entry.total += 1;
    if (t.status === "completed" || t.status === "not_applicable") entry.completed += 1;
    byEmployee.set(t.employee_id, entry);
  }

  const inProgress = [...byEmployee.entries()].filter(([, e]) => e.completed < e.total);
  const done = [...byEmployee.entries()].filter(([, e]) => e.completed === e.total);

  return (
    <div className="mx-auto max-w-4xl space-y-6">
      <h1 className="text-xl font-semibold text-foreground">Onboarding</h1>

      <Card>
        <CardHeader>
          <CardTitle>In progress ({inProgress.length})</CardTitle>
        </CardHeader>
        <CardContent className="space-y-2">
          {inProgress.map(([employeeId, e]) => (
            <Link
              key={employeeId}
              href={`/onboarding/${employeeId}`}
              className="flex items-center justify-between rounded-md border border-border p-3 text-sm hover:bg-sidebar-hover"
            >
              <span>
                {e.name} ({e.code})
              </span>
              <Badge variant="warning">
                {e.completed}/{e.total} tasks done
              </Badge>
            </Link>
          ))}
          {inProgress.length === 0 && <p className="text-sm text-text-muted">Nothing in progress.</p>}
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>Completed ({done.length})</CardTitle>
        </CardHeader>
        <CardContent className="space-y-2">
          {done.map(([employeeId, e]) => (
            <Link
              key={employeeId}
              href={`/onboarding/${employeeId}`}
              className="flex items-center justify-between rounded-md border border-border p-3 text-sm hover:bg-sidebar-hover"
            >
              <span>
                {e.name} ({e.code})
              </span>
              <Badge variant="success">Onboarded</Badge>
            </Link>
          ))}
          {done.length === 0 && <p className="text-sm text-text-muted">No completed onboardings yet.</p>}
        </CardContent>
      </Card>
    </div>
  );
}
