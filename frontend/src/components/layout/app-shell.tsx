"use client";

import * as React from "react";
import { SidebarNav } from "@/components/layout/sidebar-nav";
import { TopBar } from "@/components/layout/top-bar";
import { DemoStoreProvider } from "@/lib/demo-store";
import { ToastProvider } from "@/components/ui/toast";
import { cn } from "@/lib/utils";

export function AppShell({ children }: { children: React.ReactNode }) {
  const [collapsed, setCollapsed] = React.useState(false);

  return (
    <ToastProvider>
      <DemoStoreProvider>
        <div className="flex min-h-screen overflow-x-clip bg-background">
          <aside
            className={cn(
              "hidden shrink-0 border-r bg-card transition-[width] duration-200 lg:block",
              collapsed ? "w-[72px]" : "w-64"
            )}
          >
            <div className="sticky top-0 h-screen">
              <SidebarNav
                collapsed={collapsed}
                onToggleCollapse={() => setCollapsed((v) => !v)}
              />
            </div>
          </aside>

          <div className="flex min-w-0 flex-1 flex-col">
            <TopBar />
            <main className="mx-auto w-full max-w-[1440px] flex-1 px-4 py-6 lg:px-8 lg:py-8">
              {children}
            </main>
          </div>
        </div>
      </DemoStoreProvider>
    </ToastProvider>
  );
}
