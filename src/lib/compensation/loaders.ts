import "server-only";
import type { SupabaseClient } from "@supabase/supabase-js";
import type { ComponentDefinition, TemplateComponent } from "@/lib/payroll/calculation";

interface SalaryComponentRow {
  id: string;
  code: string;
  name: string;
  category: ComponentDefinition["category"];
  calc_type: ComponentDefinition["calcType"];
  percentage_base: ComponentDefinition["percentageBase"];
  percentage_base_component_id: string | null;
  percentage_value: number | string | null;
  min_amount: number | string | null;
  max_amount: number | string | null;
  included_in_gross: boolean;
  included_in_ctc: boolean;
  included_in_take_home: boolean;
  proratable: boolean;
  is_taxable: boolean;
}

interface TemplateComponentRow {
  override_percentage_value: number | string | null;
  override_fixed_amount: number | string | null;
  is_balancing_component: boolean;
  salary_components: SalaryComponentRow;
}

function toComponentDefinition(row: SalaryComponentRow): ComponentDefinition {
  return {
    id: row.id,
    code: row.code,
    name: row.name,
    category: row.category,
    calcType: row.calc_type,
    percentageBase: row.percentage_base,
    percentageBaseComponentId: row.percentage_base_component_id,
    percentageValue: row.percentage_value === null ? null : Number(row.percentage_value),
    minAmount: row.min_amount === null ? null : Number(row.min_amount),
    maxAmount: row.max_amount === null ? null : Number(row.max_amount),
    includedInGross: row.included_in_gross,
    includedInCtc: row.included_in_ctc,
    includedInTakeHome: row.included_in_take_home,
    proratable: row.proratable,
    isTaxable: row.is_taxable,
  };
}

/** Loads a structure template's components in the shape the calculation engine expects. */
export async function loadTemplateComponents(
  supabase: SupabaseClient,
  templateId: string,
): Promise<TemplateComponent[]> {
  const { data, error } = await supabase
    .from("salary_structure_template_components")
    .select("override_percentage_value, override_fixed_amount, is_balancing_component, salary_components(*)")
    .eq("template_id", templateId);

  if (error) throw new Error(`Could not load template components: ${error.message}`);

  // supabase-js infers the joined relation as an array without a Database
  // generic; salary_components is joined on its primary key.
  const rows = (data ?? []) as unknown as TemplateComponentRow[];

  return rows.map((row) => ({
    component: toComponentDefinition(row.salary_components),
    overridePercentageValue: row.override_percentage_value === null ? null : Number(row.override_percentage_value),
    overrideFixedAmount: row.override_fixed_amount === null ? null : Number(row.override_fixed_amount),
    isBalancingComponent: row.is_balancing_component,
  }));
}
