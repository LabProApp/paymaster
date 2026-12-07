import { notFound } from "next/navigation";
import Link from "next/link";
import { requireAdminUser } from "@/lib/auth/session";
import { getActiveCompany } from "@/lib/auth/company-context";
import { createClient } from "@/lib/supabase/server";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { formatDate } from "@/lib/utils";
import { maskPan, maskAccountNumber, maskMobile } from "@/lib/employees/mask";
import { formatINR } from "@/lib/utils";
import { StatusActions } from "./status-actions";
import { SalaryAssignmentForm } from "./salary-assignment-form";

export default async function EmployeeDetailPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const user = await requireAdminUser();
  const activeCompany = await getActiveCompany(user);
  if (!activeCompany) return <p className="text-sm text-text-muted">No active company selected.</p>;

  const supabase = await createClient();
  const { data: employee } = await supabase
    .from("employees")
    .select(
      "*, departments(name), designations(name), locations(name), cost_centers(name)",
    )
    .eq("id", id)
    .eq("company_id", activeCompany.companyId)
    .single();

  if (!employee) notFound();

  const [{ data: templates }, { data: currentAssignment }, { data: placements }] = await Promise.all([
    supabase
      .from("salary_structure_templates")
      .select("id, name")
      .eq("company_id", activeCompany.companyId)
      .eq("is_active", true)
      .order("name"),
    supabase
      .from("employee_salary_assignments")
      .select("annual_ctc, effective_from, salary_structure_templates(name)")
      .eq("employee_id", id)
      .is("effective_to", null)
      .maybeSingle(),
    supabase
      .from("client_placements")
      .select("client_name, role_at_client, placement_start_date, placement_end_date, status")
      .eq("employee_id", id)
      .order("placement_start_date", { ascending: false }),
  ]);

  return (
    <div className="mx-auto max-w-3xl space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-xl font-semibold text-foreground">
            {employee.first_name} {employee.last_name ?? ""}
          </h1>
          <p className="text-sm text-text-muted">
            {employee.employee_code} · {employee.designations?.name ?? "No designation"}
          </p>
        </div>
        <div className="flex items-center gap-3">
          <Badge variant={employee.status === "active" ? "success" : "neutral"}>
            {employee.status.replace("_", " ")}
          </Badge>
          <StatusActions employeeId={employee.id} currentStatus={employee.status} />
        </div>
      </div>

      <Card>
        <CardHeader>
          <CardTitle>Employment details</CardTitle>
        </CardHeader>
        <CardContent className="grid grid-cols-2 gap-4 text-sm">
          <Detail label="Department" value={employee.departments?.name} />
          <Detail label="Location" value={employee.locations?.name} />
          <Detail label="Cost center" value={employee.cost_centers?.name} />
          <Detail label="Employment type" value={employee.employment_type.replace("_", " ")} />
          <Detail label="Date of joining" value={formatDate(employee.date_of_joining)} />
          <Detail label="Date of exit" value={formatDate(employee.date_of_exit)} />
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>Contact</CardTitle>
        </CardHeader>
        <CardContent className="grid grid-cols-2 gap-4 text-sm">
          <Detail label="Official email" value={employee.official_email} />
          <Detail label="Personal email" value={employee.personal_email} />
          <Detail label="Mobile" value={maskMobile(employee.mobile)} />
          <Detail label="Date of birth" value={formatDate(employee.date_of_birth)} />
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>Statutory &amp; bank details</CardTitle>
        </CardHeader>
        <CardContent className="grid grid-cols-2 gap-4 text-sm">
          <Detail label="PAN" value={maskPan(employee.pan_number)} />
          <Detail label="Bank name" value={employee.bank_name} />
          <Detail label="Bank account" value={maskAccountNumber(employee.bank_account_number)} />
          <Detail label="IFSC" value={employee.bank_ifsc} />
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>Salary structure</CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          {currentAssignment && (
            <div className="rounded-md bg-primary-light px-4 py-3 text-sm">
              <p className="font-medium text-primary-dark">
                {(currentAssignment.salary_structure_templates as unknown as { name: string } | null)?.name} —{" "}
                {formatINR(currentAssignment.annual_ctc)} CTC/year
              </p>
              <p className="text-text-muted">Effective from {formatDate(currentAssignment.effective_from)}</p>
            </div>
          )}
          <SalaryAssignmentForm employeeId={employee.id} templates={templates ?? []} />
        </CardContent>
      </Card>

      <Card>
        <CardHeader className="flex-row items-center justify-between space-y-0">
          <CardTitle>Client placements</CardTitle>
          <Link href="/placements" className="text-sm text-primary hover:underline">
            Manage
          </Link>
        </CardHeader>
        <CardContent className="space-y-2">
          {(placements ?? []).map((p, i) => (
            <div key={i} className="flex items-center justify-between text-sm">
              <span>
                {p.client_name} — {p.role_at_client ?? "—"}
              </span>
              <Badge variant={p.status === "active" ? "success" : "neutral"}>{p.status}</Badge>
            </div>
          ))}
          {(placements ?? []).length === 0 && (
            <p className="text-sm text-text-muted">Not currently placed at a client.</p>
          )}
        </CardContent>
      </Card>
    </div>
  );
}

function Detail({ label, value }: { label: string; value?: string | null }) {
  return (
    <div>
      <dt className="text-xs uppercase tracking-wide text-text-muted">{label}</dt>
      <dd className="mt-0.5 text-foreground">{value || "—"}</dd>
    </div>
  );
}
