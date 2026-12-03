import { requireAdminUser } from "@/lib/auth/session";
import { getActiveCompany } from "@/lib/auth/company-context";
import { createClient } from "@/lib/supabase/server";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { InviteUserForm } from "./invite-user-form";

export default async function UsersPage() {
  const user = await requireAdminUser();
  const activeCompany = await getActiveCompany(user);
  if (!activeCompany) return <p className="text-sm text-text-muted">No active company selected.</p>;

  const supabase = await createClient();
  const { data: membershipRows } = await supabase
    .from("company_memberships")
    .select("id, status, invited_at, accepted_at, user_profiles(full_name, email), roles(name)")
    .eq("company_id", activeCompany.companyId)
    .order("invited_at", { ascending: false });

  // supabase-js infers joined single-row relations as arrays without a
  // Database generic; these joins are on a primary key, so each is really a
  // single object.
  const memberships = (membershipRows ?? []) as unknown as Array<{
    id: string;
    status: string;
    invited_at: string;
    accepted_at: string | null;
    user_profiles: { full_name: string; email: string } | null;
    roles: { name: string } | null;
  }>;

  return (
    <div className="mx-auto max-w-3xl space-y-6">
      <h1 className="text-xl font-semibold text-foreground">Users &amp; roles</h1>

      <Card>
        <CardHeader>
          <CardTitle>Invite a user</CardTitle>
        </CardHeader>
        <CardContent>
          <InviteUserForm />
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>Company users</CardTitle>
        </CardHeader>
        <CardContent className="p-0">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Name</TableHead>
                <TableHead>Email</TableHead>
                <TableHead>Role</TableHead>
                <TableHead>Status</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {memberships.map((m) => (
                <TableRow key={m.id}>
                  <TableCell>{m.user_profiles?.full_name}</TableCell>
                  <TableCell>{m.user_profiles?.email}</TableCell>
                  <TableCell>{m.roles?.name}</TableCell>
                  <TableCell>
                    <Badge variant={m.status === "active" ? "success" : m.status === "invited" ? "warning" : "neutral"}>
                      {m.status}
                    </Badge>
                  </TableCell>
                </TableRow>
              ))}
              {memberships.length === 0 && (
                <TableRow>
                  <TableCell colSpan={4} className="py-8 text-center text-text-muted">
                    No users yet.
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
