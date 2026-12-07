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
  FileClock,
  UserPlus,
  UserMinus,
  Briefcase,
} from "lucide-react";

interface NavItem {
  href: string;
  label: string;
  icon: typeof LayoutDashboard;
  roles?: RoleCode[];
}

interface NavSection {
  heading: string;
  items: NavItem[];
}

const NAV_SECTIONS: NavSection[] = [
  {
    heading: "Overview",
    items: [{ href: "/dashboard", label: "Dashboard", icon: LayoutDashboard }],
  },
  {
    heading: "Workforce",
    items: [
      { href: "/employees", label: "Employees", icon: Users, roles: ["company_admin", "hr_user", "payroll_admin"] },
      { href: "/organization", label: "Organization", icon: Building2, roles: ["company_admin", "hr_user"] },
      { href: "/onboarding", label: "Onboarding", icon: UserPlus, roles: ["company_admin", "hr_user"] },
      { href: "/offboarding", label: "Offboarding", icon: UserMinus, roles: ["company_admin", "hr_user", "payroll_admin"] },
      { href: "/placements", label: "Client Placements", icon: Briefcase, roles: ["company_admin", "hr_user"] },
    ],
  },
  {
    heading: "Payroll",
    items: [
      { href: "/compensation/components", label: "Compensation", icon: Wallet, roles: ["company_admin", "payroll_admin"] },
      { href: "/payroll", label: "Payroll Runs", icon: Calculator, roles: ["company_admin", "payroll_admin", "approver"] },
    ],
  },
  {
    heading: "Tax & Compliance",
    items: [
      { href: "/declarations", label: "Declarations", icon: ClipboardCheck, roles: ["company_admin", "payroll_admin", "approver"] },
      { href: "/tax-config", label: "Tax Configuration", icon: ScrollText, roles: ["company_admin"] },
    ],
  },
  {
    heading: "Insights",
    items: [
      { href: "/reports", label: "Reports", icon: FileSpreadsheet, roles: ["company_admin", "payroll_admin"] },
      { href: "/audit-log", label: "Audit Log", icon: FileClock, roles: ["company_admin"] },
    ],
  },
  {
    heading: "Administration",
    items: [
      { href: "/users", label: "Users & Roles", icon: ShieldCheck, roles: ["company_admin"] },
      { href: "/company-settings", label: "Company Settings", icon: Settings, roles: ["company_admin"] },
    ],
  },
];

export function AdminNav({ roleCode, collapsed }: { roleCode?: RoleCode; collapsed?: boolean }) {
  const pathname = usePathname();

  return (
    <nav className="flex-1 space-y-5 overflow-y-auto px-3 py-4">
      {NAV_SECTIONS.map((section) => {
        const items = section.items.filter((item) => !item.roles || !roleCode || item.roles.includes(roleCode));
        if (items.length === 0) return null;

        return (
          <div key={section.heading}>
            {!collapsed && (
              <p className="mb-1.5 px-3 text-[11px] font-semibold uppercase tracking-wider text-sidebar-text/60">
                {section.heading}
              </p>
            )}
            <div className="space-y-0.5">
              {items.map((item) => {
                const active = pathname === item.href || pathname.startsWith(`${item.href}/`);
                const Icon = item.icon;
                return (
                  <Link
                    key={item.href}
                    href={item.href}
                    title={collapsed ? item.label : undefined}
                    className={cn(
                      "group flex items-center gap-3 rounded-md px-3 py-2 text-sm font-medium transition-colors",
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
            </div>
          </div>
        );
      })}
    </nav>
  );
}
