import "server-only";
import type { SupabaseClient } from "@supabase/supabase-js";

export async function logReportExport(
  supabase: SupabaseClient,
  companyId: string,
  actorUserId: string,
  reportType: string,
  rowCount: number,
) {
  await supabase.from("audit_logs").insert({
    company_id: companyId,
    actor_user_id: actorUserId,
    action: "report.exported",
    entity_type: "report",
    after: { report_type: reportType, row_count: rowCount },
  });
}
