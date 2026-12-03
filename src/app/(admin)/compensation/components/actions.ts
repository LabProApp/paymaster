"use server";

import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";
import { requireAdminUser } from "@/lib/auth/session";
import { getActiveCompany } from "@/lib/auth/company-context";
import { DEFAULT_COMPONENTS } from "@/lib/compensation/default-components";

export interface ComponentFormState {
  error?: string;
}

async function assertCanManage() {
  const user = await requireAdminUser();
  const activeCompany = await getActiveCompany(user);
  if (!activeCompany) throw new Error("No active company selected.");
  return { user, activeCompany };
}

export async function createComponent(_prevState: ComponentFormState, formData: FormData): Promise<ComponentFormState> {
  const { activeCompany } = await assertCanManage();

  const code = String(formData.get("code") ?? "").trim().toUpperCase().replace(/\s+/g, "_");
  const name = String(formData.get("name") ?? "").trim();
  const category = String(formData.get("category") ?? "");
  const calcType = String(formData.get("calcType") ?? "fixed_amount");
  const percentageBase = String(formData.get("percentageBase") ?? "");
  const percentageValue = formData.get("percentageValue");
  const maxAmount = formData.get("maxAmount");

  if (!code || !name || !category) return { error: "Code, name, and category are required." };
  if (calcType === "percentage" && (!percentageBase || !percentageValue)) {
    return { error: "Percentage-based components need a base and a percentage value." };
  }

  const supabase = await createClient();
  const { error } = await supabase.from("salary_components").insert({
    company_id: activeCompany.companyId,
    code,
    name,
    category: category as never,
    calc_type: calcType as never,
    percentage_base: calcType === "percentage" ? (percentageBase as never) : null,
    percentage_value: calcType === "percentage" ? Number(percentageValue) : null,
    max_amount: maxAmount ? Number(maxAmount) : null,
    included_in_gross: formData.get("includedInGross") === "on",
    included_in_ctc: formData.get("includedInCtc") === "on",
    included_in_take_home: formData.get("includedInTakeHome") === "on",
    proratable: formData.get("proratable") === "on",
    is_taxable: formData.get("isTaxable") === "on",
  });

  if (error) {
    if (error.code === "23505") return { error: "A component with this code already exists." };
    return { error: "Could not create the component." };
  }

  revalidatePath("/compensation/components");
  return {};
}

export async function seedDefaultComponents() {
  const { activeCompany } = await assertCanManage();
  const supabase = await createClient();

  const { count } = await supabase
    .from("salary_components")
    .select("id", { count: "exact", head: true })
    .eq("company_id", activeCompany.companyId);
  if (count && count > 0) return; // never overwrite an existing catalog

  await supabase.from("salary_components").insert(
    DEFAULT_COMPONENTS.map((c) => ({
      company_id: activeCompany.companyId,
      code: c.code,
      name: c.name,
      category: c.category as never,
      calc_type: c.calcType as never,
      percentage_base: (c.percentageBase ?? null) as never,
      percentage_value: c.percentageValue ?? null,
      max_amount: c.maxAmount ?? null,
      included_in_gross: c.includedInGross,
      included_in_ctc: c.includedInCtc,
      included_in_take_home: c.includedInTakeHome,
      proratable: c.proratable,
      is_taxable: c.isTaxable,
      display_order: c.displayOrder,
    })),
  );

  revalidatePath("/compensation/components");
}

export async function deactivateComponent(componentId: string) {
  const { activeCompany } = await assertCanManage();
  const supabase = await createClient();
  await supabase
    .from("salary_components")
    .update({ is_active: false })
    .eq("id", componentId)
    .eq("company_id", activeCompany.companyId);
  revalidatePath("/compensation/components");
}
