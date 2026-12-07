import { requireUser } from "@/lib/auth/session";
import { createClient } from "@/lib/supabase/server";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { MyOnboardingTaskList } from "./task-list";

export default async function MyOnboardingPage() {
  const user = await requireUser();
  const supabase = await createClient();

  const { data: employee } = await supabase.from("employees").select("id").eq("user_id", user.id).maybeSingle();
  if (!employee) {
    return (
      <Card>
        <CardContent className="pt-6 text-sm text-text-muted">No employee record linked to your account.</CardContent>
      </Card>
    );
  }

  const { data: tasks } = await supabase
    .from("employee_onboarding_tasks")
    .select("*")
    .eq("employee_id", employee.id)
    .order("display_order");

  return (
    <div className="mx-auto max-w-2xl space-y-6">
      <div>
        <h1 className="text-xl font-semibold text-foreground">My Onboarding</h1>
        <p className="text-sm text-text-muted">Tasks assigned to you can be marked done here; the rest are tracked by HR.</p>
      </div>

      <Card>
        <CardHeader>
          <CardTitle>Checklist</CardTitle>
        </CardHeader>
        <CardContent>
          <MyOnboardingTaskList tasks={tasks ?? []} />
        </CardContent>
      </Card>
    </div>
  );
}
