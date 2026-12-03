"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { cn } from "@/lib/utils";
import type { RoleCode } from "@/lib/database.types";
import {
  LayoutDashboard,
  Users,
  Building2,
  Settings,
  ShieldCheck,
  Wallet,
  Calculator,
  FileSpreadsheet,
  ScrollText,
  ClipboardCheck,
} from "lucide-react";

interface NavItem {
  href: string;
  label: string;
  icon: typeof LayoutDashboard;
  roles?: RoleCode[];
}

const NAV_ITEMS: NavItem[] = [
  { href: "/dashboard", label: "Dashboard", icon: LayoutDashboard },
  { href: "/employees", label: "Employees", icon: Users, roles: ["company_admin", "hr_user", "payroll_admin"] },
  { href: "/organization", label: "Organization", icon: Building2, roles: ["company_admin", "hr_user"] },
  { href: "/compensation/components", label: "Compensation", icon: Wallet, roles: ["company_admin", "payroll_admin"] },
  { href: "/payroll", label: "Payroll", icon: Calculator, roles: ["company_admin", "payroll_admin", "approver"] },
  { href: "/declarations", label: "Declarations", icon: ClipboardCheck, roles: ["company_admin", "payroll_admin", "approver"] },
  { href: "/tax-config", label: "Tax Configuration", icon: ScrollText, roles: ["company_admin"] },
  { href: "/reports", label: "Reports", icon: FileSpreadsheet, roles: ["company_admin", "payroll_admin"] },
  { href: "/audit-log", label: "Audit Log", icon: ScrollText, roles: ["company_admin"] },
  { href: "/users", label: "Users & Roles", icon: ShieldCheck, roles: ["company_admin"] },
  { href: "/company-settings", label: "Company Settings", icon: Settings, roles: ["company_admin"] },
];

export function AdminNav({ roleCode }: { roleCode?: RoleCode }) {
  const pathname = usePathname();

  const items = NAV_ITEMS.filter((item) => !item.roles || !roleCode || item.roles.includes(roleCode));

  return (
    <nav className="flex-1 space-y-1 p-3">
      {items.map((item) => {
        const active = pathname === item.href || pathname.startsWith(`${item.href}/`);
        const Icon = item.icon;
        return (
          <Link
            key={item.href}
            href={item.href}
            className={cn(
              "flex items-center gap-2 rounded-md px-3 py-2 text-sm font-medium",
              active ? "bg-primary-light text-primary-dark" : "text-text-muted hover:bg-surface-muted",
            )}
          >
            <Icon className="h-4 w-4" />
            {item.label}
          </Link>
        );
      })}
    </nav>
  );
}
