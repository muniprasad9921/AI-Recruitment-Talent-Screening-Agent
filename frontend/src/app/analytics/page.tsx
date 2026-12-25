"use client";

import * as React from "react";
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Line,
  LineChart,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { Clock, Download, TrendingUp, Users } from "lucide-react";
import { PageHeader } from "@/components/shared/page-header";
import { DemoNotice } from "@/components/shared/demo-notice";
import { KpiCard } from "@/components/shared/kpi-card";
import { RecruitmentFunnelChart } from "@/components/charts/recruitment-funnel-chart";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { useToast } from "@/components/ui/toast";
import { DEMO_FUNNEL_DATA } from "@/lib/demo-data";

const TIME_TO_HIRE_DATA = [
  { month: "Jul", days: 34 },
  { month: "Aug", days: 31 },
  { month: "Sep", days: 29 },
  { month: "Oct", days: 27 },
  { month: "Nov", days: 24 },
  { month: "Dec", days: 22 },
];

const SOURCE_DATA = [
  { name: "Referral", candidates: 312, hires: 9, color: "#4338CA" },
  { name: "LinkedIn", candidates: 420, hires: 5, color: "#6366F1" },
  { name: "Careers Page", candidates: 290, hires: 3, color: "#16A34A" },
  { name: "Job Board", candidates: 182, hires: 1, color: "#D97706" },
  { name: "Agency", candidates: 80, hires: 1, color: "#64748B" },
];

const DEPT_PERFORMANCE = [
  { dept: "Engineering", hires: 9, avgDays: 24 },
  { dept: "AI Platform", hires: 4, avgDays: 28 },
  { dept: "Design", hires: 3, avgDays: 21 },
  { dept: "Sales", hires: 2, avgDays: 19 },
  { dept: "Analytics", hires: 1, avgDays: 18 },
];

export default function AnalyticsPage() {
  const { notify } = useToast();
  const [range, setRange] = React.useState("90d");

  const handleExportCsv = () => {
    const rows = [
      ["Source", "Candidates", "Hires"],
      ...SOURCE_DATA.map((s) => [s.name, String(s.candidates), String(s.hires)]),
    ];
    const csv = rows.map((r) => r.join(",")).join("\n");
    const blob = new Blob([csv], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `talentflow-demo-analytics-${range}.csv`;
    a.click();
    URL.revokeObjectURL(url);
    notify({ title: "Demo CSV exported", description: `Range: ${range}` });
  };

  return (
    <div className="space-y-6">
      <PageHeader
        title="Analytics"
        description="Hiring funnel conversion, recruitment velocity, time-to-hire, and sourcing performance."
        actions={
          <div className="flex items-center gap-2">
            <select
              value={range}
              onChange={(e) => setRange(e.target.value)}
              aria-label="Date range"
              className="h-9 rounded-md border border-input bg-card px-3 text-xs font-medium"
            >
              <option value="30d">Last 30 days</option>
              <option value="90d">Last 90 days</option>
              <option value="12m">Last 12 months</option>
            </select>
            <Button size="sm" variant="outline" onClick={handleExportCsv}>
              <Download className="h-4 w-4" />
              Export CSV
            </Button>
          </div>
        }
      />

      <DemoNotice />

      <div className="grid gap-4 sm:grid-cols-3">
        <KpiCard
          title="Avg Time to Hire"
          value="22 days"
          delta="-12 days"
          deltaTone="positive"
          subtitle="vs July baseline (demo)"
          icon={Clock}
          tone="success"
        />
        <KpiCard
          title="Offer Acceptance"
          value="84.2%"
          delta="+5.1%"
          deltaTone="positive"
          subtitle="across demo offers"
          icon={TrendingUp}
          tone="primary"
        />
        <KpiCard
          title="Top Source"
          value="Referrals"
          delta="9 hires"
          deltaTone="neutral"
          subtitle="highest conversion (demo)"
          icon={Users}
          tone="warning"
        />
      </div>

      <div className="grid gap-6 xl:grid-cols-2">
        <Card className="shadow-card">
          <CardHeader>
            <CardTitle>Hiring Funnel</CardTitle>
            <CardDescription>Stage volume and conversion rates (demo).</CardDescription>
          </CardHeader>
          <CardContent>
            <RecruitmentFunnelChart data={DEMO_FUNNEL_DATA} />
          </CardContent>
        </Card>

        <Card className="shadow-card">
          <CardHeader>
            <CardTitle>Time-to-Hire Trend</CardTitle>
            <CardDescription>Average calendar days from apply to offer (demo).</CardDescription>
          </CardHeader>
          <CardContent>
            <div className="h-72 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <LineChart data={TIME_TO_HIRE_DATA}>
                  <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#E2E8F0" />
                  <XAxis dataKey="month" tick={{ fontSize: 12, fill: "#64748B" }} axisLine={false} tickLine={false} />
                  <YAxis tick={{ fontSize: 12, fill: "#64748B" }} axisLine={false} tickLine={false} />
                  <Tooltip />
                  <Line type="monotone" dataKey="days" name="Days" stroke="#4338CA" strokeWidth={2.5} dot={{ r: 4, fill: "#4338CA" }} />
                </LineChart>
              </ResponsiveContainer>
            </div>
          </CardContent>
        </Card>

        <Card className="shadow-card">
          <CardHeader>
            <CardTitle>Recruitment Performance by Department</CardTitle>
            <CardDescription>Hires completed vs. average cycle days (demo).</CardDescription>
          </CardHeader>
          <CardContent>
            <div className="h-72 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={DEPT_PERFORMANCE}>
                  <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#E2E8F0" />
                  <XAxis dataKey="dept" tick={{ fontSize: 11, fill: "#64748B" }} axisLine={false} tickLine={false} />
                  <YAxis tick={{ fontSize: 12, fill: "#64748B" }} axisLine={false} tickLine={false} />
                  <Tooltip />
                  <Bar dataKey="hires" name="Hires" fill="#16A34A" radius={[4, 4, 0, 0]} />
                  <Bar dataKey="avgDays" name="Avg Days" fill="#4338CA" radius={[4, 4, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          </CardContent>
        </Card>

        <Card className="shadow-card">
          <CardHeader>
            <CardTitle>Candidate Source Analytics</CardTitle>
            <CardDescription>Share of applicant volume by channel (demo).</CardDescription>
          </CardHeader>
          <CardContent className="grid items-center gap-4 sm:grid-cols-2">
            <div className="h-60 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <PieChart>
                  <Pie
                    data={SOURCE_DATA}
                    dataKey="candidates"
                    nameKey="name"
                    innerRadius={48}
                    outerRadius={82}
                    paddingAngle={2}
                  >
                    {SOURCE_DATA.map((entry) => (
                      <Cell key={entry.name} fill={entry.color} />
                    ))}
                  </Pie>
                  <Tooltip />
                </PieChart>
              </ResponsiveContainer>
            </div>
            <div className="space-y-2 text-xs">
              {SOURCE_DATA.map((s) => (
                <div key={s.name} className="flex items-center justify-between gap-2">
                  <span className="flex items-center gap-2">
                    <span
                      className="h-2.5 w-2.5 rounded-full"
                      style={{ backgroundColor: s.color }}
                    />
                    <span className="font-medium text-foreground">{s.name}</span>
                  </span>
                  <span className="text-muted-foreground">
                    {s.candidates} · {s.hires} hires
                  </span>
                </div>
              ))}
            </div>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
