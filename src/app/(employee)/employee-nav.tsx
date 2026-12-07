"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { cn } from "@/lib/utils";
import { UserCircle, Receipt, Landmark, ClipboardList, Compass, ListChecks, LogOut } from "lucide-react";

const NAV = [
  { href: "/me", label: "My Profile", icon: UserCircle },
  { href: "/me/onboarding", label: "My Onboarding", icon: ListChecks },
  { href: "/me/payslips", label: "My Payslips", icon: Receipt },
  { href: "/me/tax", label: "My Tax Summary", icon: Landmark },
  { href: "/me/declarations", label: "Investment Declarations", icon: ClipboardList },
  { href: "/me/itr-planning", label: "ITR Planning", icon: Compass },
  { href: "/me/exit", label: "Resignation", icon: LogOut },
];

export function EmployeeNav({ collapsed }: { collapsed?: boolean }) {
  const pathname = usePathname();

  return (
    <nav className="flex-1 space-y-0.5 overflow-y-auto px-3 py-4">
      {NAV.map((item) => {
        const active = pathname === item.href || (item.href !== "/me" && pathname.startsWith(`${item.href}/`));
        const Icon = item.icon;
        return (
          <Link
            key={item.href}
            href={item.href}
            title={collapsed ? item.label : undefined}
            className={cn(
              "flex items-center gap-3 rounded-md px-3 py-2 text-sm font-medium transition-colors",
              collapsed && "justify-center px-2",
              active
                ? "bg-sidebar-active text-sidebar-text-active shadow-sm"
                : "text-sidebar-text hover:bg-sidebar-hover hover:text-sidebar-text-active",
            )}
          >
            <Icon className="h-[18px] w-[18px] shrink-0" />
            {!collapsed && <span className="truncate">{item.label}</span>}
          </Link>
        );
      })}
    </nav>
  );
}
