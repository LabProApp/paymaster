import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";

export default function MyDeclarationsPage() {
  return (
    <Card>
      <CardHeader>
        <CardTitle>Investment Declarations</CardTitle>
      </CardHeader>
      <CardContent className="text-sm text-text-muted">
        Investment declarations, proof submission, and approval tracking are built in Phase 3.
      </CardContent>
    </Card>
  );
}
