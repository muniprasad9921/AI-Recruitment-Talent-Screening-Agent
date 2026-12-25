"use client";

import * as React from "react";
import {
  Activity,
  AlertTriangle,
  CheckCircle2,
  RefreshCw,
  ShieldCheck,
  XCircle,
} from "lucide-react";
import { PageHeader } from "@/components/shared/page-header";
import { DemoNotice } from "@/components/shared/demo-notice";
import { KpiCard } from "@/components/shared/kpi-card";
import { FilterBar } from "@/components/shared/filter-bar";
import { DataTable, type ColumnDef } from "@/components/shared/data-table";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { DrawerPanel, DrawerRoot } from "@/components/ui/drawer";
import { useToast } from "@/components/ui/toast";
import { useDemoStore, type AgentRunRecord } from "@/lib/demo-store";

export default function AiMonitoringPage() {
  const { agentRuns, retryAgentRun, resolveAgentApproval } = useDemoStore();
  const { notify } = useToast();

  const [statusFilter, setStatusFilter] = React.useState("all");
  const [selectedId, setSelectedId] = React.useState<string | null>(null);

  const selectedRun = selectedId
    ? agentRuns.find((r) => r.id === selectedId) ?? null
    : null;

  const filtered = React.useMemo(
    () =>
      agentRuns.filter(
        (r) => statusFilter === "all" || r.status === statusFilter
      ),
    [agentRuns, statusFilter]
  );

  const awaitingCount = agentRuns.filter(
    (r) => r.approvalStatus === "pending"
  ).length;
  const failedCount = agentRuns.filter((r) => r.status === "failed").length;
  const avgLatency = Math.round(
    agentRuns.reduce((sum, r) => sum + r.latencyMs, 0) /
      Math.max(agentRuns.length, 1)
  );

  const columns: ColumnDef<AgentRunRecord>[] = [
    {
      key: "agent",
      header: "Agent Graph",
      sortable: true,
      sortValue: (r) => r.agentName,
      render: (r) => (
        <div>
          <p className="font-mono text-xs font-semibold text-foreground">
            {r.agentName}
          </p>
          <p className="text-xs text-muted-foreground">{r.target}</p>
        </div>
      ),
    },
    {
      key: "status",
      header: "Status",
      sortable: true,
      sortValue: (r) => r.status,
      render: (r) => (
        <Badge
          variant={
            r.status === "completed"
              ? "success"
              : r.status === "failed"
                ? "destructive"
                : r.status === "awaiting_approval"
                  ? "warning"
                  : "ai"
          }
          className="capitalize"
        >
          {r.status.replace("_", " ")}
        </Badge>
      ),
    },
    {
      key: "approval",
      header: "Human Approval",
      render: (r) => (
        <Badge
          variant={
            r.approvalStatus === "approved"
              ? "success"
              : r.approvalStatus === "rejected"
                ? "destructive"
                : r.approvalStatus === "pending"
                  ? "warning"
                  : "outline"
          }
          className="capitalize"
        >
          {r.approvalStatus.replace("_", " ")}
        </Badge>
      ),
    },
    {
      key: "latency",
      header: "Latency (Demo)",
      sortable: true,
      sortValue: (r) => r.latencyMs,
      render: (r) => (
        <span className="font-mono text-xs">{r.latencyMs} ms</span>
      ),
    },
    {
      key: "retries",
      header: "Retries",
      render: (r) => <span className="text-xs">{r.retries}</span>,
    },
    {
      key: "time",
      header: "Executed",
      headerClassName: "text-right",
      className: "text-right text-xs text-muted-foreground",
      render: (r) => r.executedAt,
    },
  ];

  return (
    <div className="space-y-6">
      <PageHeader
        title="AI Monitoring"
        description="Inspect agent execution history, error retries, and human-in-the-loop approvals."
      />

      <DemoNotice
        aiPreview
        message="Execution logs, latencies, and approval queues are static demo telemetry. Live LangGraph tracing & OpenTelemetry metrics arrive with the backend AI Ops phase."
      />

      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <KpiCard
          title="Agent Runs"
          value={agentRuns.length}
          subtitle="demo trace records"
          icon={Activity}
          tone="primary"
        />
        <KpiCard
          title="Awaiting Approval"
          value={awaitingCount}
          subtitle="HITL review queue"
          icon={ShieldCheck}
          tone="warning"
        />
        <KpiCard
          title="Failed Runs"
          value={failedCount}
          subtitle="retryable demo items"
          icon={AlertTriangle}
          tone={failedCount > 0 ? "error" : "success"}
        />
        <KpiCard
          title="Avg Latency"
          value={`${avgLatency} ms`}
          subtitle="simulated demo metric"
          icon={CheckCircle2}
          tone="success"
        />
      </div>

      <FilterBar
        hasActiveFilters={statusFilter !== "all"}
        onReset={() => setStatusFilter("all")}
        filters={[
          {
            id: "status",
            label: "Status",
            value: statusFilter,
            onChange: setStatusFilter,
            options: [
              { label: "All Statuses", value: "all" },
              { label: "Completed", value: "completed" },
              { label: "Awaiting Approval", value: "awaiting_approval" },
              { label: "Failed", value: "failed" },
            ],
          },
        ]}
      />

      <DataTable
        data={filtered}
        columns={columns}
        onRowClick={(row) => setSelectedId(row.id)}
      />

      <DrawerRoot
        open={selectedRun !== null}
        onOpenChange={(open) => {
          if (!open) setSelectedId(null);
        }}
      >
        <DrawerPanel
          side="right"
          title={selectedRun?.agentName ?? "Agent Run"}
          description={selectedRun?.target}
        >
          {selectedRun && (
            <div className="space-y-5 p-5 text-sm">
              <div className="grid grid-cols-2 gap-3 rounded-lg border bg-muted/30 p-3.5 text-xs">
                <div>
                  <p className="text-muted-foreground">Status</p>
                  <p className="font-semibold capitalize">
                    {selectedRun.status.replace("_", " ")}
                  </p>
                </div>
                <div>
                  <p className="text-muted-foreground">Tokens (demo)</p>
                  <p className="font-mono font-semibold">
                    {selectedRun.tokensDemo.toLocaleString()}
                  </p>
                </div>
                <div>
                  <p className="text-muted-foreground">Latency</p>
                  <p className="font-mono font-semibold">
                    {selectedRun.latencyMs} ms
                  </p>
                </div>
                <div>
                  <p className="text-muted-foreground">Retries</p>
                  <p className="font-semibold">{selectedRun.retries}</p>
                </div>
              </div>

              {selectedRun.errorMessage && (
                <div className="rounded-lg border border-destructive/30 bg-destructive/5 p-3 text-xs text-destructive">
                  <p className="font-semibold">Error Details (Demo)</p>
                  <p className="mt-1">{selectedRun.errorMessage}</p>
                </div>
              )}

              <div className="flex flex-wrap gap-2">
                {selectedRun.status === "failed" && (
                  <Button
                    size="sm"
                    onClick={() => {
                      retryAgentRun(selectedRun.id);
                      notify({
                        title: "Demo retry completed",
                        description: selectedRun.agentName,
                      });
                    }}
                  >
                    <RefreshCw className="h-3.5 w-3.5" />
                    Retry Run (Demo)
                  </Button>
                )}

                {selectedRun.approvalStatus === "pending" && (
                  <>
                    <Button
                      size="sm"
                      onClick={() => {
                        resolveAgentApproval(selectedRun.id, "approved");
                        notify({
                          title: "Approval granted (demo)",
                          description: selectedRun.target,
                        });
                      }}
                    >
                      <CheckCircle2 className="h-3.5 w-3.5" />
                      Approve Action
                    </Button>
                    <Button
                      size="sm"
                      variant="destructive"
                      onClick={() => {
                        resolveAgentApproval(selectedRun.id, "rejected");
                        notify({
                          title: "Action rejected (demo)",
                          description: selectedRun.target,
                          kind: "warning",
                        });
                      }}
                    >
                      <XCircle className="h-3.5 w-3.5" />
                      Reject
                    </Button>
                  </>
                )}
              </div>
            </div>
          )}
        </DrawerPanel>
      </DrawerRoot>
    </div>
  );
}
