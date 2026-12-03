import { requireAdminUser } from "@/lib/auth/session";
import { getActiveCompany } from "@/lib/auth/company-context";
import { createClient } from "@/lib/supabase/server";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Button } from "@/components/ui/button";
import { formatINR } from "@/lib/utils";
import { seedDefaultComponents, deactivateComponent } from "./actions";
import { NewComponentForm } from "./new-component-form";
import { CompensationTabs } from "../tabs";

export default async function SalaryComponentsPage() {
  const user = await requireAdminUser();
  const activeCompany = await getActiveCompany(user);
  if (!activeCompany) return <p className="text-sm text-text-muted">No active company selected.</p>;

  const supabase = await createClient();
  const { data: components } = await supabase
    .from("salary_components")
    .select("*")
    .eq("company_id", activeCompany.companyId)
    .order("display_order")
    .order("name");

  return (
    <div className="mx-auto max-w-4xl space-y-6">
      <h1 className="text-xl font-semibold text-foreground">Compensation</h1>
      <CompensationTabs active="components" />

      {(components ?? []).length === 0 && (
        <Card>
          <CardContent className="flex items-center justify-between py-6">
            <p className="text-sm text-text-muted">
              No salary components yet. Start from a common Indian set (Basic, HRA, Special Allowance,
              employee/employer PF) and edit from there, or add your own below.
            </p>
            <form action={seedDefaultComponents}>
              <Button type="submit" variant="outline">
                Load default set
              </Button>
            </form>
          </CardContent>
        </Card>
      )}

      <Card>
        <CardHeader>
          <CardTitle>Add a component</CardTitle>
        </CardHeader>
        <CardContent>
          <NewComponentForm />
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>Component catalog</CardTitle>
        </CardHeader>
        <CardContent className="p-0">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Code</TableHead>
                <TableHead>Name</TableHead>
                <TableHead>Category</TableHead>
                <TableHead>Calculation</TableHead>
                <TableHead>Taxable</TableHead>
                <TableHead></TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {(components ?? []).map((c) => (
                <TableRow key={c.id}>
                  <TableCell className="font-mono text-xs">{c.code}</TableCell>
                  <TableCell>{c.name}</TableCell>
                  <TableCell>
                    <Badge variant="neutral">{c.category.replace("_", " ")}</Badge>
                  </TableCell>
                  <TableCell className="text-sm text-text-muted">
                    {c.calc_type === "percentage" && `${c.percentage_value}% of ${c.percentage_base}`}
                    {c.calc_type === "fixed_amount" && "Fixed amount"}
                    {c.calc_type === "formula_balance" && "Balances CTC"}
                    {c.max_amount ? ` (max ${formatINR(c.max_amount)}/yr)` : ""}
                  </TableCell>
                  <TableCell>{c.is_taxable ? "Yes" : "No"}</TableCell>
                  <TableCell>
                    {c.is_active ? (
                      <form action={deactivateComponent.bind(null, c.id)}>
                        <Button type="submit" variant="ghost" size="sm">
                          Deactivate
                        </Button>
                      </form>
                    ) : (
                      <Badge variant="neutral">Inactive</Badge>
                    )}
                  </TableCell>
                </TableRow>
              ))}
              {(components ?? []).length === 0 && (
                <TableRow>
                  <TableCell colSpan={6} className="py-8 text-center text-text-muted">
                    No components yet.
                  </TableCell>
                </TableRow>
              )}
            </TableBody>
          </Table>
        </CardContent>
      </Card>
    </div>
  );
}
