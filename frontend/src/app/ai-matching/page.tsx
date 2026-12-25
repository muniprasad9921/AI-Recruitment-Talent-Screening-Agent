"use client";

import * as React from "react";
import { CheckCircle2, Quote, XCircle } from "lucide-react";
import { PageHeader } from "@/components/shared/page-header";
import { DemoNotice } from "@/components/shared/demo-notice";
import { SearchInput } from "@/components/shared/search-input";
import { Badge } from "@/components/ui/badge";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { useToast } from "@/components/ui/toast";
import { useDemoStore, type CandidateRecord } from "@/lib/demo-store";

export default function AiMatchingPage() {
  const { jobs, candidates, setMatchOverride } = useDemoStore();
  const { notify } = useToast();

  const [selectedJobId, setSelectedJobId] = React.useState("all");
  const [search, setSearch] = React.useState("");

  const matches = React.useMemo(() => {
    const q = search.trim().toLowerCase();
    return [...candidates]
      .filter((c) => {
        const okJob = selectedJobId === "all" || c.jobId === selectedJobId;
        const okQ =
          !q ||
          c.name.toLowerCase().includes(q) ||
          c.matchedSkillsDemo.some((s) => s.toLowerCase().includes(q));
        return okJob && okQ;
      })
      .sort((a, b) => b.matchScoreDemo - a.matchScoreDemo);
  }, [candidates, selectedJobId, search]);

  return (
    <div className="space-y-6">
      <PageHeader
        title="AI Matching"
        description="Inspect candidate-job fit scores, matched and missing skills, resume evidence, and explanations."
      />

      <DemoNotice
        aiPreview
        message="Scores, skill diffs, and quoted evidence below are static illustrative demo fixtures. Live hybrid pgvector + Gemini rubric scoring connects in a later phase."
      />

      <div className="flex flex-col gap-3 md:flex-row md:items-center md:justify-between">
        <SearchInput
          value={search}
          onChange={setSearch}
          placeholder="Search candidate or matched skill..."
          className="md:max-w-sm"
        />
        <label className="inline-flex items-center gap-2 rounded-md border border-input bg-card px-3 py-1.5 text-xs shadow-sm">
          <span className="font-medium text-muted-foreground">Job Rubric:</span>
          <select
            value={selectedJobId}
            onChange={(e) => setSelectedJobId(e.target.value)}
            className="bg-transparent font-medium text-foreground outline-none"
          >
            <option value="all">All Open Jobs</option>
            {jobs.map((j) => (
              <option key={j.id} value={j.id}>
                {j.title}
              </option>
            ))}
          </select>
        </label>
      </div>

      <div className="grid gap-5 lg:grid-cols-2">
        {matches.map((c) => {
          const jobTitle =
            jobs.find((j) => j.id === c.jobId)?.title ?? c.currentRole;
          const scoreVariant =
            c.matchScoreDemo >= 90
              ? "success"
              : c.matchScoreDemo >= 80
                ? "ai"
                : "warning";

          return (
            <Card key={c.id} className="shadow-card">
              <CardHeader className="flex flex-row items-start justify-between gap-3 space-y-0">
                <div>
                  <CardTitle>{c.name}</CardTitle>
                  <CardDescription>{jobTitle}</CardDescription>
                </div>
                <div className="flex flex-col items-end gap-1">
                  <Badge variant={scoreVariant} className="text-sm font-semibold">
                    {c.matchScoreDemo}% Match
                  </Badge>
                  <span className="text-[10px] text-muted-foreground">
                    Demo score
                  </span>
                </div>
              </CardHeader>
              <CardContent className="space-y-4">
                <p className="text-sm leading-relaxed text-foreground">
                  {c.matchExplanationDemo}
                </p>

                <div className="grid gap-3 sm:grid-cols-2">
                  <div className="space-y-1.5">
                    <p className="flex items-center gap-1 text-xs font-semibold text-success">
                      <CheckCircle2 className="h-3.5 w-3.5" />
                      Matching Skills
                    </p>
                    <div className="flex flex-wrap gap-1">
                      {c.matchedSkillsDemo.map((s) => (
                        <Badge key={s} variant="success" className="text-[10px]">
                          {s}
                        </Badge>
                      ))}
                    </div>
                  </div>
                  <div className="space-y-1.5">
                    <p className="flex items-center gap-1 text-xs font-semibold text-destructive">
                      <XCircle className="h-3.5 w-3.5" />
                      Missing / Gap Skills
                    </p>
                    <div className="flex flex-wrap gap-1">
                      {c.missingSkillsDemo.map((s) => (
                        <Badge
                          key={s}
                          variant="destructive"
                          className="text-[10px]"
                        >
                          {s}
                        </Badge>
                      ))}
                    </div>
                  </div>
                </div>

                <div className="space-y-1.5 rounded-lg border bg-muted/30 p-3">
                  <p className="flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
                    <Quote className="h-3 w-3" />
                    Sample Resume Evidence
                  </p>
                  {c.evidenceQuotesDemo.map((q) => (
                    <p
                      key={q}
                      className="text-xs italic leading-relaxed text-foreground"
                    >
                      {q}
                    </p>
                  ))}
                </div>

                <div className="flex flex-wrap items-center justify-between gap-2 border-t pt-3">
                  <span className="text-xs text-muted-foreground">
                    Human Override:
                  </span>
                  <select
                    aria-label={`Human fit override for ${c.name}`}
                    value={c.overrideTier ?? ""}
                    onChange={(e) => {
                      const val = e.target.value as CandidateRecord["overrideTier"];
                      setMatchOverride(c.id, val || undefined);
                      notify({
                        title: "Fit override logged (demo)",
                        description: `${c.name} → ${val || "Cleared"}`,
                      });
                    }}
                    className="h-8 rounded-md border border-input bg-card px-2.5 text-xs font-medium"
                  >
                    <option value="">No override</option>
                    <option value="Strong Fit">Strong Fit</option>
                    <option value="Good Fit">Good Fit</option>
                    <option value="Partial Fit">Partial Fit</option>
                    <option value="Hold">Hold</option>
                  </select>
                </div>
              </CardContent>
            </Card>
          );
        })}
      </div>
    </div>
  );
}
