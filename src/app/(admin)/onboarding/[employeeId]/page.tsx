import { notFound } from "next/navigation";
import Link from "next/link";
import { requireAdminUser } from "@/lib/auth/session";
import { getActiveCompany } from "@/lib/auth/company-context";
import { createClient } from "@/lib/supabase/server";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Button } from "@/components/ui/button";
import { OnboardingTaskList } from "../task-list";
import { addOnboardingTask } from "../actions";

export default async function OnboardingDetailPage({ params }: { params: Promise<{ employeeId: string }> }) {
  const { employeeId } = await params;
  const user = await requireAdminUser();
  const activeCompany = await getActiveCompany(user);
  if (!activeCompany) return <p className="text-sm text-text-muted">No active company selected.</p>;

  const supabase = await createClient();
  const { data: employee } = await supabase
    .from("employees")
    .select("id, first_name, last_name, employee_code")
    .eq("id", employeeId)
    .eq("company_id", activeCompany.companyId)
    .single();
  if (!employee) notFound();

  const { data: tasks } = await supabase
    .from("employee_onboarding_tasks")
    .select("*")
    .eq("employee_id", employeeId)
    .order("display_order");

  const addTaskAction = addOnboardingTask.bind(null, employeeId);

  return (
    <div className="mx-auto max-w-2xl space-y-6">
      <div>
        <Link href="/onboarding" className="text-sm text-text-muted hover:underline">
          ← Onboarding
        </Link>
        <h1 className="text-xl font-semibold text-foreground">
          {employee.first_name} {employee.last_name ?? ""} ({employee.employee_code})
        </h1>
      </div>

      <Card>
        <CardHeader>
          <CardTitle>Checklist</CardTitle>
        </CardHeader>
        <CardContent>
          <OnboardingTaskList employeeId={employeeId} tasks={tasks ?? []} />
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>Add a task</CardTitle>
        </CardHeader>
        <CardContent>
          <form action={addTaskAction} className="flex flex-wrap items-end gap-2">
            <div className="flex-1 min-w-[200px] space-y-1">
              <Label htmlFor="taskName">Task</Label>
              <Input id="taskName" name="taskName" required />
            </div>
            <div className="space-y-1">
              <Label htmlFor="ownerRole">Owner</Label>
              <select id="ownerRole" name="ownerRole" className="h-9 rounded-md border border-border bg-white px-2 text-sm">
                <option value="hr_user">HR</option>
                <option value="company_admin">Company admin</option>
                <option value="payroll_admin">Payroll admin</option>
                <option value="employee">Employee</option>
              </select>
            </div>
            <Button type="submit">Add</Button>
          </form>
        </CardContent>
      </Card>
    </div>
  );
}
