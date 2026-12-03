import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";

export default function MyPayslipsPage() {
  return (
    <Card>
      <CardHeader>
        <CardTitle>My Payslips</CardTitle>
      </CardHeader>
      <CardContent className="text-sm text-text-muted">
        Payslip generation is built in Phase 2, after monthly payroll processing exists.
      </CardContent>
    </Card>
  );
}
