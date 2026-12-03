import { redirect } from "next/navigation";
import { requireUser } from "@/lib/auth/session";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { CreateCompanyForm } from "./create-company-form";

export default async function NewCompanyPage() {
  const user = await requireUser();
  if (!user.isSuperAdmin) redirect("/dashboard");

  return (
    <div className="flex min-h-screen items-center justify-center bg-surface-muted px-4">
      <Card className="w-full max-w-md">
        <CardHeader>
          <CardTitle>Create a company</CardTitle>
        </CardHeader>
        <CardContent>
          <CreateCompanyForm />
        </CardContent>
      </Card>
    </div>
  );
}
