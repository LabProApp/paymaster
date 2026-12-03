import Link from "next/link";
import { requireAdminUser } from "@/lib/auth/session";
import { getActiveCompany } from "@/lib/auth/company-context";
import { createClient } from "@/lib/supabase/server";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { formatDate } from "@/lib/utils";
import { maskMobile } from "@/lib/employees/mask";
import type { EmployeeStatus } from "@/lib/database.types";

const PAGE_SIZE = 20;

const STATUS_VARIANT: Record<EmployeeStatus, "success" | "warning" | "danger" | "neutral"> = {
  active: "success",
  on_leave: "warning",
  resigned: "neutral",
  terminated: "danger",
  separated: "neutral",
  inactive: "neutral",
};

export default async function EmployeesPage({
  searchParams,
}: {
  searchParams: Promise<{ q?: string; page?: string }>;
}) {
  const user = await requireAdminUser();
  const activeCompany = await getActiveCompany(user);
  const params = await searchParams;
  const page = Math.max(1, Number(params.page ?? "1") || 1);
  const query = params.q?.trim() ?? "";

  if (!activeCompany) {
    return <p className="text-sm text-text-muted">No active company selected.</p>;
  }

  const supabase = await createClient();
  let dbQuery = supabase
    .from("employees")
    .select(
      "id, employee_code, first_name, last_name, official_email, mobile, status, date_of_joining, departments(name), designations(name)",
      { count: "exact" },
    )
    .eq("company_id", activeCompany.companyId)
    .order("created_at", { ascending: false })
    .range((page - 1) * PAGE_SIZE, page * PAGE_SIZE - 1);

  if (query) {
    dbQuery = dbQuery.or(
      `first_name.ilike.%${query}%,last_name.ilike.%${query}%,employee_code.ilike.%${query}%`,
    );
  }

  const { data: employeeRows, count } = await dbQuery;
  // supabase-js infers joined single-row relations as arrays without a
  // Database generic; departments/designations are joined on their primary
  // key, so each is really a single object.
  const employees = (employeeRows ?? []) as unknown as Array<{
    id: string;
    employee_code: string;
    first_name: string;
    last_name: string | null;
    official_email: string | null;
    mobile: string | null;
    status: EmployeeStatus;
    date_of_joining: string;
    departments: { name: string } | null;
    designations: { name: string } | null;
  }>;
  const totalPages = Math.max(1, Math.ceil((count ?? 0) / PAGE_SIZE));

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <h1 className="text-xl font-semibold text-foreground">Employees</h1>
        <Button asChild>
          <Link href="/employees/new">Add employee</Link>
        </Button>
      </div>

      <form className="flex gap-2" action="/employees">
        <Input name="q" placeholder="Search by name or employee ID" defaultValue={query} className="max-w-sm" />
        <Button type="submit" variant="outline">
          Search
        </Button>
      </form>

      <Table>
        <TableHeader>
          <TableRow>
            <TableHead>Employee ID</TableHead>
            <TableHead>Name</TableHead>
            <TableHead>Department</TableHead>
            <TableHead>Designation</TableHead>
            <TableHead>Mobile</TableHead>
            <TableHead>Joined</TableHead>
            <TableHead>Status</TableHead>
          </TableRow>
        </TableHeader>
        <TableBody>
          {employees.map((e) => (
            <TableRow key={e.id}>
              <TableCell className="font-medium">
                <Link href={`/employees/${e.id}`} className="text-primary hover:underline">
                  {e.employee_code}
                </Link>
              </TableCell>
              <TableCell>
                {e.first_name} {e.last_name ?? ""}
              </TableCell>
              <TableCell>{e.departments?.name ?? "—"}</TableCell>
              <TableCell>{e.designations?.name ?? "—"}</TableCell>
              <TableCell>{maskMobile(e.mobile)}</TableCell>
              <TableCell>{formatDate(e.date_of_joining)}</TableCell>
              <TableCell>
                <Badge variant={STATUS_VARIANT[e.status as EmployeeStatus]}>{e.status.replace("_", " ")}</Badge>
              </TableCell>
            </TableRow>
          ))}
          {employees.length === 0 && (
            <TableRow>
              <TableCell colSpan={7} className="py-10 text-center text-text-muted">
                No employees found. Add your first employee to get started.
              </TableCell>
            </TableRow>
          )}
        </TableBody>
      </Table>

      <div className="flex items-center justify-between text-sm text-text-muted">
        <span>
          Page {page} of {totalPages} ({count ?? 0} employees)
        </span>
        <div className="flex gap-2">
          {page > 1 && (
            <Link href={`/employees?page=${page - 1}${query ? `&q=${encodeURIComponent(query)}` : ""}`}>
              <Button variant="outline" size="sm">
                Previous
              </Button>
            </Link>
          )}
          {page < totalPages && (
            <Link href={`/employees?page=${page + 1}${query ? `&q=${encodeURIComponent(query)}` : ""}`}>
              <Button variant="outline" size="sm">
                Next
              </Button>
            </Link>
          )}
        </div>
      </div>
    </div>
  );
}
