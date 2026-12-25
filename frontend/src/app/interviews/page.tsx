"use client";

import * as React from "react";
import { CalendarDays, ClipboardList, Plus, Star, Video } from "lucide-react";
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
import { ModalContent, ModalRoot, ModalTrigger } from "@/components/ui/modal";
import { useToast } from "@/components/ui/toast";
import { useDemoStore, type InterviewRecord } from "@/lib/demo-store";

export default function InterviewsPage() {
  const { interviews, jobs, candidates, addInterview, submitScorecard } =
    useDemoStore();
  const { notify } = useToast();

  const [scheduleOpen, setScheduleOpen] = React.useState(false);
  const [scoreTarget, setScoreTarget] = React.useState<InterviewRecord | null>(
    null
  );

  // Schedule form
  const [candidateName, setCandidateName] = React.useState(
    candidates[0]?.name ?? ""
  );
  const [jobTitle, setJobTitle] = React.useState(jobs[0]?.title ?? "");
  const [stage, setStage] = React.useState("Technical Panel");
  const [date, setDate] = React.useState("2026-12-27");
  const [time, setTime] = React.useState("11:00 AM");
  const [interviewer, setInterviewer] = React.useState("Elena Vance");
  const [format, setFormat] =
    React.useState<InterviewRecord["format"]>("Video");

  // Scorecard form
  const [technical, setTechnical] = React.useState(4);
  const [communication, setCommunication] = React.useState(4);
  const [problemSolving, setProblemSolving] = React.useState(4);
  const [recommendation, setRecommendation] =
    React.useState<NonNullable<InterviewRecord["scorecard"]>["recommendation"]>(
      "Yes"
    );
  const [notes, setNotes] = React.useState("");

  const calendarDays = React.useMemo(
    () =>
      [
        "2026-12-21",
        "2026-12-22",
        "2026-12-23",
        "2026-12-24",
        "2026-12-25",
        "2026-12-26",
        "2026-12-27",
      ].map((d) => ({
        date: d,
        label: new Date(`${d}T12:00:00`).toLocaleDateString("en-US", {
          weekday: "short",
          month: "short",
          day: "numeric",
        }),
        items: interviews.filter((i) => i.date === d),
      })),
    [interviews]
  );

  const handleSchedule = (e: React.FormEvent) => {
    e.preventDefault();
    if (!candidateName.trim() || !jobTitle.trim() || !date) return;
    addInterview({
      candidateName: candidateName.trim(),
      jobTitle: jobTitle.trim(),
      stage,
      date,
      time,
      interviewer,
      format,
    });
    notify({
      title: "Interview scheduled (demo)",
      description: `${candidateName} on ${date} at ${time}`,
    });
    setScheduleOpen(false);
  };

  const handleScoreSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!scoreTarget) return;
    submitScorecard(scoreTarget.id, {
      technical,
      communication,
      problemSolving,
      recommendation,
      notes: notes.trim() || "Submitted via demo scorecard.",
    });
    notify({
      title: "Scorecard saved (demo)",
      description: `${scoreTarget.candidateName} — ${recommendation}`,
    });
    setScoreTarget(null);
    setNotes("");
  };

  return (
    <div className="space-y-6">
      <PageHeader
        title="Interviews"
        description="Weekly interview calendar, scheduling workflow, and structured feedback scorecards."
        actions={
          <ModalRoot open={scheduleOpen} onOpenChange={setScheduleOpen}>
            <ModalTrigger asChild>
              <Button size="sm">
                <Plus className="h-4 w-4" />
                Schedule Interview
              </Button>
            </ModalTrigger>
            <ModalContent
              title="Schedule Interview"
              description="Adds an interview slot directly to the demo calendar."
            >
              <form onSubmit={handleSchedule} className="space-y-3">
                <div className="space-y-1">
                  <label className="text-xs font-medium">Candidate</label>
                  <Input
                    value={candidateName}
                    onChange={(e) => setCandidateName(e.target.value)}
                    required
                  />
                </div>
                <div className="space-y-1">
                  <label className="text-xs font-medium">Job Role</label>
                  <Input
                    value={jobTitle}
                    onChange={(e) => setJobTitle(e.target.value)}
                    required
                  />
                </div>
                <div className="grid grid-cols-2 gap-3">
                  <div className="space-y-1">
                    <label className="text-xs font-medium">Date</label>
                    <Input
                      type="date"
                      value={date}
                      onChange={(e) => setDate(e.target.value)}
                      required
                    />
                  </div>
                  <div className="space-y-1">
                    <label className="text-xs font-medium">Time</label>
                    <Input
                      value={time}
                      onChange={(e) => setTime(e.target.value)}
                      required
                    />
                  </div>
                </div>
                <div className="grid grid-cols-2 gap-3">
                  <div className="space-y-1">
                    <label className="text-xs font-medium">Stage</label>
                    <Input
                      value={stage}
                      onChange={(e) => setStage(e.target.value)}
                    />
                  </div>
                  <div className="space-y-1">
                    <label className="text-xs font-medium">Format</label>
                    <select
                      value={format}
                      onChange={(e) =>
                        setFormat(e.target.value as InterviewRecord["format"])
                      }
                      className="flex h-9 w-full rounded-md border border-input bg-card px-3 text-sm"
                    >
                      <option value="Video">Video</option>
                      <option value="Onsite">Onsite</option>
                      <option value="Phone">Phone</option>
                    </select>
                  </div>
                </div>
                <div className="space-y-1">
                  <label className="text-xs font-medium">Interviewer</label>
                  <Input
                    value={interviewer}
                    onChange={(e) => setInterviewer(e.target.value)}
                  />
                </div>
                <div className="flex justify-end gap-2 pt-2">
                  <Button
                    type="button"
                    variant="outline"
                    onClick={() => setScheduleOpen(false)}
                  >
                    Cancel
                  </Button>
                  <Button type="submit">Confirm Slot</Button>
                </div>
              </form>
            </ModalContent>
          </ModalRoot>
        }
      />

      <DemoNotice />

      {/* Weekly Calendar Grid */}
      <Card className="shadow-card">
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <CalendarDays className="h-4 w-4 text-primary" />
            Weekly Calendar (Dec 21 – Dec 27, 2026)
          </CardTitle>
          <CardDescription>
            Live reflection of scheduled demo interviews.
          </CardDescription>
        </CardHeader>
        <CardContent>
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-7">
            {calendarDays.map((day) => (
              <div
                key={day.date}
                className="min-h-[140px] rounded-lg border bg-muted/25 p-2.5"
              >
                <p className="mb-2 text-[11px] font-semibold text-foreground">
                  {day.label}
                </p>
                <div className="space-y-1.5">
                  {day.items.length === 0 ? (
                    <p className="text-[11px] text-muted-foreground">No slots</p>
                  ) : (
                    day.items.map((item) => (
                      <div
                        key={item.id}
                        className="rounded-md border border-primary/20 bg-card p-2 text-[11px] shadow-sm"
                      >
                        <p className="font-semibold text-foreground">
                          {item.time}
                        </p>
                        <p className="truncate text-foreground">
                          {item.candidateName}
                        </p>
                        <p className="truncate text-muted-foreground">
                          {item.stage}
                        </p>
                      </div>
                    ))
                  )}
                </div>
              </div>
            ))}
          </div>
        </CardContent>
      </Card>

      {/* Upcoming & Completed Interviews */}
      <div className="grid gap-4 md:grid-cols-2">
        {interviews.map((iv) => (
          <Card key={iv.id} className="shadow-card">
            <CardHeader className="flex flex-row items-start justify-between gap-2 space-y-0">
              <div>
                <CardTitle className="text-sm">{iv.candidateName}</CardTitle>
                <CardDescription className="text-xs">
                  {iv.jobTitle} · {iv.stage}
                </CardDescription>
              </div>
              <Badge
                variant={
                  iv.status === "completed" ? "success" : "warning"
                }
                className="capitalize"
              >
                {iv.status}
              </Badge>
            </CardHeader>
            <CardContent className="space-y-3 text-xs">
              <div className="flex flex-wrap items-center gap-3 text-muted-foreground">
                <span>
                  {iv.date} at {iv.time}
                </span>
                <span className="inline-flex items-center gap-1">
                  <Video className="h-3.5 w-3.5" />
                  {iv.format}
                </span>
                <span>Interviewer: {iv.interviewer}</span>
              </div>

              {iv.scorecard ? (
                <div className="rounded-md border bg-muted/30 p-3 space-y-1">
                  <div className="flex items-center justify-between">
                    <span className="flex items-center gap-1 font-semibold text-foreground">
                      <Star className="h-3.5 w-3.5 text-warning" />
                      Scorecard Submitted
                    </span>
                    <Badge variant="success">
                      {iv.scorecard.recommendation}
                    </Badge>
                  </div>
                  <p className="text-muted-foreground">
                    Tech {iv.scorecard.technical}/5 · Comm{" "}
                    {iv.scorecard.communication}/5 · Problem Solving{" "}
                    {iv.scorecard.problemSolving}/5
                  </p>
                  <p className="text-foreground">{iv.scorecard.notes}</p>
                </div>
              ) : (
                <Button
                  size="sm"
                  variant="outline"
                  onClick={() => setScoreTarget(iv)}
                >
                  <ClipboardList className="h-3.5 w-3.5" />
                  Submit Feedback Scorecard
                </Button>
              )}
            </CardContent>
          </Card>
        ))}
      </div>

      {/* Scorecard Modal */}
      <ModalRoot
        open={scoreTarget !== null}
        onOpenChange={(open) => {
          if (!open) setScoreTarget(null);
        }}
      >
        <ModalContent
          title="Interview Feedback Scorecard"
          description={
            scoreTarget
              ? `${scoreTarget.candidateName} — ${scoreTarget.stage}`
              : undefined
          }
        >
          <form onSubmit={handleScoreSubmit} className="space-y-3">
            <div className="grid grid-cols-3 gap-2">
              <label className="space-y-1 text-xs">
                <span className="font-medium">Technical (1-5)</span>
                <Input
                  type="number"
                  min={1}
                  max={5}
                  value={technical}
                  onChange={(e) => setTechnical(Number(e.target.value))}
                />
              </label>
              <label className="space-y-1 text-xs">
                <span className="font-medium">Comm (1-5)</span>
                <Input
                  type="number"
                  min={1}
                  max={5}
                  value={communication}
                  onChange={(e) => setCommunication(Number(e.target.value))}
                />
              </label>
              <label className="space-y-1 text-xs">
                <span className="font-medium">Problem (1-5)</span>
                <Input
                  type="number"
                  min={1}
                  max={5}
                  value={problemSolving}
                  onChange={(e) => setProblemSolving(Number(e.target.value))}
                />
              </label>
            </div>
            <label className="block space-y-1 text-xs">
              <span className="font-medium">Recommendation</span>
              <select
                value={recommendation}
                onChange={(e) =>
                  setRecommendation(
                    e.target.value as NonNullable<
                      InterviewRecord["scorecard"]
                    >["recommendation"]
                  )
                }
                className="flex h-9 w-full rounded-md border border-input bg-card px-3 text-sm"
              >
                <option value="Strong Yes">Strong Yes</option>
                <option value="Yes">Yes</option>
                <option value="Hold">Hold</option>
                <option value="No">No</option>
              </select>
            </label>
            <label className="block space-y-1 text-xs">
              <span className="font-medium">Feedback Notes</span>
              <Textarea
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
                placeholder="Summarize strengths, concerns, and evidence..."
              />
            </label>
            <div className="flex justify-end gap-2 pt-2">
              <Button
                type="button"
                variant="outline"
                onClick={() => setScoreTarget(null)}
              >
                Cancel
              </Button>
              <Button type="submit">Save Scorecard</Button>
            </div>
          </form>
        </ModalContent>
      </ModalRoot>
    </div>
  );
}
