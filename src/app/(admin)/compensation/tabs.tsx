import Link from "next/link";
import { cn } from "@/lib/utils";

const TABS = [
  { key: "components", label: "Components", href: "/compensation/components" },
  { key: "structures", label: "Salary Structures", href: "/compensation/structures" },
] as const;

export function CompensationTabs({ active }: { active: (typeof TABS)[number]["key"] }) {
  return (
    <div className="flex gap-1 border-b border-border">
      {TABS.map((tab) => (
        <Link
          key={tab.key}
          href={tab.href}
          className={cn(
            "border-b-2 px-4 py-2 text-sm font-medium",
            tab.key === active
              ? "border-primary text-primary"
              : "border-transparent text-text-muted hover:text-foreground",
          )}
        >
          {tab.label}
        </Link>
      ))}
    </div>
  );
}
