import { requireAdminUser } from "@/lib/auth/session";
import { getActiveCompany } from "@/lib/auth/company-context";
import { createClient } from "@/lib/supabase/server";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { formatINR, financialYearLabel } from "@/lib/utils";
import { ReviewForm } from "./review-form";

export default async function DeclarationsReviewPage() {
  const user = await requireAdminUser();
  const activeCompany = await getActiveCompany(user);
  if (!activeCompany) return <p className="text-sm text-text-muted">No active company selected.</p>;

  const supabase = await createClient();
  const { data: declarationsRaw } = await supabase
    .from("employee_tax_declarations")
    .select("*, employees!inner(company_id, first_name, last_name, employee_code)")
    .eq("employees.company_id", activeCompany.companyId)
    .eq("financial_year", financialYearLabel())
    .order("status")
    .order("created_at", { ascending: false });

  const declarations = (declarationsRaw ?? []) as unknown as Array<{
    id: string;
    section_code: string;
    description: string | null;
    declared_amount: number;
    status: string;
    employees: { first_name: string; last_name: string | null; employee_code: string };
  }>;

  const pending = declarations.filter((d) => d.status === "submitted");
  const reviewed = declarations.filter((d) => d.status !== "submitted");

  return (
    <div className="mx-auto max-w-4xl space-y-6">
      <h1 className="text-xl font-semibold text-foreground">Declaration review — FY {financialYearLabel()}</h1>

      <Card>
        <CardHeader>
          <CardTitle>Pending review ({pending.length})</CardTitle>
        </CardHeader>
        <CardContent className="space-y-3">
          {pending.map((d) => (
            <div key={d.id} className="rounded-md border border-border p-3">
              <p className="text-sm font-medium">
                {d.employees.first_name} {d.employees.last_name ?? ""} ({d.employees.employee_code})
              </p>
              <p className="text-sm text-text-muted">
                {d.section_code} — declared {formatINR(d.declared_amount)}
                {d.description ? ` · ${d.description}` : ""}
              </p>
              <ReviewForm declarationId={d.id} declaredAmount={d.declared_amount} />
            </div>
          ))}
          {pending.length === 0 && <p className="text-sm text-text-muted">Nothing pending review.</p>}
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>Reviewed</CardTitle>
        </CardHeader>
        <CardContent className="space-y-2">
          {reviewed.map((d) => (
            <div key={d.id} className="flex items-center justify-between text-sm">
              <span>
                {d.employees.first_name} {d.employees.last_name ?? ""} — {d.section_code} ({formatINR(d.declared_amount)})
              </span>
              <Badge
                variant={d.status === "approved" ? "success" : d.status === "rejected" ? "danger" : "warning"}
              >
                {d.status.replace("_", " ")}
              </Badge>
            </div>
          ))}
          {reviewed.length === 0 && <p className="text-sm text-text-muted">No reviewed declarations yet.</p>}
        </CardContent>
      </Card>
    </div>
  );
}
