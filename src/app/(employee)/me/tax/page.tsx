import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";

export default function MyTaxSummaryPage() {
  return (
    <Card>
      <CardHeader>
        <CardTitle>My Tax Summary</CardTitle>
      </CardHeader>
      <CardContent className="text-sm text-text-muted">
        Annual tax estimation, old vs. new regime comparison, and TDS forecasts are built in Phase 3,
        after the year-specific tax rule engine is configured and reviewed.
      </CardContent>
    </Card>
  );
}
