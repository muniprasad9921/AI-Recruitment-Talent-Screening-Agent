"use client";

import * as React from "react";
import { Info, Sparkles } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { cn } from "@/lib/utils";

interface DemoNoticeProps {
  message?: string;
  aiPreview?: boolean;
  className?: string;
}

export function DemoNotice({
  message,
  aiPreview = false,
  className,
}: DemoNoticeProps) {
  return (
    <div
      className={cn(
        "flex flex-col gap-2 rounded-lg border px-4 py-2.5 text-xs sm:flex-row sm:items-center sm:justify-between",
        aiPreview
          ? "border-primary/25 bg-accent/60 text-foreground"
          : "border-warning/30 bg-warning/5 text-foreground",
        className
      )}
    >
      <div className="flex items-start gap-2">
        {aiPreview ? (
          <Sparkles className="mt-0.5 h-3.5 w-3.5 shrink-0 text-primary" />
        ) : (
          <Info className="mt-0.5 h-3.5 w-3.5 shrink-0 text-warning" />
        )}
        <p className="leading-relaxed">
          <span className="font-semibold">
            {aiPreview ? "Demo AI Preview:" : "Demo Data Layer:"}
          </span>{" "}
          {message ??
            (aiPreview
              ? "Results on this screen use static illustrative demo fixtures. Live Gemini API and LangGraph agents will connect in later backend phases."
              : "All records and changes below run in an interactive local demo store and are not persisted to a live backend database yet.")}
        </p>
      </div>
      <Badge
        variant={aiPreview ? "ai" : "warning"}
        className="self-start text-[10px] sm:self-center"
      >
        {aiPreview ? "Simulated Preview" : "Demo Data"}
      </Badge>
    </div>
  );
}
