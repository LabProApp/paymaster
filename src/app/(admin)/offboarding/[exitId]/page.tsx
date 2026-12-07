import { notFound } from "next/navigation";
import Link from "next/link";
import { requireAdminUser } from "@/lib/auth/session";
import { getActiveCompany } from "@/lib/auth/company-context";
import { createClient } from "@/lib/supabase/server";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Button } from "@/components/ui/button";
import { formatDate, formatINR } from "@/lib/utils";
import { ClearanceList } from "../clearance-list";
import { CompleteExitForm } from "./complete-exit-form";
import { SeedClearanceButton } from "./seed-clearance-button";
import { recordFnfSettlement, cancelExit } from "../actions";

export default async function ExitDetailPage({ params }: { params: Promise<{ exitId: string }> }) {
  const { exitId } = await params;
  const user = await requireAdminUser();
  const activeCompany = await getActiveCompany(user);
  if (!activeCompany) return <p className="text-sm text-text-muted">No active company selected.</p>;

  const supabase = await createClient();
  const { data: exit } = await supabase
    .from("employee_exits")
    .select("*, employees!inner(id, company_id, first_name, last_name, employee_code)")
    .eq("id", exitId)
    .eq("employees.company_id", activeCompany.companyId)
    .single();
  if (!exit) notFound();

  const employee = exit.employees as unknown as {
    id: string;
    first_name: string;
    last_name: string | null;
    employee_code: string;
  };

  const { data: clearanceTasks } = await supabase
    .from("employee_exit_clearance_tasks")
    .select("*")
    .eq("exit_id", exitId)
    .order("display_order");

  const allClearanceDone = (clearanceTasks ?? []).every((t) => t.is_completed);
  const fnfSettlementAction = recordFnfSettlement.bind(null, exitId);
  const cancelExitAction = cancelExit.bind(null, exitId);

  return (
    <div className="mx-auto max-w-2xl space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <Link href="/offboarding" className="text-sm text-text-muted hover:underline">
            ← Offboarding
          </Link>
          <h1 className="text-xl font-semibold text-foreground">
            {employee.first_name} {employee.last_name ?? ""} ({employee.employee_code})
          </h1>
        </div>
        <Badge variant={exit.status === "completed" ? "success" : "warning"}>{exit.status.replace("_", " ")}</Badge>
      </div>

      <Card>
        <CardHeader>
          <CardTitle>Exit details</CardTitle>
        </CardHeader>
        <CardContent className="grid grid-cols-2 gap-4 text-sm">
          <div>
            <p className="text-xs uppercase tracking-wide text-text-muted">Resignation date</p>
            <p>{formatDate(exit.resignation_date)}</p>
          </div>
          <div>
            <p className="text-xs uppercase tracking-wide text-text-muted">Last working day</p>
            <p>{formatDate(exit.last_working_day)}</p>
          </div>
          {exit.reason && (
            <div className="col-span-2">
              <p className="text-xs uppercase tracking-wide text-text-muted">Reason</p>
              <p>{exit.reason}</p>
            </div>
          )}
        </CardContent>
      </Card>

      {exit.status !== "completed" && exit.status !== "cancelled" && (
        <Card>
          <CardHeader>
            <CardTitle>Clearance checklist</CardTitle>
          </CardHeader>
          <CardContent className="space-y-3">
            {(clearanceTasks ?? []).length === 0 ? (
              <SeedClearanceButton exitId={exitId} />
            ) : (
              <ClearanceList exitId={exitId} tasks={clearanceTasks ?? []} />
            )}
          </CardContent>
        </Card>
      )}

      {exit.status !== "completed" && exit.status !== "cancelled" && (
        <Card>
          <CardHeader>
            <CardTitle>Full and final settlement</CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            <p className="text-sm text-warning">
              Gratuity and leave encashment are not computed by this application — enter figures from an off-system
              calculation.
            </p>
            {exit.fnf_net_payable !== null && (
              <div className="rounded-md bg-primary-light px-4 py-3 text-sm">
                <p className="font-medium text-primary-dark">Net payable: {formatINR(exit.fnf_net_payable)}</p>
              </div>
            )}
            <form action={fnfSettlementAction} className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <div className="space-y-1.5">
                <Label htmlFor="fnfGrossDues">Gross dues (₹)</Label>
                <Input
                  id="fnfGrossDues"
                  name="fnfGrossDues"
                  type="number"
                  step="0.01"
                  min="0"
                  defaultValue={exit.fnf_gross_dues ?? undefined}
                />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="fnfDeductions">Deductions (₹)</Label>
                <Input
                  id="fnfDeductions"
                  name="fnfDeductions"
                  type="number"
                  step="0.01"
                  min="0"
                  defaultValue={exit.fnf_deductions ?? undefined}
                />
              </div>
              <div className="col-span-full space-y-1.5">
                <Label htmlFor="fnfNotes">Notes</Label>
                <Input id="fnfNotes" name="fnfNotes" defaultValue={exit.fnf_notes ?? ""} />
              </div>
              <div className="col-span-full">
                <Button type="submit">Save settlement</Button>
              </div>
            </form>
          </CardContent>
        </Card>
      )}

      {exit.status !== "completed" && exit.status !== "cancelled" && (
        <Card>
          <CardHeader>
            <CardTitle>Finalize</CardTitle>
          </CardHeader>
          <CardContent className="space-y-3">
            {!allClearanceDone && (
              <p className="text-sm text-warning">Clearance checklist isn&apos;t fully complete yet.</p>
            )}
            <CompleteExitForm exitId={exitId} employeeId={employee.id} />
            <form action={cancelExitAction}>
              <Button type="submit" variant="outline" size="sm">
                Cancel this exit
              </Button>
            </form>
          </CardContent>
        </Card>
      )}
    </div>
  );
}
