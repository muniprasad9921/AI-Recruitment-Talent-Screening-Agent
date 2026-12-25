"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { Bot, PanelLeftClose, PanelLeftOpen } from "lucide-react";
import { WORKSPACE_NAV_GROUPS } from "@/lib/navigation";
import { cn } from "@/lib/utils";
import { Badge } from "@/components/ui/badge";

interface SidebarNavProps {
  collapsed?: boolean;
  onToggleCollapse?: () => void;
  onNavigate?: () => void;
  showBrand?: boolean;
}

export function SidebarNav({
  collapsed = false,
  onToggleCollapse,
  onNavigate,
  showBrand = true,
}: SidebarNavProps) {
  const pathname = usePathname();

  return (
    <div className="flex h-full flex-col bg-card">
      {showBrand && (
        <div
          className={cn(
            "flex h-16 items-center border-b px-4",
            collapsed ? "justify-center px-2" : "justify-between"
          )}
        >
          <Link
            href="/"
            className="flex items-center gap-2.5 overflow-hidden"
            title="TalentFlow AI"
          >
            <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-primary text-primary-foreground shadow-sm">
              <Bot className="h-4 w-4" />
            </div>
            {!collapsed && (
              <div className="flex min-w-0 flex-col">
                <span className="truncate text-sm font-semibold leading-none tracking-tight text-foreground">
                  TalentFlow AI
                </span>
                <span className="mt-1 truncate text-[11px] text-muted-foreground">
                  Recruitment SaaS
                </span>
              </div>
            )}
          </Link>

          {!collapsed && onToggleCollapse && (
            <button
              type="button"
              onClick={onToggleCollapse}
              className="hidden rounded-md p-1.5 text-muted-foreground transition-colors hover:bg-muted hover:text-foreground lg:inline-flex"
              aria-label="Collapse sidebar"
              title="Collapse sidebar"
            >
              <PanelLeftClose className="h-4 w-4" />
            </button>
          )}
        </div>
      )}

      {collapsed && onToggleCollapse && (
        <div className="flex justify-center border-b py-2">
          <button
            type="button"
            onClick={onToggleCollapse}
            className="hidden rounded-md p-1.5 text-muted-foreground transition-colors hover:bg-muted hover:text-foreground lg:inline-flex"
            aria-label="Expand sidebar"
            title="Expand sidebar"
          >
            <PanelLeftOpen className="h-4 w-4" />
          </button>
        </div>
      )}

      <nav
        aria-label="Primary navigation"
        className="flex-1 space-y-5 overflow-y-auto px-2.5 py-4"
      >
        {WORKSPACE_NAV_GROUPS.map((group) => (
          <div key={group.heading} className="space-y-1">
            {!collapsed && (
              <p className="px-2.5 pb-0.5 text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
                {group.heading}
              </p>
            )}
            {group.items.map((item) => {
              const Icon = item.icon;
              const isActive =
                item.href === "/"
                  ? pathname === "/"
                  : pathname.startsWith(item.href);

              return (
                <Link
                  key={item.href}
                  href={item.href}
                  onClick={onNavigate}
                  title={collapsed ? item.label : undefined}
                  aria-current={isActive ? "page" : undefined}
                  className={cn(
                    "group flex items-center rounded-lg text-sm font-medium transition-colors",
                    collapsed
                      ? "justify-center p-2.5"
                      : "justify-between gap-2 px-2.5 py-2",
                    isActive
                      ? "bg-primary text-primary-foreground shadow-sm"
                      : "text-foreground/80 hover:bg-accent hover:text-accent-foreground"
                  )}
                >
                  <span
                    className={cn(
                      "flex min-w-0 items-center",
                      !collapsed && "gap-2.5"
                    )}
                  >
                    <Icon
                      className={cn(
                        "h-4 w-4 shrink-0",
                        isActive
                          ? "text-primary-foreground"
                          : "text-muted-foreground group-hover:text-accent-foreground"
                      )}
                    />
                    {!collapsed && <span className="truncate">{item.label}</span>}
                  </span>
                  {!collapsed && item.isAi && (
                    <Badge
                      variant={isActive ? "outline" : "ai"}
                      className={cn(
                        "px-1.5 py-0 text-[10px] font-semibold",
                        isActive &&
                          "border-primary-foreground/30 bg-primary-foreground/15 text-primary-foreground"
                      )}
                    >
                      AI
                    </Badge>
                  )}
                </Link>
              );
            })}
          </div>
        ))}
      </nav>

      {!collapsed && (
        <div className="border-t p-3">
          <div className="rounded-lg border bg-muted/40 px-3 py-2.5 text-xs">
            <div className="flex items-center justify-between gap-2">
              <span className="font-semibold text-foreground">Localhost UI</span>
              <Badge variant="warning" className="px-1.5 py-0 text-[10px]">
                Demo Mode
              </Badge>
            </div>
            <p className="mt-1 leading-relaxed text-muted-foreground">
              Interactive demo store. Backend AI &amp; DB connect next.
            </p>
          </div>
        </div>
      )}
    </div>
  );
}
