"use client";

import * as React from "react";
import { FileText, Mail, MapPin, Phone, Plus, Trash2 } from "lucide-react";
import { PageHeader } from "@/components/shared/page-header";
import { DemoNotice } from "@/components/shared/demo-notice";
import { SearchInput } from "@/components/shared/search-input";
import { FilterBar } from "@/components/shared/filter-bar";
import { DataTable, type ColumnDef } from "@/components/shared/data-table";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { DrawerPanel, DrawerRoot } from "@/components/ui/drawer";
import {
  TabsList,
  TabsPanel,
  TabsRoot,
  TabsTrigger,
} from "@/components/ui/tabs";
import { ConfirmDialog } from "@/components/ui/confirm-dialog";
import { useToast } from "@/components/ui/toast";
import {
  PIPELINE_STAGES,
  useDemoStore,
  type CandidateRecord,
} from "@/lib/demo-store";

export default function CandidatesPage() {
  const { jobs, candidates, addCandidateNote, deleteCandidate } =
    useDemoStore();
  const { notify } = useToast();

  const [search, setSearch] = React.useState("");
  const [stageFilter, setStageFilter] = React.useState("all");
  const [sourceFilter, setSourceFilter] = React.useState("all");
  const [selectedId, setSelectedId] = React.useState<string | null>(null);
  const [noteInput, setNoteInput] = React.useState("");
  const [deleteTarget, setDeleteTarget] =
    React.useState<CandidateRecord | null>(null);

  const active = selectedId
    ? candidates.find((c) => c.id === selectedId) ?? null
    : null;

  const filtered = React.useMemo(() => {
    const q = search.trim().toLowerCase();
    return candidates.filter((c) => {
      const okQ =
        !q ||
        c.name.toLowerCase().includes(q) ||
        c.email.toLowerCase().includes(q) ||
        c.skills.some((s) => s.toLowerCase().includes(q)) ||
        c.currentRole.toLowerCase().includes(q);
      const okStage = stageFilter === "all" || c.stage === stageFilter;
      const okSource = sourceFilter === "all" || c.source === sourceFilter;
      return okQ && okStage && okSource;
    });
  }, [candidates, search, stageFilter, sourceFilter]);

  const columns: ColumnDef<CandidateRecord>[] = [
    {
      key: "name",
      header: "Candidate",
      sortable: true,
      sortValue: (c) => c.name,
      render: (c) => (
        <div>
          <p className="font-medium text-foreground">{c.name}</p>
          <p className="text-xs text-muted-foreground">{c.email}</p>
        </div>
      ),
    },
    {
      key: "role",
      header: "Current Role",
      sortable: true,
      sortValue: (c) => c.currentRole,
      render: (c) => (
        <div>
          <p className="text-sm text-foreground">{c.currentRole}</p>
          <p className="text-xs text-muted-foreground">
            {c.currentCompany} · {c.yearsExp} yrs
          </p>
        </div>
      ),
    },
    {
      key: "stage",
      header: "Stage",
      sortable: true,
      sortValue: (c) => c.stage,
      render: (c) => <Badge variant="secondary">{c.stage}</Badge>,
    },
    {
      key: "skills",
      header: "Top Skills",
      render: (c) => (
        <div className="flex flex-wrap gap-1">
          {c.skills.slice(0, 3).map((skill) => (
            <Badge key={skill} variant="outline" className="text-[10px]">
              {skill}
            </Badge>
          ))}
        </div>
      ),
    },
    {
      key: "match",
      header: "Match (Demo)",
      sortable: true,
      sortValue: (c) => c.matchScoreDemo,
      render: (c) => <Badge variant="ai">{c.matchScoreDemo}%</Badge>,
    },
    {
      key: "source",
      header: "Source",
      render: (c) => (
        <span className="text-xs text-muted-foreground">{c.source}</span>
      ),
    },
  ];

  const handleAddNote = (e: React.FormEvent) => {
    e.preventDefault();
    if (!active || noteInput.trim().length < 2) return;
    addCandidateNote(active.id, noteInput.trim());
    setNoteInput("");
    notify({ title: "Recruiter note saved (demo)" });
  };

  return (
    <div className="space-y-6">
      <PageHeader
        title="Candidates"
        description="Searchable talent directory with full profile drawers, resume preview, history, and notes."
      />

      <DemoNotice />

      <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
        <SearchInput
          value={search}
          onChange={setSearch}
          placeholder="Search name, email, role, or skill..."
          className="lg:max-w-sm"
        />
        <FilterBar
          hasActiveFilters={
            search !== "" || stageFilter !== "all" || sourceFilter !== "all"
          }
          onReset={() => {
            setSearch("");
            setStageFilter("all");
            setSourceFilter("all");
          }}
          filters={[
            {
              id: "stage",
              label: "Stage",
              value: stageFilter,
              onChange: setStageFilter,
              options: [
                { label: "All Stages", value: "all" },
                ...PIPELINE_STAGES.map((s) => ({ label: s, value: s })),
              ],
            },
            {
              id: "source",
              label: "Source",
              value: sourceFilter,
              onChange: setSourceFilter,
              options: [
                { label: "All Sources", value: "all" },
                { label: "Referral", value: "Referral" },
                { label: "LinkedIn", value: "LinkedIn" },
                { label: "Careers Page", value: "Careers Page" },
                { label: "Job Board", value: "Job Board" },
                { label: "Agency", value: "Agency" },
              ],
            },
          ]}
        />
      </div>

      <DataTable
        data={filtered}
        columns={columns}
        onRowClick={(row) => setSelectedId(row.id)}
      />

      {/* Candidate Profile Drawer */}
      <DrawerRoot
        open={active !== null}
        onOpenChange={(open) => {
          if (!open) setSelectedId(null);
        }}
      >
        <DrawerPanel
          side="right"
          title={active?.name ?? "Candidate Profile"}
          description={
            active
              ? `${active.currentRole} at ${active.currentCompany}`
              : undefined
          }
          className="max-w-xl"
        >
          {active && (
            <div className="space-y-5 p-5">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex flex-wrap items-center gap-2">
                  <Badge variant="secondary">{active.stage}</Badge>
                  <Badge variant="ai">{active.matchScoreDemo}% demo match</Badge>
                </div>
                <Button
                  variant="destructive"
                  size="sm"
                  onClick={() => setDeleteTarget(active)}
                >
                  <Trash2 className="h-3.5 w-3.5" />
                  Remove
                </Button>
              </div>

              <div className="grid gap-2 rounded-lg border bg-muted/30 p-3.5 text-xs sm:grid-cols-2">
                <div className="flex items-center gap-2 text-foreground">
                  <Mail className="h-3.5 w-3.5 text-muted-foreground" />
                  {active.email}
                </div>
                <div className="flex items-center gap-2 text-foreground">
                  <Phone className="h-3.5 w-3.5 text-muted-foreground" />
                  {active.phone}
                </div>
                <div className="flex items-center gap-2 text-foreground">
                  <MapPin className="h-3.5 w-3.5 text-muted-foreground" />
                  {active.location}
                </div>
                <div className="text-muted-foreground">
                  Target:{" "}
                  <span className="font-medium text-foreground">
                    {jobs.find((j) => j.id === active.jobId)?.title ?? "—"}
                  </span>
                </div>
              </div>

              <TabsRoot defaultValue="overview">
                <TabsList className="w-full justify-start">
                  <TabsTrigger value="overview">Overview</TabsTrigger>
                  <TabsTrigger value="resume">Resume</TabsTrigger>
                  <TabsTrigger value="history">History</TabsTrigger>
                  <TabsTrigger value="notes">
                    Notes ({active.notes.length})
                  </TabsTrigger>
                </TabsList>

                <TabsPanel value="overview" className="space-y-4">
                  <div>
                    <h4 className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                      Summary
                    </h4>
                    <p className="mt-1 text-sm leading-relaxed text-foreground">
                      {active.summary}
                    </p>
                  </div>
                  <div>
                    <h4 className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                      Skills
                    </h4>
                    <div className="mt-2 flex flex-wrap gap-1.5">
                      {active.skills.map((s) => (
                        <Badge key={s} variant="outline">
                          {s}
                        </Badge>
                      ))}
                    </div>
                  </div>
                  <div className="space-y-2.5">
                    <h4 className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                      Experience
                    </h4>
                    {active.experience.map((exp) => (
                      <div
                        key={`${exp.company}-${exp.role}`}
                        className="rounded-md border p-3 text-sm"
                      >
                        <div className="flex items-center justify-between gap-2">
                          <span className="font-medium text-foreground">
                            {exp.role}
                          </span>
                          <span className="text-xs text-muted-foreground">
                            {exp.period}
                          </span>
                        </div>
                        <p className="text-xs font-medium text-primary">
                          {exp.company}
                        </p>
                        <p className="mt-1 text-xs text-muted-foreground">
                          {exp.summary}
                        </p>
                      </div>
                    ))}
                  </div>
                </TabsPanel>

                <TabsPanel value="resume" className="space-y-3">
                  <div className="flex items-center justify-between rounded-md border bg-muted/30 px-3 py-2 text-xs">
                    <span className="flex items-center gap-2 font-medium">
                      <FileText className="h-4 w-4 text-primary" />
                      {active.resumeFileName}
                    </span>
                    <Badge variant="outline">Demo Preview</Badge>
                  </div>
                  <pre className="whitespace-pre-wrap rounded-lg border bg-card p-4 font-mono text-xs leading-relaxed text-foreground">
                    {active.resumeTextPreview}
                  </pre>
                </TabsPanel>

                <TabsPanel value="history" className="space-y-2.5">
                  {active.applicationHistory.map((h, idx) => (
                    <div
                      key={`${h.jobTitle}-${idx}`}
                      className="flex items-center justify-between rounded-md border px-3 py-2.5 text-sm"
                    >
                      <div>
                        <p className="font-medium text-foreground">
                          {h.jobTitle}
                        </p>
                        <p className="text-xs text-muted-foreground">{h.date}</p>
                      </div>
                      <Badge variant="secondary">{h.stage}</Badge>
                    </div>
                  ))}
                </TabsPanel>

                <TabsPanel value="notes" className="space-y-4">
                  <form onSubmit={handleAddNote} className="space-y-2">
                    <Textarea
                      value={noteInput}
                      onChange={(e) => setNoteInput(e.target.value)}
                      placeholder="Add a recruiter note for the hiring team..."
                      className="min-h-[80px]"
                    />
                    <Button type="submit" size="sm">
                      <Plus className="h-3.5 w-3.5" />
                      Add Note
                    </Button>
                  </form>

                  <div className="space-y-2">
                    {active.notes.length === 0 ? (
                      <p className="text-xs text-muted-foreground">
                        No notes recorded yet.
                      </p>
                    ) : (
                      active.notes.map((n) => (
                        <div
                          key={n.id}
                          className="rounded-md border bg-muted/25 p-3 text-sm"
                        >
                          <div className="flex items-center justify-between text-xs text-muted-foreground">
                            <span className="font-medium text-foreground">
                              {n.author}
                            </span>
                            <span>{n.createdAt}</span>
                          </div>
                          <p className="mt-1 text-xs leading-relaxed text-foreground">
                            {n.text}
                          </p>
                        </div>
                      ))
                    )}
                  </div>
                </TabsPanel>
              </TabsRoot>
            </div>
          )}
        </DrawerPanel>
      </DrawerRoot>

      <ConfirmDialog
        open={deleteTarget !== null}
        onOpenChange={(open) => {
          if (!open) setDeleteTarget(null);
        }}
        title="Remove candidate record?"
        description={`Delete "${deleteTarget?.name ?? ""}" from the local demo store?`}
        confirmLabel="Remove"
        onConfirm={() => {
          if (deleteTarget) {
            deleteCandidate(deleteTarget.id);
            setSelectedId(null);
            notify({
              title: "Candidate removed (demo)",
              description: deleteTarget.name,
              kind: "warning",
            });
          }
        }}
      />
    </div>
  );
}
