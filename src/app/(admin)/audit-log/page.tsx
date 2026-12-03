import { requireAdminUser } from "@/lib/auth/session";
import { getActiveCompany } from "@/lib/auth/company-context";
import { createClient } from "@/lib/supabase/server";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { formatDate } from "@/lib/utils";

interface AuditLogRow {
  id: string;
  action: string;
  entity_type: string;
  entity_id: string | null;
  before: unknown;
  after: unknown;
  created_at: string;
  user_profiles: { full_name: string; email: string } | null;
}

export default async function AuditLogPage() {
  const user = await requireAdminUser();
  const activeCompany = await getActiveCompany(user);
  if (!activeCompany) {
    return (
      <Card>
        <CardContent className="pt-6 text-sm text-text-muted">Select a company to view the audit log.</CardContent>
      </Card>
    );
  }

  const allowed = user.isSuperAdmin || activeCompany.roleCode === "company_admin";
  if (!allowed) {
    return (
      <Card>
        <CardContent className="pt-6 text-sm text-text-muted">
          Only a company admin can view the audit log.
        </CardContent>
      </Card>
    );
  }

  const supabase = await createClient();
  const { data: logsRaw } = await supabase
    .from("audit_logs")
    .select("id, action, entity_type, entity_id, before, after, created_at, user_profiles(full_name, email)")
    .eq("company_id", activeCompany.companyId)
    .order("created_at", { ascending: false })
    .limit(200);
  const logs = (logsRaw ?? []) as unknown as AuditLogRow[];

  return (
    <div className="mx-auto max-w-5xl space-y-4">
      <div>
        <h1 className="text-xl font-semibold text-foreground">Audit log</h1>
        <p className="text-sm text-text-muted">Most recent 200 actions for this company. Append-only.</p>
      </div>

      <Card>
        <CardHeader>
          <CardTitle>Recent activity</CardTitle>
        </CardHeader>
        <CardContent>
          <table className="w-full text-xs">
            <thead>
              <tr className="border-b border-border text-left text-text-muted">
                <th className="py-2">When</th>
                <th className="py-2">Actor</th>
                <th className="py-2">Action</th>
                <th className="py-2">Entity</th>
                <th className="py-2">Details</th>
              </tr>
            </thead>
            <tbody>
              {logs.map((log) => (
                <tr key={log.id} className="border-b border-border align-top">
                  <td className="py-2 whitespace-nowrap">{formatDate(log.created_at)}</td>
                  <td className="py-2">{log.user_profiles?.full_name ?? "System"}</td>
                  <td className="py-2">{log.action}</td>
                  <td className="py-2">
                    {log.entity_type}
                    {log.entity_id ? ` (${log.entity_id.slice(0, 8)})` : ""}
                  </td>
                  <td className="py-2 max-w-xs truncate" title={JSON.stringify({ before: log.before, after: log.after })}>
                    {JSON.stringify(log.after ?? log.before ?? {})}
                  </td>
                </tr>
              ))}
              {logs.length === 0 && (
                <tr>
                  <td colSpan={5} className="py-4 text-text-muted">
                    No activity recorded yet.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </CardContent>
      </Card>
    </div>
  );
}
