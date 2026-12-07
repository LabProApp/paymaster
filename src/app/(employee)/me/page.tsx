import Link from "next/link";
import { requireUser } from "@/lib/auth/session";
import { createClient } from "@/lib/supabase/server";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { formatDate } from "@/lib/utils";
import { Receipt, Landmark, ClipboardList, Compass, ListChecks } from "lucide-react";

const QUICK_LINKS = [
  { href: "/me/onboarding", label: "My Onboarding", description: "Track your onboarding checklist.", icon: ListChecks },
  { href: "/me/payslips", label: "My Payslips", description: "View and download your payslips.", icon: Receipt },
  { href: "/me/tax", label: "My Tax Summary", description: "Old vs. new regime estimate and TDS so far.", icon: Landmark },
  { href: "/me/declarations", label: "Investment Declarations", description: "Declare HRA, 80C, 80D, and other sections.", icon: ClipboardList },
  { href: "/me/itr-planning", label: "ITR Planning", description: "Indicative ITR form guidance.", icon: Compass },
];

export default async function MyProfilePage() {
  const user = await requireUser();
  const supabase = await createClient();

  const { data: employee } = await supabase
    .from("employees")
    .select("*, companies(display_name), departments(name), designations(name), locations(name)")
    .eq("user_id", user.id)
    .maybeSingle();

  if (!employee) {
    return (
      <Card>
        <CardHeader>
          <CardTitle>No employee record linked yet</CardTitle>
        </CardHeader>
        <CardContent className="text-sm text-text-muted">
          Your account isn&apos;t linked to an employee record in any company yet. If you were expecting
          access, ask your HR or payroll admin to confirm your invitation.
        </CardContent>
      </Card>
    );
  }

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-xl font-semibold text-foreground">
          {employee.first_name} {employee.last_name ?? ""}
        </h1>
        <p className="text-sm text-text-muted">
          {employee.companies?.display_name} · {employee.designations?.name ?? "—"}
        </p>
      </div>

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
        <Card>
          <CardHeader className="pb-1">
            <CardTitle className="text-sm text-text-muted">Department</CardTitle>
          </CardHeader>
          <CardContent>{employee.departments?.name ?? "—"}</CardContent>
        </Card>
        <Card>
          <CardHeader className="pb-1">
            <CardTitle className="text-sm text-text-muted">Location</CardTitle>
          </CardHeader>
          <CardContent>{employee.locations?.name ?? "—"}</CardContent>
        </Card>
        <Card>
          <CardHeader className="pb-1">
            <CardTitle className="text-sm text-text-muted">Date of joining</CardTitle>
          </CardHeader>
          <CardContent>{formatDate(employee.date_of_joining)}</CardContent>
        </Card>
      </div>

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
        {QUICK_LINKS.map((link) => {
          const Icon = link.icon;
          return (
            <Link key={link.href} href={link.href}>
              <Card className="h-full transition-colors hover:bg-sidebar-hover">
                <CardHeader className="flex-row items-center gap-3 space-y-0 pb-1">
                  <Icon className="h-5 w-5 shrink-0 text-text-muted" />
                  <CardTitle className="text-sm">{link.label}</CardTitle>
                </CardHeader>
                <CardContent className="text-sm text-text-muted">{link.description}</CardContent>
              </Card>
            </Link>
          );
        })}
      </div>
    </div>
  );
}
