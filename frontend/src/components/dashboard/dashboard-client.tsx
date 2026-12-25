"use client";

import * as React from "react";
import Link from "next/link";
import {
  Activity,
  Briefcase,
  CalendarDays,
  CheckCircle2,
  Circle,
  ClipboardCheck,
  Sparkles,
  Users,
} from "lucide-react";
import { PageHeader } from "@/components/shared/page-header";
import { DemoNotice } from "@/components/shared/demo-notice";
import { KpiCard } from "@/components/shared/kpi-card";
import { SearchInput } from "@/components/shared/search-input";
import { FilterBar } from "@/components/shared/filter-bar";
import { DataTable, type ColumnDef } from "@/components/shared/data-table";
import { RecruitmentFunnelChart } from "@/components/charts/recruitment-funnel-chart";
import { ActivityTrendChart } from "@/components/charts/activity-trend-chart";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { useDemoStore, type CandidateRecord } from "@/lib/demo-store";
import {
  DEMO_AI_INSIGHTS,
  DEMO_FUNNEL_DATA,
  DEMO_WEEKLY_ACTIVITY,
} from "@/lib/demo-data";

function stageBadgeVariant(stage: CandidateRecord["stage"]) {
  if (stage === "Hired" || stage === "Offer") return "success";
  if (stage === "Interview") return "warning";
  if (stage === "Screening") return "ai";
  return "secondary";
}

export function DashboardClient() {
  const {
    jobs,
    candidates,
    interviews,
    activities,
    pendingActions,
    togglePendingAction,
  } = useDemoStore();

  const [search, setSearch] = React.useState("");
  const [stageFilter, setStageFilter] = React.useState("all");

  const activeJobs = React.useMemo(
    () => jobs.filter((j) => j.status === "open"),
    [jobs]
  );
  const scheduledInterviews = React.useMemo(
    () => interviews.filter((i) => i.status === "scheduled"),
    [interviews]
  );
  const pendingReviewsCount = React.useMemo(
    () =>
      candidates.filter(
        (c) => c.stage === "Applied" || c.stage === "Under Review"
      ).length,
    [candidates]
  );

  const filteredCandidates = React.useMemo(() => {
    const q = search.trim().toLowerCase();
    return candidates.filter((c) => {
      const matchesQ =
        !q ||
        c.name.toLowerCase().includes(q) ||
        c.currentRole.toLowerCase().includes(q) ||
        c.recruiter.toLowerCase().includes(q);
      const matchesStage = stageFilter === "all" || c.stage === stageFilter;
      return matchesQ && matchesStage;
    });
  }, [candidates, search, stageFilter]);

  const columns: ColumnDef<CandidateRecord>[] = React.useMemo(
    () => [
      {
        key: "name",
        header: "Candidate",
        sortable: true,
        sortValue: (r) => r.name,
        render: (r) => (
          <div>
            <p className="font-medium text-foreground">{r.name}</p>
            <p className="text-xs text-muted-foreground">{r.currentRole}</p>
          </div>
        ),
      },
      {
        key: "job",
        header: "Target Job",
        render: (r) => (
          <span className="text-sm text-foreground">
            {jobs.find((j) => j.id === r.jobId)?.title ?? "—"}
          </span>
        ),
      },
      {
        key: "stage",
        header: "Stage",
        sortable: true,
        sortValue: (r) => r.stage,
        render: (r) => (
          <Badge variant={stageBadgeVariant(r.stage)}>{r.stage}</Badge>
        ),
      },
      {
        key: "match",
        header: "Match (Demo)",
        sortable: true,
        sortValue: (r) => r.matchScoreDemo,
        render: (r) => (
          <Badge variant="ai">{r.matchScoreDemo}%</Badge>
        ),
      },
      {
        key: "source",
        header: "Source",
        render: (r) => (
          <span className="text-xs text-muted-foreground">{r.source}</span>
        ),
      },
      {
        key: "updated",
        header: "Updated",
        headerClassName: "text-right",
        className: "text-right text-xs text-muted-foreground whitespace-nowrap",
        render: (r) => r.lastActivity,
      },
    ],
    [jobs]
  );

  return (
    <div className="space-y-6">
      <PageHeader
        title="Recruitment Dashboard"
        description="Command center for active hiring, funnel velocity, interviews, and recruiter priorities."
        actions={
          <div className="flex flex-wrap items-center gap-2">
            <Button asChild variant="outline" size="sm">
              <Link href="/pipeline">Open Pipeline</Link>
            </Button>
            <Button asChild size="sm">
              <Link href="/jobs">Manage Jobs</Link>
            </Button>
          </div>
        }
      />

      <DemoNotice />

      {/* 4 Required KPI Cards */}
      <section className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <KpiCard
          title="Total Candidates"
          value={candidates.length}
          delta="+14% demo"
          deltaTone="positive"
          subtitle="in active demo store"
          icon={Users}
          tone="primary"
        />
        <KpiCard
          title="Active Jobs"
          value={activeJobs.length}
          delta={`${jobs.length} total`}
          deltaTone="positive"
          subtitle="open requisitions"
          icon={Briefcase}
          tone="success"
        />
        <KpiCard
          title="Interviews Scheduled"
          value={scheduledInterviews.length}
          delta="Next 7 days"
          deltaTone="neutral"
          subtitle={`${interviews.filter((i) => i.status === "completed").length} completed`}
          icon={CalendarDays}
          tone="warning"
        />
        <KpiCard
          title="Pending Reviews"
          value={pendingReviewsCount}
          delta={`${pendingActions.filter((a) => !a.done).length} tasks`}
          deltaTone={pendingReviewsCount > 2 ? "negative" : "neutral"}
          subtitle="applied or under review"
          icon={ClipboardCheck}
          tone="primary"
        />
      </section>

      {/* Charts Row */}
      <section className="grid gap-6 xl:grid-cols-12">
        <Card className="shadow-card xl:col-span-7">
          <CardHeader className="flex flex-row items-start justify-between gap-2 space-y-0">
            <div>
              <CardTitle>Recruitment Funnel</CardTitle>
              <CardDescription>
                Conversion across stages (illustrative demo dataset).
              </CardDescription>
            </div>
            <Badge variant="outline">Demo</Badge>
          </CardHeader>
          <CardContent>
            <RecruitmentFunnelChart data={DEMO_FUNNEL_DATA} />
          </CardContent>
        </Card>

        <Card className="shadow-card xl:col-span-5">
          <CardHeader className="flex flex-row items-start justify-between gap-2 space-y-0">
            <div>
              <CardTitle>Candidate Applications Over Time</CardTitle>
              <CardDescription>
                Weekly applications vs. interviews (demo data).
              </CardDescription>
            </div>
            <Badge variant="outline">Demo</Badge>
          </CardHeader>
          <CardContent>
            <ActivityTrendChart data={DEMO_WEEKLY_ACTIVITY} />
          </CardContent>
        </Card>
      </section>

      {/* Active Jobs & Upcoming Interviews */}
      <section className="grid gap-6 xl:grid-cols-12">
        <Card className="shadow-card xl:col-span-7">
          <CardHeader className="flex flex-row items-center justify-between space-y-0">
            <div>
              <CardTitle>Active Job Vacancies</CardTitle>
              <CardDescription>Open requisitions and demo applicant counts.</CardDescription>
            </div>
            <Button asChild variant="ghost" size="sm">
              <Link href="/jobs">View all</Link>
            </Button>
          </CardHeader>
          <CardContent className="divide-y px-0 pb-2">
            {activeJobs.slice(0, 4).map((job) => (
              <Link
                key={job.id}
                href="/jobs"
                className="flex flex-wrap items-center justify-between gap-2 px-5 py-3 transition-colors hover:bg-muted/40"
              >
                <div className="min-w-0">
                  <p className="font-medium text-foreground">{job.title}</p>
                  <p className="text-xs text-muted-foreground">
                    {job.department} · {job.location}
                  </p>
                </div>
                <div className="flex items-center gap-2">
                  <Badge variant="secondary">{job.applicants} applicants</Badge>
                  <Badge variant="success">Open</Badge>
                </div>
              </Link>
            ))}
          </CardContent>
        </Card>

        <Card className="shadow-card xl:col-span-5">
          <CardHeader className="flex flex-row items-center justify-between space-y-0">
            <div>
              <CardTitle>Upcoming Interviews</CardTitle>
              <CardDescription>Next scheduled panels (demo data).</CardDescription>
            </div>
            <Button asChild variant="ghost" size="sm">
              <Link href="/interviews">Calendar</Link>
            </Button>
          </CardHeader>
          <CardContent className="divide-y px-0 pb-2">
            {scheduledInterviews.slice(0, 4).map((iv) => (
              <div
                key={iv.id}
                className="flex items-center justify-between gap-3 px-5 py-3"
              >
                <div className="min-w-0">
                  <p className="truncate text-sm font-medium text-foreground">
                    {iv.candidateName}
                  </p>
                  <p className="truncate text-xs text-muted-foreground">
                    {iv.stage} · {iv.interviewer}
                  </p>
                </div>
                <div className="shrink-0 text-right">
                  <p className="text-xs font-medium text-foreground">{iv.date}</p>
                  <p className="text-[11px] text-muted-foreground">{iv.time}</p>
                </div>
              </div>
            ))}
          </CardContent>
        </Card>
      </section>

      {/* AI Insights + Activity Feed + Pending Actions */}
      <section className="grid gap-6 xl:grid-cols-12">
        <Card className="shadow-card xl:col-span-4">
          <CardHeader className="flex flex-row items-start justify-between gap-2 space-y-0">
            <div>
              <CardTitle className="flex items-center gap-2">
                <Sparkles className="h-4 w-4 text-primary" />
                AI Recruitment Insights
              </CardTitle>
              <CardDescription>Static preview — not live Gemini output.</CardDescription>
            </div>
            <Badge variant="ai">Preview</Badge>
          </CardHeader>
          <CardContent className="space-y-3">
            {DEMO_AI_INSIGHTS.map((ins) => (
              <div
                key={ins.id}
                className="rounded-lg border bg-accent/35 p-3 text-xs"
              >
                <p className="font-semibold text-foreground">{ins.title}</p>
                <p className="mt-1 leading-relaxed text-muted-foreground">
                  {ins.summary}
                </p>
              </div>
            ))}
          </CardContent>
        </Card>

        <Card className="shadow-card xl:col-span-4">
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <Activity className="h-4 w-4 text-primary" />
              Recent Recruitment Activities
            </CardTitle>
            <CardDescription>Updates dynamically as you use the demo UI.</CardDescription>
          </CardHeader>
          <CardContent className="space-y-3">
            {activities.slice(0, 5).map((ev) => (
              <div
                key={ev.id}
                className="flex items-start gap-2.5 border-b pb-2.5 text-xs last:border-b-0 last:pb-0"
              >
                <span className="mt-1.5 h-1.5 w-1.5 shrink-0 rounded-full bg-primary" />
                <div className="min-w-0 flex-1">
                  <p className="text-foreground">
                    <span className="font-medium">{ev.actor}</span> {ev.action}{" "}
                    <span className="font-medium">{ev.target}</span>
                  </p>
                  <p className="mt-0.5 text-[11px] text-muted-foreground">
                    {ev.timestamp}
                  </p>
                </div>
              </div>
            ))}
          </CardContent>
        </Card>

        <Card className="shadow-card xl:col-span-4">
          <CardHeader>
            <CardTitle>Pending Recruiter Actions</CardTitle>
            <CardDescription>Click an item to toggle completion.</CardDescription>
          </CardHeader>
          <CardContent className="space-y-2">
            {pendingActions.map((act) => (
              <button
                key={act.id}
                type="button"
                onClick={() => togglePendingAction(act.id)}
                className="flex w-full items-start gap-2.5 rounded-lg border px-3 py-2.5 text-left transition-colors hover:bg-muted/40"
              >
                {act.done ? (
                  <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-success" />
                ) : (
                  <Circle className="mt-0.5 h-4 w-4 shrink-0 text-muted-foreground" />
                )}
                <div className="min-w-0 flex-1">
                  <p
                    className={
                      act.done
                        ? "text-xs font-medium text-muted-foreground line-through"
                        : "text-xs font-medium text-foreground"
                    }
                  >
                    {act.title}
                  </p>
                  <p className="text-[11px] text-muted-foreground">
                    {act.context}
                  </p>
                </div>
                <Badge
                  variant={
                    act.done
                      ? "success"
                      : act.priority === "urgent"
                        ? "destructive"
                        : "outline"
                  }
                  className="text-[10px]"
                >
                  {act.done ? "Done" : act.dueLabel}
                </Badge>
              </button>
            ))}
          </CardContent>
        </Card>
      </section>

      {/* Recent Candidates Table */}
      <section className="space-y-4">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
          <div>
            <h2 className="text-lg font-semibold tracking-tight text-foreground">
              Recent Candidates
            </h2>
            <p className="text-sm text-muted-foreground">
              Sortable, filterable snapshot from the demo store.
            </p>
          </div>
          <Button asChild variant="outline" size="sm">
            <Link href="/candidates">Open full candidate directory</Link>
          </Button>
        </div>

        <div className="flex flex-col gap-3 md:flex-row md:items-center md:justify-between">
          <SearchInput
            value={search}
            onChange={setSearch}
            placeholder="Filter by candidate, role, or recruiter..."
            className="md:max-w-sm"
          />
          <FilterBar
            hasActiveFilters={search !== "" || stageFilter !== "all"}
            onReset={() => {
              setSearch("");
              setStageFilter("all");
            }}
            filters={[
              {
                id: "stage",
                label: "Stage",
                value: stageFilter,
                onChange: setStageFilter,
                options: [
                  { label: "All Stages", value: "all" },
                  { label: "Applied", value: "Applied" },
                  { label: "Under Review", value: "Under Review" },
                  { label: "Screening", value: "Screening" },
                  { label: "Interview", value: "Interview" },
                  { label: "Offer", value: "Offer" },
                  { label: "Hired", value: "Hired" },
                ],
              },
            ]}
          />
        </div>

        <DataTable data={filteredCandidates} columns={columns} />
      </section>
    </div>
  );
}
