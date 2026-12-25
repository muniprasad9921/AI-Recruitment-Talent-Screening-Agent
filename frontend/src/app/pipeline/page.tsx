"use client";

import * as React from "react";
import { GripVertical } from "lucide-react";
import { PageHeader } from "@/components/shared/page-header";
import { DemoNotice } from "@/components/shared/demo-notice";
import { SearchInput } from "@/components/shared/search-input";
import { FilterBar } from "@/components/shared/filter-bar";
import { Badge } from "@/components/ui/badge";
import { Card } from "@/components/ui/card";
import { useToast } from "@/components/ui/toast";
import { cn } from "@/lib/utils";
import {
  PIPELINE_STAGES,
  useDemoStore,
  type PipelineStage,
} from "@/lib/demo-store";

export default function PipelinePage() {
  const { jobs, candidates, moveCandidateStage } = useDemoStore();
  const { notify } = useToast();

  const [search, setSearch] = React.useState("");
  const [jobFilter, setJobFilter] = React.useState("all");
  const [draggingId, setDraggingId] = React.useState<string | null>(null);
  const [overStage, setOverStage] = React.useState<PipelineStage | null>(null);

  const filtered = React.useMemo(() => {
    const q = search.trim().toLowerCase();
    return candidates.filter((c) => {
      const okQ =
        !q ||
        c.name.toLowerCase().includes(q) ||
        c.currentRole.toLowerCase().includes(q);
      const okJob = jobFilter === "all" || c.jobId === jobFilter;
      return okQ && okJob;
    });
  }, [candidates, search, jobFilter]);

  const handleDrop = (stage: PipelineStage) => {
    if (!draggingId) return;
    const cand = candidates.find((c) => c.id === draggingId);
    if (cand && cand.stage !== stage) {
      moveCandidateStage(draggingId, stage);
      notify({
        title: `Moved to ${stage}`,
        description: `${cand.name} updated in demo pipeline.`,
      });
    }
    setDraggingId(null);
    setOverStage(null);
  };

  return (
    <div className="space-y-6">
      <PageHeader
        title="Recruitment Pipeline"
        description="Drag and drop candidates across hiring stages, or use the quick stage selector on each card."
      />

      <DemoNotice />

      <div className="flex flex-col gap-3 md:flex-row md:items-center md:justify-between">
        <SearchInput
          value={search}
          onChange={setSearch}
          placeholder="Filter candidates on board..."
          className="md:max-w-xs"
        />
        <FilterBar
          hasActiveFilters={search !== "" || jobFilter !== "all"}
          onReset={() => {
            setSearch("");
            setJobFilter("all");
          }}
          filters={[
            {
              id: "job",
              label: "Job",
              value: jobFilter,
              onChange: setJobFilter,
              options: [
                { label: "All Jobs", value: "all" },
                ...jobs.map((j) => ({ label: j.title, value: j.id })),
              ],
            },
          ]}
        />
      </div>

      {/* Horizontally scrollable Kanban lanes (contained inside wrapper) */}
      <div className="overflow-x-auto pb-4">
        <div className="grid min-w-[1180px] grid-cols-6 gap-4">
          {PIPELINE_STAGES.map((stage) => {
            const laneItems = filtered.filter((c) => c.stage === stage);
            const isOver = overStage === stage;
            return (
              <div
                key={stage}
                onDragOver={(e) => {
                  e.preventDefault();
                  setOverStage(stage);
                }}
                onDragLeave={() => setOverStage(null)}
                onDrop={() => handleDrop(stage)}
                className={cn(
                  "flex min-h-[420px] flex-col rounded-xl border bg-muted/45 p-3 transition-colors",
                  isOver && "border-primary bg-accent/60"
                )}
              >
                <div className="mb-3 flex items-center justify-between px-1">
                  <span className="text-xs font-semibold uppercase tracking-wide text-foreground">
                    {stage}
                  </span>
                  <Badge variant="outline" className="bg-card text-[11px]">
                    {laneItems.length}
                  </Badge>
                </div>

                <div className="flex flex-1 flex-col gap-2.5">
                  {laneItems.length === 0 ? (
                    <div className="flex flex-1 items-center justify-center rounded-lg border border-dashed px-2 py-6 text-center text-[11px] text-muted-foreground">
                      Drop candidate here
                    </div>
                  ) : (
                    laneItems.map((cand) => (
                      <Card
                        key={cand.id}
                        draggable
                        onDragStart={() => setDraggingId(cand.id)}
                        onDragEnd={() => {
                          setDraggingId(null);
                          setOverStage(null);
                        }}
                        className={cn(
                          "cursor-grab p-3 shadow-card active:cursor-grabbing",
                          draggingId === cand.id && "opacity-50"
                        )}
                      >
                        <div className="flex items-start justify-between gap-2">
                          <div className="min-w-0">
                            <p className="truncate text-sm font-semibold text-foreground">
                              {cand.name}
                            </p>
                            <p className="truncate text-xs text-muted-foreground">
                              {cand.currentRole}
                            </p>
                          </div>
                          <GripVertical className="h-4 w-4 shrink-0 text-muted-foreground/60" />
                        </div>

                        <div className="mt-2.5 flex flex-wrap items-center gap-1.5">
                          <Badge variant="ai" className="text-[10px]">
                            {cand.matchScoreDemo}% demo
                          </Badge>
                          <Badge variant="outline" className="text-[10px]">
                            {cand.source}
                          </Badge>
                        </div>

                        <div className="mt-3">
                          <select
                            aria-label={`Move ${cand.name} to stage`}
                            value={cand.stage}
                            onChange={(e) => {
                              const next = e.target.value as PipelineStage;
                              moveCandidateStage(cand.id, next);
                              notify({
                                title: `Moved to ${next}`,
                                description: `${cand.name} updated.`,
                              });
                            }}
                            className="h-7 w-full rounded border border-input bg-background px-2 text-[11px] font-medium text-foreground"
                          >
                            {PIPELINE_STAGES.map((st) => (
                              <option key={st} value={st}>
                                Move to: {st}
                              </option>
                            ))}
                          </select>
                        </div>
                      </Card>
                    ))
                  )}
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
}
