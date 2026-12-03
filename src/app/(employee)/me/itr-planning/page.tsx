import { requireUser } from "@/lib/auth/session";
import { Card, CardContent } from "@/components/ui/card";
import { ItrPlanningForm } from "./itr-form";

export default async function ItrPlanningPage() {
  await requireUser();

  return (
    <div className="mx-auto max-w-2xl space-y-6">
      <div>
        <h1 className="text-xl font-semibold text-foreground">ITR form planning (indicative)</h1>
        <p className="text-sm text-text-muted">
          This tool gives an indicative suggestion of which Income Tax Return form you may need, based on a few
          simple questions. It does not file a return, does not check your eligibility exhaustively, and is not a
          substitute for professional advice.
        </p>
      </div>

      <Card>
        <CardContent className="pt-6 text-sm text-warning">
          This is a planning aid only. The actual applicable ITR form depends on your complete financial facts for
          the year. Always confirm with a qualified tax professional or chartered accountant before filing.
        </CardContent>
      </Card>

      <ItrPlanningForm />
    </div>
  );
}
