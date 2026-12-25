"use client";

import * as React from "react";
import { CheckCircle2, Flag, PauseCircle, Plus, Trash2 } from "lucide-react";
import { PageHeader } from "@/components/shared/page-header";
import { DemoNotice } from "@/components/shared/demo-notice";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { useToast } from "@/components/ui/toast";
import { useDemoStore, type ScreeningSessionRecord } from "@/lib/demo-store";

export default function ScreeningPage() {
  const {
    screeningQuestions,
    screeningSessions,
    addScreeningQuestion,
    removeScreeningQuestion,
    reviewScreeningSession,
  } = useDemoStore();
  const { notify } = useToast();

  const [newQuestion, setNewQuestion] = React.useState("");
  const [newFocus, setNewFocus] = React.useState("Role Competency");
  const [selectedSessionId, setSelectedSessionId] = React.useState(
    screeningSessions[0]?.id ?? ""
  );
  const [reviewNote, setReviewNote] = React.useState("");

  const activeSession =
    screeningSessions.find((s) => s.id === selectedSessionId) ??
    screeningSessions[0];

  const handleAddQ = (e: React.FormEvent) => {
    e.preventDefault();
    if (newQuestion.trim().length < 8) return;
    addScreeningQuestion(newQuestion.trim(), newFocus.trim() || "General");
    setNewQuestion("");
    notify({ title: "Screening question added (demo)" });
  };

  const handleDecision = (status: ScreeningSessionRecord["status"]) => {
    if (!activeSession) return;
    reviewScreeningSession(
      activeSession.id,
      status,
      reviewNote.trim() || activeSession.recruiterNote
    );
    setReviewNote("");
    notify({
      title: `Screening marked ${status.replace("_", " ")}`,
      description: activeSession.candidateName,
    });
  };

  return (
    <div className="space-y-6">
      <PageHeader
        title="Screening Assistant"
        description="Configure screening questions, review candidate responses, and record recruiter decisions."
      />

      <DemoNotice
        aiPreview
        message="Questions and summaries are demo preview templates. Live adaptive Gemini screening conversations and guardrails arrive in the AI screening phase."
      />

      <div className="grid gap-6 xl:grid-cols-12">
        {/* Question Bank */}
        <Card className="shadow-card xl:col-span-5">
          <CardHeader>
            <CardTitle>Demo Question Bank</CardTitle>
            <CardDescription>
              Edit structured screening prompts before launching live campaigns.
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="space-y-2.5">
              {screeningQuestions.map((q, idx) => (
                <div
                  key={q.id}
                  className="flex items-start justify-between gap-2 rounded-lg border bg-muted/25 p-3"
                >
                  <div className="space-y-1">
                    <Badge variant="outline" className="text-[10px]">
                      Q{idx + 1} · {q.focus}
                    </Badge>
                    <p className="text-xs leading-relaxed text-foreground">
                      {q.question}
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => removeScreeningQuestion(q.id)}
                    aria-label="Remove question"
                    className="rounded p-1 text-muted-foreground hover:bg-destructive/10 hover:text-destructive"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                </div>
              ))}
            </div>

            <form onSubmit={handleAddQ} className="space-y-2 border-t pt-3">
              <Input
                value={newFocus}
                onChange={(e) => setNewFocus(e.target.value)}
                placeholder="Focus area (e.g. System Design)"
              />
              <Textarea
                value={newQuestion}
                onChange={(e) => setNewQuestion(e.target.value)}
                placeholder="Add a custom screening question..."
                className="min-h-[72px]"
              />
              <Button type="submit" size="sm">
                <Plus className="h-3.5 w-3.5" />
                Add Question
              </Button>
            </form>
          </CardContent>
        </Card>

        {/* Sessions & Review */}
        <div className="space-y-4 xl:col-span-7">
          <div className="flex flex-wrap gap-2">
            {screeningSessions.map((s) => (
              <Button
                key={s.id}
                size="sm"
                variant={activeSession?.id === s.id ? "default" : "outline"}
                onClick={() => setSelectedSessionId(s.id)}
              >
                {s.candidateName}
              </Button>
            ))}
          </div>

          {activeSession && (
            <Card className="shadow-card">
              <CardHeader className="flex flex-row items-start justify-between gap-2 space-y-0">
                <div>
                  <CardTitle>{activeSession.candidateName}</CardTitle>
                  <CardDescription>{activeSession.jobTitle}</CardDescription>
                </div>
                <Badge
                  variant={
                    activeSession.status === "approved"
                      ? "success"
                      : activeSession.status === "flagged"
                        ? "destructive"
                        : activeSession.status === "hold"
                          ? "warning"
                          : "ai"
                  }
                  className="capitalize"
                >
                  {activeSession.status.replace("_", " ")}
                </Badge>
              </CardHeader>
              <CardContent className="space-y-5">
                <div className="rounded-lg border border-primary/20 bg-accent/50 p-3.5 text-xs">
                  <p className="font-semibold text-primary">
                    Summary Preview (Demo)
                  </p>
                  <p className="mt-1 leading-relaxed text-foreground">
                    {activeSession.demoSummary}
                  </p>
                </div>

                <div className="space-y-3">
                  <h4 className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                    Candidate Responses
                  </h4>
                  {activeSession.responses.map((r, i) => (
                    <div key={i} className="space-y-1.5 rounded-lg border p-3.5">
                      <p className="text-xs font-semibold text-foreground">
                        {r.question}
                      </p>
                      <p className="text-xs leading-relaxed text-muted-foreground">
                        {r.answer}
                      </p>
                    </div>
                  ))}
                </div>

                <div className="space-y-2 border-t pt-4">
                  <label className="text-xs font-semibold text-foreground">
                    Recruiter Review Note
                  </label>
                  <Textarea
                    value={reviewNote}
                    onChange={(e) => setReviewNote(e.target.value)}
                    placeholder={
                      activeSession.recruiterNote ||
                      "Record your review decision note..."
                    }
                    className="min-h-[72px]"
                  />
                  <div className="flex flex-wrap gap-2">
                    <Button
                      size="sm"
                      onClick={() => handleDecision("approved")}
                    >
                      <CheckCircle2 className="h-3.5 w-3.5" />
                      Approve &amp; Advance
                    </Button>
                    <Button
                      size="sm"
                      variant="outline"
                      onClick={() => handleDecision("hold")}
                    >
                      <PauseCircle className="h-3.5 w-3.5" />
                      Hold
                    </Button>
                    <Button
                      size="sm"
                      variant="destructive"
                      onClick={() => handleDecision("flagged")}
                    >
                      <Flag className="h-3.5 w-3.5" />
                      Flag for Follow-up
                    </Button>
                  </div>
                </div>
              </CardContent>
            </Card>
          )}
        </div>
      </div>
    </div>
  );
}
