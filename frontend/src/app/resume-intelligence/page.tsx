"use client";

import * as React from "react";
import {
  AlertCircle,
  CheckCircle2,
  FileText,
  RefreshCw,
  UploadCloud,
} from "lucide-react";
import { PageHeader } from "@/components/shared/page-header";
import { DemoNotice } from "@/components/shared/demo-notice";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { useToast } from "@/components/ui/toast";
import { useDemoStore, type ResumeUploadRecord } from "@/lib/demo-store";
import { cn } from "@/lib/utils";

function formatBytes(bytes: number) {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${Math.round(bytes / 1024)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

export default function ResumeIntelligencePage() {
  const { resumes, addResumeUpload, updateResumeUpload } = useDemoStore();
  const { notify } = useToast();

  const [dragActive, setDragActive] = React.useState(false);
  const [uploadError, setUploadError] = React.useState<string | null>(null);
  const fileInputRef = React.useRef<HTMLInputElement | null>(null);

  const simulateProcessing = (files: FileList | File[]) => {
    setUploadError(null);
    const list = Array.from(files);

    for (const file of list) {
      const lower = file.name.toLowerCase();
      const isPdf = lower.endsWith(".pdf");
      const isDocx = lower.endsWith(".docx");
      if (!isPdf && !isDocx) {
        setUploadError(
          `Unsupported file "${file.name}". Please upload PDF or DOCX files only.`
        );
        continue;
      }
      if (file.size > 10 * 1024 * 1024) {
        setUploadError(`"${file.name}" exceeds the 10 MB upload limit.`);
        continue;
      }

      const id = `res_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`;
      const baseName = file.name.replace(/\.(pdf|docx)$/i, "").replace(/[_-]+/g, " ");
      const record: ResumeUploadRecord = {
        id,
        fileName: file.name,
        fileType: isPdf ? "PDF" : "DOCX",
        sizeLabel: formatBytes(file.size),
        status: "processing",
        progress: 20,
        candidateName: baseName || "Uploaded Candidate",
        extractedSkills: [],
        experienceYears: 0,
        uploadedAt: "Just now",
      };
      addResumeUpload(record);
      notify({
        title: "Upload queued (demo simulation)",
        description: `${file.name} — real parser connects in backend phase.`,
        kind: "info",
      });

      window.setTimeout(() => {
        updateResumeUpload(id, { progress: 65 });
      }, 650);

      window.setTimeout(() => {
        updateResumeUpload(id, {
          status: "completed",
          progress: 100,
          extractedSkills: ["Python", "SQL", "TypeScript", "API Design"],
          experienceYears: 5,
        });
      }, 1500);
    }
  };

  return (
    <div className="space-y-6">
      <PageHeader
        title="Resume Intelligence"
        description="Drag-and-drop PDF and DOCX resume upload queue with extraction preview."
      />

      <DemoNotice
        aiPreview
        message="File validation and progress UI work locally, while text extraction and skill tagging are simulated demo placeholders. Live PyMuPDF + Gemini parsing connects in the backend phase."
      />

      {/* Dropzone */}
      <Card
        onDragOver={(e) => {
          e.preventDefault();
          setDragActive(true);
        }}
        onDragLeave={() => setDragActive(false)}
        onDrop={(e) => {
          e.preventDefault();
          setDragActive(false);
          if (e.dataTransfer.files?.length) {
            simulateProcessing(e.dataTransfer.files);
          }
        }}
        className={cn(
          "border-2 border-dashed p-8 text-center transition-colors",
          dragActive
            ? "border-primary bg-accent/60"
            : "border-border bg-card hover:border-primary/50"
        )}
      >
        <input
          ref={fileInputRef}
          type="file"
          accept=".pdf,.docx"
          multiple
          className="hidden"
          onChange={(e) => {
            if (e.target.files?.length) {
              simulateProcessing(e.target.files);
              e.target.value = "";
            }
          }}
        />
        <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-full bg-primary/10 text-primary">
          <UploadCloud className="h-6 w-6" />
        </div>
        <h3 className="mt-4 text-sm font-semibold text-foreground">
          Drop PDF or DOCX resumes here
        </h3>
        <p className="mt-1 text-xs text-muted-foreground">
          Up to 10 MB per file. Multiple files supported (demo queue simulation).
        </p>
        <div className="mt-4 flex justify-center">
          <Button
            size="sm"
            onClick={() => fileInputRef.current?.click()}
          >
            Select Files
          </Button>
        </div>
        {uploadError && (
          <p className="mx-auto mt-4 max-w-md rounded-md border border-destructive/30 bg-destructive/10 px-3 py-2 text-xs text-destructive">
            {uploadError}
          </p>
        )}
      </Card>

      {/* Queue & Extracted Output */}
      <div className="grid gap-4 lg:grid-cols-2">
        {resumes.map((rec) => (
          <Card key={rec.id} className="shadow-card">
            <CardHeader className="flex flex-row items-start justify-between gap-3 space-y-0">
              <div className="flex min-w-0 items-start gap-3">
                <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-md bg-muted text-primary">
                  <FileText className="h-4 w-4" />
                </div>
                <div className="min-w-0">
                  <CardTitle className="truncate text-sm">
                    {rec.fileName}
                  </CardTitle>
                  <CardDescription className="text-xs">
                    {rec.fileType} · {rec.sizeLabel} · {rec.uploadedAt}
                  </CardDescription>
                </div>
              </div>
              <Badge
                variant={
                  rec.status === "completed"
                    ? "success"
                    : rec.status === "failed"
                      ? "destructive"
                      : "ai"
                }
                className="capitalize"
              >
                {rec.status}
              </Badge>
            </CardHeader>
            <CardContent className="space-y-3">
              {/* Progress bar */}
              <div className="space-y-1">
                <div className="flex justify-between text-[11px] text-muted-foreground">
                  <span>Processing status (demo)</span>
                  <span>{rec.progress}%</span>
                </div>
                <div className="h-2 w-full overflow-hidden rounded-full bg-muted">
                  <div
                    className={cn(
                      "h-full rounded-full transition-all duration-500",
                      rec.status === "failed"
                        ? "bg-destructive"
                        : rec.status === "completed"
                          ? "bg-success"
                          : "bg-primary"
                    )}
                    style={{ width: `${rec.progress}%` }}
                  />
                </div>
              </div>

              {rec.status === "failed" && rec.errorMessage && (
                <div className="flex items-start justify-between gap-3 rounded-md border border-destructive/25 bg-destructive/5 p-3 text-xs text-destructive">
                  <div className="flex items-start gap-2">
                    <AlertCircle className="mt-0.5 h-3.5 w-3.5 shrink-0" />
                    <span>{rec.errorMessage}</span>
                  </div>
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={() => {
                      updateResumeUpload(rec.id, {
                        status: "completed",
                        progress: 100,
                        errorMessage: undefined,
                        candidateName: "Demo OCR Recovered Sample",
                        extractedSkills: ["Design", "Figma", "Research"],
                        experienceYears: 6,
                      });
                      notify({
                        title: "Retry simulated (demo)",
                        description: rec.fileName,
                      });
                    }}
                  >
                    <RefreshCw className="h-3 w-3" />
                    Retry
                  </Button>
                </div>
              )}

              {rec.status === "completed" && (
                <div className="space-y-2 rounded-md border bg-muted/25 p-3 text-xs">
                  <div className="flex items-center justify-between">
                    <span className="flex items-center gap-1.5 font-medium text-foreground">
                      <CheckCircle2 className="h-3.5 w-3.5 text-success" />
                      {rec.candidateName}
                    </span>
                    <span className="text-muted-foreground">
                      ~{rec.experienceYears} yrs exp (demo)
                    </span>
                  </div>
                  <div className="flex flex-wrap gap-1">
                    {rec.extractedSkills.map((skill) => (
                      <Badge key={skill} variant="outline" className="text-[10px]">
                        {skill}
                      </Badge>
                    ))}
                  </div>
                </div>
              )}
            </CardContent>
          </Card>
        ))}
      </div>
    </div>
  );
}
