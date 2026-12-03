import { requireAdminUser } from "@/lib/auth/session";
import { getActiveCompany } from "@/lib/auth/company-context";
import { createClient } from "@/lib/supabase/server";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { EmployeeForm } from "../employee-form";

export default async function NewEmployeePage() {
  const user = await requireAdminUser();
  const activeCompany = await getActiveCompany(user);

  if (!activeCompany) return <p className="text-sm text-text-muted">No active company selected.</p>;

  const supabase = await createClient();
  const [{ data: departments }, { data: designations }, { data: locations }, { data: costCenters }] =
    await Promise.all([
      supabase.from("departments").select("id, name").eq("company_id", activeCompany.companyId).eq("is_active", true),
      supabase.from("designations").select("id, name").eq("company_id", activeCompany.companyId).eq("is_active", true),
      supabase.from("locations").select("id, name").eq("company_id", activeCompany.companyId).eq("is_active", true),
      supabase.from("cost_centers").select("id, name").eq("company_id", activeCompany.companyId).eq("is_active", true),
    ]);

  return (
    <Card className="mx-auto max-w-3xl">
      <CardHeader>
        <CardTitle>Add employee</CardTitle>
      </CardHeader>
      <CardContent>
        <EmployeeForm
          departments={departments ?? []}
          designations={designations ?? []}
          locations={locations ?? []}
          costCenters={costCenters ?? []}
        />
      </CardContent>
    </Card>
  );
}
