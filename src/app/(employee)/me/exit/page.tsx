import { requireUser } from "@/lib/auth/session";
import { createClient } from "@/lib/supabase/server";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Button } from "@/components/ui/button";
import { formatDate } from "@/lib/utils";
import { submitResignation } from "./actions";

export default async function MyExitPage() {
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

  const { data: exit } = await supabase
    .from("employee_exits")
    .select("*")
    .eq("employee_id", employee.id)
    .order("created_at", { ascending: false })
    .limit(1)
    .maybeSingle();

  const hasOpenExit = exit && !["completed", "cancelled"].includes(exit.status);

  return (
    <div className="mx-auto max-w-xl space-y-6">
      <div>
        <h1 className="text-xl font-semibold text-foreground">Resignation</h1>
        <p className="text-sm text-text-muted">
          Submitting this notifies HR, who will run the clearance and full-and-final settlement process.
        </p>
      </div>

      {exit && (
        <Card>
          <CardHeader className="flex-row items-center justify-between space-y-0">
            <CardTitle>Current status</CardTitle>
            <Badge variant={exit.status === "completed" ? "success" : "warning"}>{exit.status.replace("_", " ")}</Badge>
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
          </CardContent>
        </Card>
      )}

      {!hasOpenExit && (
        <Card>
          <CardHeader>
            <CardTitle>Submit resignation</CardTitle>
          </CardHeader>
          <CardContent>
            <form action={submitResignation} className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <div className="space-y-1.5">
                <Label htmlFor="resignationDate">Resignation date</Label>
                <Input id="resignationDate" name="resignationDate" type="date" required />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="lastWorkingDay">Proposed last working day</Label>
                <Input id="lastWorkingDay" name="lastWorkingDay" type="date" required />
              </div>
              <div className="col-span-full space-y-1.5">
                <Label htmlFor="reason">Reason (optional)</Label>
                <Input id="reason" name="reason" />
              </div>
              <div className="col-span-full">
                <Button type="submit">Submit resignation</Button>
              </div>
            </form>
          </CardContent>
        </Card>
      )}
    </div>
  );
}
