import Link from "next/link";
import { requireAdminUser } from "@/lib/auth/session";
import { getActiveCompany } from "@/lib/auth/company-context";
import { createClient } from "@/lib/supabase/server";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { CompensationTabs } from "../tabs";
import { NewTemplateForm } from "./new-template-form";

export default async function SalaryStructuresPage() {
  const user = await requireAdminUser();
  const activeCompany = await getActiveCompany(user);
  if (!activeCompany) return <p className="text-sm text-text-muted">No active company selected.</p>;

  const supabase = await createClient();
  const { data: templates } = await supabase
    .from("salary_structure_templates")
    .select("id, name, description, is_active")
    .eq("company_id", activeCompany.companyId)
    .order("name");

  return (
    <div className="mx-auto max-w-3xl space-y-6">
      <h1 className="text-xl font-semibold text-foreground">Compensation</h1>
      <CompensationTabs active="structures" />

      <Card>
        <CardHeader>
          <CardTitle>Create a salary structure</CardTitle>
        </CardHeader>
        <CardContent>
          <NewTemplateForm />
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>Structures</CardTitle>
        </CardHeader>
        <CardContent>
          <ul className="divide-y divide-border">
            {(templates ?? []).map((t) => (
              <li key={t.id} className="flex items-center justify-between py-3">
                <div>
                  <Link href={`/compensation/structures/${t.id}`} className="font-medium text-primary hover:underline">
                    {t.name}
                  </Link>
                  {t.description && <p className="text-sm text-text-muted">{t.description}</p>}
                </div>
              </li>
            ))}
            {(templates ?? []).length === 0 && (
              <li className="py-6 text-center text-sm text-text-muted">No structures yet.</li>
            )}
          </ul>
        </CardContent>
      </Card>
    </div>
  );
}
