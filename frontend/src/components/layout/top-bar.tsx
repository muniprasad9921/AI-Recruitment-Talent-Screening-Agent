"use client";

import * as React from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import {
  Bell,
  Briefcase,
  ChevronRight,
  LogOut,
  Menu,
  Search,
  Settings,
  User,
  Users,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import {
  DrawerPanel,
  DrawerRoot,
  DrawerTrigger,
} from "@/components/ui/drawer";
import { ModalContent, ModalRoot } from "@/components/ui/modal";
import {
  MenuContent,
  MenuItem,
  MenuLabel,
  MenuRoot,
  MenuSeparator,
  MenuTrigger,
} from "@/components/ui/dropdown";
import { SearchInput } from "@/components/shared/search-input";
import { SidebarNav } from "@/components/layout/sidebar-nav";
import { WORKSPACE_NAV_GROUPS } from "@/lib/navigation";
import { useDemoStore } from "@/lib/demo-store";
import { useToast } from "@/components/ui/toast";

export function TopBar() {
  const pathname = usePathname();
  const router = useRouter();
  const { notify } = useToast();
  const { jobs, candidates, pendingActions, togglePendingAction, settings } =
    useDemoStore();

  const [mobileNavOpen, setMobileNavOpen] = React.useState(false);
  const [searchOpen, setSearchOpen] = React.useState(false);
  const [query, setQuery] = React.useState("");

  React.useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        setSearchOpen(true);
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, []);

  const breadcrumb = React.useMemo(() => {
    for (const group of WORKSPACE_NAV_GROUPS) {
      for (const item of group.items) {
        if (item.href === "/" && pathname === "/") {
          return { group: "Workspace", label: "Dashboard" };
        }
        if (item.href !== "/" && pathname.startsWith(item.href)) {
          return { group: group.heading, label: item.label };
        }
      }
    }
    return { group: "Workspace", label: "Overview" };
  }, [pathname]);

  const openPendingCount = pendingActions.filter((a) => !a.done).length;

  const matchingJobs = React.useMemo(() => {
    const q = query.trim().toLowerCase();
    return jobs
      .filter(
        (j) =>
          !q ||
          j.title.toLowerCase().includes(q) ||
          j.department.toLowerCase().includes(q)
      )
      .slice(0, 4);
  }, [jobs, query]);

  const matchingCandidates = React.useMemo(() => {
    const q = query.trim().toLowerCase();
    return candidates
      .filter(
        (c) =>
          !q ||
          c.name.toLowerCase().includes(q) ||
          c.currentRole.toLowerCase().includes(q) ||
          c.skills.some((s) => s.toLowerCase().includes(q))
      )
      .slice(0, 5);
  }, [candidates, query]);

  return (
    <>
      <header className="sticky top-0 z-30 flex h-16 items-center justify-between gap-3 border-b bg-card/95 px-4 backdrop-blur lg:px-8">
        <div className="flex min-w-0 items-center gap-3">
          <DrawerRoot open={mobileNavOpen} onOpenChange={setMobileNavOpen}>
            <DrawerTrigger asChild>
              <Button
                variant="ghost"
                size="icon"
                className="lg:hidden"
                aria-label="Open navigation menu"
              >
                <Menu className="h-5 w-5" />
              </Button>
            </DrawerTrigger>
            <DrawerPanel
              side="left"
              title="TalentFlow AI"
              description="Enterprise Recruitment SaaS"
            >
              <SidebarNav
                showBrand={false}
                onNavigate={() => setMobileNavOpen(false)}
              />
            </DrawerPanel>
          </DrawerRoot>

          {/* Breadcrumbs */}
          <nav
            aria-label="Breadcrumb"
            className="flex min-w-0 items-center gap-1.5 text-sm"
          >
            <Link
              href="/"
              className="hidden text-muted-foreground transition-colors hover:text-foreground sm:inline"
            >
              {breadcrumb.group}
            </Link>
            <ChevronRight className="hidden h-3.5 w-3.5 shrink-0 text-muted-foreground sm:inline" />
            <span className="truncate font-semibold text-foreground">
              {breadcrumb.label}
            </span>
          </nav>

          <Badge variant="warning" className="hidden md:inline-flex">
            Demo Data
          </Badge>
        </div>

        <div className="flex items-center gap-2">
          {/* Global Search Trigger */}
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={() => setSearchOpen(true)}
            className="gap-2 text-muted-foreground"
            aria-label="Open global search"
          >
            <Search className="h-3.5 w-3.5" />
            <span className="hidden sm:inline">Search jobs, candidates...</span>
            <kbd className="hidden rounded border bg-muted px-1.5 py-0.5 font-mono text-[10px] text-muted-foreground lg:inline">
              Ctrl K
            </kbd>
          </Button>

          {/* Notifications Drawer */}
          <DrawerRoot>
            <DrawerTrigger asChild>
              <Button
                variant="ghost"
                size="icon"
                className="relative"
                aria-label="Open notifications"
              >
                <Bell className="h-4 w-4" />
                {openPendingCount > 0 && (
                  <span className="absolute right-1.5 top-1.5 flex h-4 w-4 items-center justify-center rounded-full bg-warning text-[10px] font-bold text-white">
                    {openPendingCount}
                  </span>
                )}
              </Button>
            </DrawerTrigger>
            <DrawerPanel
              side="right"
              title="Notifications"
              description={`${openPendingCount} open recruiter action(s) in demo store.`}
            >
              <div className="divide-y">
                {pendingActions.map((item) => (
                  <div key={item.id} className="space-y-2 px-5 py-4">
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <p
                          className={
                            item.done
                              ? "text-sm font-medium text-muted-foreground line-through"
                              : "text-sm font-medium text-foreground"
                          }
                        >
                          {item.title}
                        </p>
                        <p className="text-xs text-muted-foreground">
                          {item.context}
                        </p>
                      </div>
                      <Badge
                        variant={
                          item.done
                            ? "success"
                            : item.priority === "urgent"
                              ? "destructive"
                              : "secondary"
                        }
                        className="text-[10px]"
                      >
                        {item.done ? "Done" : item.dueLabel}
                      </Badge>
                    </div>
                    <Button
                      variant="outline"
                      size="sm"
                      onClick={() => togglePendingAction(item.id)}
                    >
                      {item.done ? "Reopen" : "Mark Complete"}
                    </Button>
                  </div>
                ))}
              </div>
            </DrawerPanel>
          </DrawerRoot>

          {/* User Profile Menu */}
          <MenuRoot>
            <MenuTrigger asChild>
              <button
                type="button"
                className="flex h-8 w-8 items-center justify-center rounded-full bg-primary/10 text-xs font-semibold text-primary ring-1 ring-primary/25 transition-colors hover:bg-primary/20"
                aria-label="Open user menu"
              >
                HK
              </button>
            </MenuTrigger>
            <MenuContent className="w-56">
              <MenuLabel>
                <p className="text-sm font-semibold text-foreground">
                  Hannah Kim
                </p>
                <p className="text-xs font-normal text-muted-foreground">
                  {settings.orgName} (Demo)
                </p>
              </MenuLabel>
              <MenuSeparator />
              <MenuItem onSelect={() => router.push("/team")}>
                <User className="h-4 w-4 text-muted-foreground" />
                Team &amp; Roles
              </MenuItem>
              <MenuItem onSelect={() => router.push("/settings")}>
                <Settings className="h-4 w-4 text-muted-foreground" />
                Workspace Settings
              </MenuItem>
              <MenuSeparator />
              <MenuItem
                onSelect={() =>
                  notify({
                    title: "Auth not connected yet",
                    description:
                      "Sign-out and JWT sessions will be wired in the authentication phase.",
                    kind: "info",
                  })
                }
              >
                <LogOut className="h-4 w-4 text-muted-foreground" />
                Sign out (Demo)
              </MenuItem>
            </MenuContent>
          </MenuRoot>
        </div>
      </header>

      {/* Global Search Modal */}
      <ModalRoot open={searchOpen} onOpenChange={setSearchOpen}>
        <ModalContent
          title="Global Search"
          description="Search across demo jobs, candidates, and skills."
          className="max-w-xl"
        >
          <div className="space-y-4">
            <SearchInput
              value={query}
              onChange={setQuery}
              placeholder="Type a candidate name, skill, or job title..."
              ariaLabel="Global search query"
            />

            <div className="max-h-80 space-y-4 overflow-y-auto pr-1">
              <div className="space-y-1.5">
                <p className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                  Jobs ({matchingJobs.length})
                </p>
                {matchingJobs.length === 0 ? (
                  <p className="py-2 text-xs text-muted-foreground">
                    No matching jobs.
                  </p>
                ) : (
                  matchingJobs.map((job) => (
                    <button
                      key={job.id}
                      type="button"
                      onClick={() => {
                        setSearchOpen(false);
                        router.push("/jobs");
                      }}
                      className="flex w-full items-center justify-between rounded-md px-3 py-2 text-left text-sm transition-colors hover:bg-accent"
                    >
                      <span className="flex items-center gap-2.5">
                        <Briefcase className="h-4 w-4 text-primary" />
                        <span>
                          <span className="block font-medium text-foreground">
                            {job.title}
                          </span>
                          <span className="text-xs text-muted-foreground">
                            {job.department} · {job.location}
                          </span>
                        </span>
                      </span>
                      <Badge variant="outline" className="capitalize">
                        {job.status}
                      </Badge>
                    </button>
                  ))
                )}
              </div>

              <div className="space-y-1.5">
                <p className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                  Candidates ({matchingCandidates.length})
                </p>
                {matchingCandidates.length === 0 ? (
                  <p className="py-2 text-xs text-muted-foreground">
                    No matching candidates.
                  </p>
                ) : (
                  matchingCandidates.map((cand) => (
                    <button
                      key={cand.id}
                      type="button"
                      onClick={() => {
                        setSearchOpen(false);
                        router.push("/candidates");
                      }}
                      className="flex w-full items-center justify-between rounded-md px-3 py-2 text-left text-sm transition-colors hover:bg-accent"
                    >
                      <span className="flex items-center gap-2.5">
                        <Users className="h-4 w-4 text-primary" />
                        <span>
                          <span className="block font-medium text-foreground">
                            {cand.name}
                          </span>
                          <span className="text-xs text-muted-foreground">
                            {cand.currentRole} · {cand.stage}
                          </span>
                        </span>
                      </span>
                      <Badge variant="ai">{cand.matchScoreDemo}% demo</Badge>
                    </button>
                  ))
                )}
              </div>
            </div>
          </div>
        </ModalContent>
      </ModalRoot>
    </>
  );
}
