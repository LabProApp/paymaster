import { requireAdminUser } from "@/lib/auth/session";
import { getActiveCompany } from "@/lib/auth/company-context";
import { createClient } from "@/lib/supabase/server";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { addOrgEntity } from "./actions";

export default async function OrganizationPage() {
  const user = await requireAdminUser();
  const activeCompany = await getActiveCompany(user);
  if (!activeCompany) return <p className="text-sm text-text-muted">No active company selected.</p>;

  const supabase = await createClient();
  const [{ data: departments }, { data: designations }, { data: locations }, { data: costCenters }] =
    await Promise.all([
      supabase.from("departments").select("*").eq("company_id", activeCompany.companyId).order("name"),
      supabase.from("designations").select("*").eq("company_id", activeCompany.companyId).order("name"),
      supabase.from("locations").select("*").eq("company_id", activeCompany.companyId).order("name"),
      supabase.from("cost_centers").select("*").eq("company_id", activeCompany.companyId).order("name"),
    ]);

  return (
    <div className="space-y-6">
      <h1 className="text-xl font-semibold text-foreground">Organization structure</h1>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        <OrgSection
          title="Departments"
          table="departments"
          rows={departments ?? []}
          withCode
        />
        <OrgSection
          title="Designations"
          table="designations"
          rows={designations ?? []}
          withCode
        />
        <OrgSection
          title="Locations"
          table="locations"
          rows={locations ?? []}
          withState
        />
        <OrgSection
          title="Cost centers"
          table="cost_centers"
          rows={costCenters ?? []}
          withCode
        />
      </div>
    </div>
  );
}

function OrgSection({
  title,
  table,
  rows,
  withCode,
  withState,
}: {
  title: string;
  table: "departments" | "designations" | "locations" | "cost_centers";
  rows: Array<{
    id: string;
    name: string;
    code?: string | null;
    state?: string | null;
    is_active: boolean;
  }>;
  withCode?: boolean;
  withState?: boolean;
}) {
  const action = addOrgEntity.bind(null, table);

  return (
    <Card>
      <CardHeader>
        <CardTitle>{title}</CardTitle>
      </CardHeader>
      <CardContent className="space-y-4">
        <form action={action} className="flex gap-2">
          <Input name="name" placeholder={`${title.slice(0, -1)} name`} required className="flex-1" />
          {withCode && <Input name="code" placeholder="Code" className="w-28" />}
          {withState && <Input name="state" placeholder="State" required className="w-36" />}
          <Button type="submit" size="sm">
            Add
          </Button>
        </form>

        <ul className="divide-y divide-border">
          {rows.map((row) => (
            <li key={row.id} className="flex items-center justify-between py-2 text-sm">
              <span>
                {row.name}
                {row.code ? ` (${row.code})` : ""}
                {row.state ? ` — ${row.state}` : ""}
              </span>
              {!row.is_active && <Badge variant="neutral">Inactive</Badge>}
            </li>
          ))}
          {rows.length === 0 && <li className="py-2 text-sm text-text-muted">None added yet.</li>}
        </ul>
      </CardContent>
    </Card>
  );
}
