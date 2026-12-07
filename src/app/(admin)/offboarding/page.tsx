import Link from "next/link";
import { requireAdminUser } from "@/lib/auth/session";
import { getActiveCompany } from "@/lib/auth/company-context";
import { createClient } from "@/lib/supabase/server";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { formatDate } from "@/lib/utils";
import { InitiateExitForm } from "./initiate-exit-form";

const STATUS_VARIANT: Record<string, "success" | "warning" | "neutral" | "danger"> = {
  initiated: "warning",
  clearance_in_progress: "warning",
  settled: "neutral",
  completed: "success",
  cancelled: "danger",
};

export default async function OffboardingPage() {
  const user = await requireAdminUser();
  const activeCompany = await getActiveCompany(user);
  if (!activeCompany) return <p className="text-sm text-text-muted">No active company selected.</p>;

  const supabase = await createClient();
  const [{ data: exitsRaw }, { data: activeEmployees }] = await Promise.all([
    supabase
      .from("employee_exits")
      .select("id, status, resignation_date, last_working_day, employees!inner(company_id, first_name, last_name, employee_code)")
      .eq("employees.company_id", activeCompany.companyId)
      .order("created_at", { ascending: false }),
    supabase
      .from("employees")
      .select("id, first_name, last_name, employee_code")
      .eq("company_id", activeCompany.companyId)
      .eq("status", "active")
      .order("first_name"),
  ]);

  const exits = (exitsRaw ?? []) as unknown as Array<{
    id: string;
    status: string;
    resignation_date: string;
    last_working_day: string;
    employees: { first_name: string; last_name: string | null; employee_code: string };
  }>;

  const openExitEmployeeIds = new Set(
    (await supabase.from("employee_exits").select("employee_id").in("status", ["initiated", "clearance_in_progress", "settled"]))
      .data?.map((r) => r.employee_id) ?? [],
  );
  const eligibleForExit = (activeEmployees ?? []).filter((e) => !openExitEmployeeIds.has(e.id));

  return (
    <div className="mx-auto max-w-4xl space-y-6">
      <h1 className="text-xl font-semibold text-foreground">Offboarding</h1>

      <Card>
        <CardHeader>
          <CardTitle>Initiate an exit</CardTitle>
        </CardHeader>
        <CardContent>
          <InitiateExitForm employees={eligibleForExit} />
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>Exits in progress</CardTitle>
        </CardHeader>
        <CardContent className="space-y-2">
          {exits
            .filter((e) => !["completed", "cancelled"].includes(e.status))
            .map((e) => (
              <Link
                key={e.id}
                href={`/offboarding/${e.id}`}
                className="flex items-center justify-between rounded-md border border-border p-3 text-sm hover:bg-sidebar-hover"
              >
                <div>
                  <p className="font-medium">
                    {e.employees.first_name} {e.employees.last_name ?? ""} ({e.employees.employee_code})
                  </p>
                  <p className="text-text-muted">
                    Resigned {formatDate(e.resignation_date)} · Last working day {formatDate(e.last_working_day)}
                  </p>
                </div>
                <Badge variant={STATUS_VARIANT[e.status]}>{e.status.replace("_", " ")}</Badge>
              </Link>
            ))}
          {exits.filter((e) => !["completed", "cancelled"].includes(e.status)).length === 0 && (
            <p className="text-sm text-text-muted">No exits in progress.</p>
          )}
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>Completed / cancelled</CardTitle>
        </CardHeader>
        <CardContent className="space-y-2">
          {exits
            .filter((e) => ["completed", "cancelled"].includes(e.status))
            .map((e) => (
              <Link
                key={e.id}
                href={`/offboarding/${e.id}`}
                className="flex items-center justify-between rounded-md border border-border p-3 text-sm hover:bg-sidebar-hover"
              >
                <span>
                  {e.employees.first_name} {e.employees.last_name ?? ""} ({e.employees.employee_code})
                </span>
                <Badge variant={STATUS_VARIANT[e.status]}>{e.status.replace("_", " ")}</Badge>
              </Link>
            ))}
          {exits.filter((e) => ["completed", "cancelled"].includes(e.status)).length === 0 && (
            <p className="text-sm text-text-muted">None yet.</p>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
