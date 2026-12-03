import { requireAdminUser } from "@/lib/auth/session";
import { getActiveCompany } from "@/lib/auth/company-context";
import { createClient } from "@/lib/supabase/server";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Button } from "@/components/ui/button";
import { CompanyProfileForm } from "./company-profile-form";
import { updatePayrollSettings } from "./actions";

export default async function CompanySettingsPage() {
  const user = await requireAdminUser();
  const activeCompany = await getActiveCompany(user);
  if (!activeCompany) return <p className="text-sm text-text-muted">No active company selected.</p>;

  const supabase = await createClient();
  const [{ data: company }, { data: settings }] = await Promise.all([
    supabase.from("companies").select("*").eq("id", activeCompany.companyId).single(),
    supabase
      .from("company_settings")
      .select("*")
      .eq("company_id", activeCompany.companyId)
      .is("effective_to", null)
      .maybeSingle(),
  ]);

  if (!company) return <p className="text-sm text-text-muted">Company not found.</p>;

  return (
    <div className="mx-auto max-w-3xl space-y-6">
      <h1 className="text-xl font-semibold text-foreground">Company settings</h1>

      <Card>
        <CardHeader>
          <CardTitle>Company profile</CardTitle>
        </CardHeader>
        <CardContent>
          <CompanyProfileForm company={company} />
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>Statutory &amp; payroll cycle</CardTitle>
        </CardHeader>
        <CardContent>
          <form action={updatePayrollSettings} className="grid grid-cols-2 gap-4">
            <div className="space-y-1.5">
              <Label htmlFor="pfCode">PF establishment code</Label>
              <Input id="pfCode" name="pfCode" defaultValue={settings?.pf_establishment_code ?? ""} />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="esiNumber">ESI registration number</Label>
              <Input id="esiNumber" name="esiNumber" defaultValue={settings?.esi_registration_number ?? ""} />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="payrollCycleStartDay">Payroll cycle start day</Label>
              <Input
                id="payrollCycleStartDay"
                name="payrollCycleStartDay"
                type="number"
                min={1}
                max={28}
                defaultValue={settings?.payroll_cycle_start_day ?? 1}
              />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="salaryPaymentDay">Salary payment day</Label>
              <Input
                id="salaryPaymentDay"
                name="salaryPaymentDay"
                type="number"
                min={1}
                max={28}
                defaultValue={settings?.salary_payment_day ?? 1}
              />
            </div>
            <div className="col-span-2">
              <Button type="submit">Save payroll settings</Button>
            </div>
          </form>
        </CardContent>
      </Card>
    </div>
  );
}
