"use client";

import { PanelLeftClose, PanelLeftOpen } from "lucide-react";
import { cn } from "@/lib/utils";
import type { RoleCode } from "@/lib/database.types";
import { usePersistedBoolean } from "@/lib/use-persisted-boolean";
import { AdminNav } from "./admin-nav";

const STORAGE_KEY = "pm_sidebar_collapsed";

export function Sidebar({ roleCode }: { roleCode?: RoleCode }) {
  const [collapsed, setCollapsed] = usePersistedBoolean(STORAGE_KEY);

  function toggle() {
    setCollapsed(!collapsed);
  }

  return (
    <aside
      className={cn(
        "flex shrink-0 flex-col bg-sidebar transition-[width] duration-200 ease-in-out",
        collapsed ? "w-[72px]" : "w-64",
      )}
    >
      <div className="flex h-14 items-center justify-between gap-2 border-b border-sidebar-border px-4">
        {!collapsed && (
          <div className="min-w-0">
            <span className="block truncate text-lg font-semibold text-white">PayMaster</span>
            <p className="text-[11px] text-sidebar-text/70">Admin Portal</p>
          </div>
        )}
        <button
          type="button"
          onClick={toggle}
          aria-label={collapsed ? "Expand sidebar" : "Collapse sidebar"}
          className="flex h-8 w-8 shrink-0 items-center justify-center rounded-md text-sidebar-text hover:bg-sidebar-hover hover:text-white"
        >
          {collapsed ? <PanelLeftOpen className="h-4 w-4" /> : <PanelLeftClose className="h-4 w-4" />}
        </button>
      </div>
      <AdminNav roleCode={roleCode} collapsed={collapsed} />
      {!collapsed && (
        <div className="border-t border-sidebar-border px-4 py-3 text-[11px] text-sidebar-text/60">
          PayMaster v1.0 — Demo
        </div>
      )}
    </aside>
  );
}
