import { notFound } from "next/navigation";
import { requireAdminUser } from "@/lib/auth/session";
import { getActiveCompany } from "@/lib/auth/company-context";
import { createClient } from "@/lib/supabase/server";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { addTemplateComponent, removeTemplateComponent } from "../actions";
import { StructurePreview } from "./structure-preview";

export default async function StructureDetailPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const user = await requireAdminUser();
  const activeCompany = await getActiveCompany(user);
  if (!activeCompany) return <p className="text-sm text-text-muted">No active company selected.</p>;

  const supabase = await createClient();
  const { data: template } = await supabase
    .from("salary_structure_templates")
    .select("*")
    .eq("id", id)
    .eq("company_id", activeCompany.companyId)
    .single();
  if (!template) notFound();

  const [{ data: allComponents }, { data: templateComponents }] = await Promise.all([
    supabase
      .from("salary_components")
      .select("*")
      .eq("company_id", activeCompany.companyId)
      .eq("is_active", true)
      .order("display_order"),
    supabase
      .from("salary_structure_template_components")
      .select("*, salary_components(code, name, category, calc_type, percentage_base, percentage_value)")
      .eq("template_id", id),
  ]);

  const usedIds = new Set((templateComponents ?? []).map((tc) => tc.component_id));
  const availableComponents = (allComponents ?? []).filter((c) => !usedIds.has(c.id));
  const addComponentAction = addTemplateComponent.bind(null, id);

  return (
    <div className="mx-auto max-w-4xl space-y-6">
      <div>
        <h1 className="text-xl font-semibold text-foreground">{template.name}</h1>
        {template.description && <p className="text-sm text-text-muted">{template.description}</p>}
      </div>

      <Card>
        <CardHeader>
          <CardTitle>Components in this structure</CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          <ul className="divide-y divide-border">
            {(templateComponents ?? []).map((tc) => (
              <li key={tc.component_id} className="flex items-center justify-between py-2 text-sm">
                <span>
                  <span className="font-medium">{tc.salary_components?.name}</span>{" "}
                  <span className="text-text-muted">
                    (
                    {tc.salary_components?.calc_type === "percentage"
                      ? `${tc.override_percentage_value ?? tc.salary_components?.percentage_value}% of ${tc.salary_components?.percentage_base}`
                      : tc.salary_components?.calc_type === "formula_balance"
                        ? "balances CTC"
                        : `fixed ₹${tc.override_fixed_amount ?? "—"}`}
                    )
                  </span>
                  {tc.is_balancing_component && <span className="ml-2 text-xs text-primary">Balancing</span>}
                </span>
                <form action={removeTemplateComponent.bind(null, id, tc.component_id)}>
                  <Button type="submit" variant="ghost" size="sm">
                    Remove
                  </Button>
                </form>
              </li>
            ))}
            {(templateComponents ?? []).length === 0 && (
              <li className="py-4 text-center text-sm text-text-muted">No components added yet.</li>
            )}
          </ul>

          {availableComponents.length > 0 && (
            <form action={addComponentAction} className="flex flex-wrap items-end gap-2 border-t border-border pt-4">
              <div className="space-y-1">
                <label className="text-xs text-text-muted">Component</label>
                <select
                  name="componentId"
                  required
                  className="h-9 rounded-md border border-border bg-white px-2 text-sm"
                >
                  {availableComponents.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.name}
                    </option>
                  ))}
                </select>
              </div>
              <div className="space-y-1">
                <label className="text-xs text-text-muted">Override fixed amount (annual)</label>
                <input
                  name="overrideFixedAmount"
                  type="number"
                  step="0.01"
                  className="h-9 w-40 rounded-md border border-border bg-white px-2 text-sm"
                />
              </div>
              <div className="space-y-1">
                <label className="text-xs text-text-muted">Override percentage</label>
                <input
                  name="overridePercentageValue"
                  type="number"
                  step="0.01"
                  className="h-9 w-32 rounded-md border border-border bg-white px-2 text-sm"
                />
              </div>
              <label className="flex items-center gap-2 pb-2 text-sm">
                <input type="checkbox" name="isBalancingComponent" /> Balancing component
              </label>
              <Button type="submit" size="sm">
                Add
              </Button>
            </form>
          )}
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>Preview</CardTitle>
        </CardHeader>
        <CardContent>
          <StructurePreview templateId={id} />
        </CardContent>
      </Card>
    </div>
  );
}
