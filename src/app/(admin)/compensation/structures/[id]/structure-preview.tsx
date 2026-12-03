"use client";

import { useState, useTransition } from "react";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Button } from "@/components/ui/button";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { formatINR } from "@/lib/utils";
import { previewStructure, type PreviewResult } from "../actions";

export function StructurePreview({ templateId }: { templateId: string }) {
  const [ctc, setCtc] = useState("1200000");
  const [result, setResult] = useState<PreviewResult | null>(null);
  const [pending, startTransition] = useTransition();

  function runPreview() {
    const value = Number(ctc);
    if (!value || value <= 0) {
      setResult({ error: "Enter a valid annual CTC." });
      return;
    }
    startTransition(async () => {
      setResult(await previewStructure(templateId, value));
    });
  }

  return (
    <div className="space-y-4">
      <div className="flex items-end gap-2">
        <div className="space-y-1.5">
          <Label htmlFor="previewCtc">Annual CTC</Label>
          <Input id="previewCtc" type="number" value={ctc} onChange={(e) => setCtc(e.target.value)} className="w-48" />
        </div>
        <Button onClick={runPreview} disabled={pending} variant="outline">
          {pending ? "Calculating…" : "Preview"}
        </Button>
      </div>

      {result?.error && <p className="rounded-md bg-danger-bg px-3 py-2 text-sm text-danger">{result.error}</p>}

      {result?.breakdown && (
        <div className="space-y-3">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Component</TableHead>
                <TableHead>Monthly</TableHead>
                <TableHead>Annual</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {result.breakdown.map((c) => (
                <TableRow key={c.code}>
                  <TableCell>{c.name}</TableCell>
                  <TableCell>{formatINR(c.monthly)}</TableCell>
                  <TableCell>{formatINR(c.annual)}</TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
          <div className="grid grid-cols-3 gap-4 text-sm">
            <div>
              <p className="text-text-muted">Annual gross</p>
              <p className="font-semibold">{formatINR(result.annualGross ?? 0)}</p>
            </div>
            <div>
              <p className="text-text-muted">Annual take-home (est.)</p>
              <p className="font-semibold">{formatINR(result.annualTakeHome ?? 0)}</p>
            </div>
            <div>
              <p className="text-text-muted">Employer contributions</p>
              <p className="font-semibold">{formatINR(result.annualEmployerContributions ?? 0)}</p>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
