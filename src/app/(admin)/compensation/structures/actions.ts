"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { requireAdminUser } from "@/lib/auth/session";
import { getActiveCompany } from "@/lib/auth/company-context";
import { loadTemplateComponents } from "@/lib/compensation/loaders";
import { resolveSalaryStructure, SalaryStructureError } from "@/lib/payroll/calculation";

export interface TemplateFormState {
  error?: string;
}

async function assertCanManage() {
  const user = await requireAdminUser();
  const activeCompany = await getActiveCompany(user);
  if (!activeCompany) throw new Error("No active company selected.");
  return { user, activeCompany };
}

export async function createTemplate(_prevState: TemplateFormState, formData: FormData): Promise<TemplateFormState> {
  const { activeCompany } = await assertCanManage();
  const name = String(formData.get("name") ?? "").trim();
  if (!name) return { error: "Name is required." };

  const supabase = await createClient();
  const { data, error } = await supabase
    .from("salary_structure_templates")
    .insert({ company_id: activeCompany.companyId, name, description: String(formData.get("description") ?? "") || null })
    .select("id")
    .single();

  if (error) {
    if (error.code === "23505") return { error: "A structure with this name already exists." };
    return { error: "Could not create the structure." };
  }

  revalidatePath("/compensation/structures");
  redirect(`/compensation/structures/${data.id}`);
}

export async function addTemplateComponent(templateId: string, formData: FormData) {
  await assertCanManage();
  const supabase = await createClient();

  const componentId = String(formData.get("componentId") ?? "");
  const isBalancing = formData.get("isBalancingComponent") === "on";
  const overrideFixedAmount = formData.get("overrideFixedAmount");
  const overridePercentageValue = formData.get("overridePercentageValue");

  if (!componentId) return;

  if (isBalancing) {
    // Enforce at most one balancing component per template.
    await supabase
      .from("salary_structure_template_components")
      .update({ is_balancing_component: false })
      .eq("template_id", templateId);
  }

  await supabase.from("salary_structure_template_components").upsert(
    {
      template_id: templateId,
      component_id: componentId,
      is_balancing_component: isBalancing,
      override_fixed_amount: overrideFixedAmount ? Number(overrideFixedAmount) : null,
      override_percentage_value: overridePercentageValue ? Number(overridePercentageValue) : null,
    },
    { onConflict: "template_id,component_id" },
  );

  revalidatePath(`/compensation/structures/${templateId}`);
}

export async function removeTemplateComponent(templateId: string, componentId: string) {
  await assertCanManage();
  const supabase = await createClient();
  await supabase
    .from("salary_structure_template_components")
    .delete()
    .eq("template_id", templateId)
    .eq("component_id", componentId);
  revalidatePath(`/compensation/structures/${templateId}`);
}

export interface PreviewResult {
  error?: string;
  breakdown?: Array<{ code: string; name: string; category: string; monthly: number; annual: number }>;
  annualGross?: number;
  annualTakeHome?: number;
  annualEmployerContributions?: number;
}

export async function previewStructure(templateId: string, annualCtc: number): Promise<PreviewResult> {
  await assertCanManage();
  const supabase = await createClient();

  try {
    const templateComponents = await loadTemplateComponents(supabase, templateId);
    if (templateComponents.length === 0) return { error: "Add at least one component to preview." };

    const result = resolveSalaryStructure(annualCtc, templateComponents);
    return {
      breakdown: result.components.map((c) => ({
        code: c.code,
        name: c.name,
        category: c.category,
        monthly: c.annualAmount.dividedBy(12).toDecimalPlaces(2).toNumber(),
        annual: c.annualAmount.toDecimalPlaces(2).toNumber(),
      })),
      annualGross: result.annualGross.toDecimalPlaces(2).toNumber(),
      annualTakeHome: result.annualTakeHome.toDecimalPlaces(2).toNumber(),
      annualEmployerContributions: result.annualEmployerContributions.toDecimalPlaces(2).toNumber(),
    };
  } catch (err) {
    if (err instanceof SalaryStructureError) return { error: err.message };
    return { error: "Could not compute a preview for this structure." };
  }
}
