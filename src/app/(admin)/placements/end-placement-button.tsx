"use client";

import { useTransition } from "react";
import { Button } from "@/components/ui/button";
import { endPlacement } from "./actions";

export function EndPlacementButton({ placementId }: { placementId: string }) {
  const [pending, startTransition] = useTransition();

  return (
    <Button
      size="sm"
      variant="outline"
      disabled={pending}
      onClick={() => startTransition(() => endPlacement(placementId, new Date().toISOString().slice(0, 10)))}
    >
      End placement
    </Button>
  );
}
