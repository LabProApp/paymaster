import { requireAdminUser } from "@/lib/auth/session";
import { getActiveCompany } from "@/lib/auth/company-context";
import { createClient } from "@/lib/supabase/server";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { formatDate, formatINR } from "@/lib/utils";
import { PlacementForm } from "./placement-form";
import { EndPlacementButton } from "./end-placement-button";

export default async function PlacementsPage() {
  const user = await requireAdminUser();
  const activeCompany = await getActiveCompany(user);
  if (!activeCompany) return <p className="text-sm text-text-muted">No active company selected.</p>;

  const supabase = await createClient();
  const [{ data: placements }, { data: employees }] = await Promise.all([
    supabase
      .from("client_placements")
      .select("*, employees(first_name, last_name, employee_code)")
      .eq("company_id", activeCompany.companyId)
      .order("status")
      .order("placement_start_date", { ascending: false }),
    supabase
      .from("employees")
      .select("id, first_name, last_name, employee_code")
      .eq("company_id", activeCompany.companyId)
      .eq("status", "active")
      .order("first_name"),
  ]);

  const rows = (placements ?? []) as unknown as Array<{
    id: string;
    client_name: string;
    role_at_client: string | null;
    billing_rate: number | null;
    billing_frequency: string | null;
    placement_start_date: string;
    placement_end_date: string | null;
    status: string;
    employees: { first_name: string; last_name: string | null; employee_code: string } | null;
  }>;

  return (
    <div className="mx-auto max-w-4xl space-y-6">
      <div>
        <h1 className="text-xl font-semibold text-foreground">Client placements</h1>
        <p className="text-sm text-text-muted">
          Track which external client each employee or contractor is currently placed at. The client is a record
          for reporting/billing only — it has no login and isn&apos;t a tenant in this system; your company remains
          the legal employer for payroll and compliance.
        </p>
      </div>

      <Card>
        <CardHeader>
          <CardTitle>Add a placement</CardTitle>
        </CardHeader>
        <CardContent>
          <PlacementForm employees={employees ?? []} />
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>All placements</CardTitle>
        </CardHeader>
        <CardContent className="space-y-2">
          {rows.map((p) => (
            <div key={p.id} className="flex items-center justify-between rounded-md border border-border p-3 text-sm">
              <div>
                <p className="font-medium">
                  {p.employees?.first_name} {p.employees?.last_name ?? ""} ({p.employees?.employee_code}) →{" "}
                  {p.client_name}
                </p>
                <p className="text-text-muted">
                  {p.role_at_client ?? "—"} · {formatDate(p.placement_start_date)}
                  {p.placement_end_date ? ` to ${formatDate(p.placement_end_date)}` : " (ongoing)"}
                  {p.billing_rate ? ` · ${formatINR(p.billing_rate)}/${p.billing_frequency ?? ""}` : ""}
                </p>
              </div>
              <div className="flex items-center gap-2">
                <Badge variant={p.status === "active" ? "success" : "neutral"}>{p.status}</Badge>
                {p.status === "active" && <EndPlacementButton placementId={p.id} />}
              </div>
            </div>
          ))}
          {rows.length === 0 && <p className="text-sm text-text-muted">No placements yet.</p>}
        </CardContent>
      </Card>
    </div>
  );
}
