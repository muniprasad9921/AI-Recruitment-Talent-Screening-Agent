import Link from "next/link";
import type { LucideIcon } from "lucide-react";
import { ArrowLeft, CalendarClock, Sparkles } from "lucide-react";
import { PageHeader } from "@/components/shared/page-header";
import { EmptyState } from "@/components/shared/empty-state";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";

interface ModulePlaceholderProps {
  title: string;
  description: string;
  icon: LucideIcon;
  targetPhase: string;
  isAiFeature?: boolean;
  plannedCapabilities: string[];
}

export function ModulePlaceholder({
  title,
  description,
  icon: Icon,
  targetPhase,
  isAiFeature = false,
  plannedCapabilities,
}: ModulePlaceholderProps) {
  return (
    <div className="space-y-6">
      <PageHeader
        title={title}
        description={description}
        actions={
          <div className="flex items-center gap-2">
            {isAiFeature && (
              <Badge variant="ai">
                <Sparkles className="h-3 w-3" />
                AI Module (Not Live Yet)
              </Badge>
            )}
            <Badge variant="warning">
              <CalendarClock className="h-3 w-3" />
              {targetPhase}
            </Badge>
          </div>
        }
      />

      <EmptyState
        icon={Icon}
        title={`${title} is scheduled for ${targetPhase}`}
        description={
          isAiFeature
            ? "This module will be powered by the Gemini API and LangGraph orchestration backend in an upcoming implementation phase. No fake AI predictions or live actions are executed here."
            : "This workspace module is wired into navigation as part of the Phase 2 design system. Real backend APIs and database persistence will be implemented in its scheduled phase."
        }
        action={
          <Button asChild variant="outline" size="sm">
            <Link href="/">
              <ArrowLeft className="h-3.5 w-3.5" />
              Back to Dashboard
            </Link>
          </Button>
        }
      />

      <Card className="shadow-card">
        <CardHeader>
          <CardTitle>Planned Scope</CardTitle>
          <CardDescription>
            Capabilities documented in the project architecture for this module:
          </CardDescription>
        </CardHeader>
        <CardContent>
          <ul className="grid gap-2.5 sm:grid-cols-2">
            {plannedCapabilities.map((item) => (
              <li
                key={item}
                className="flex items-start gap-2.5 rounded-md border bg-muted/30 px-3 py-2 text-sm text-foreground"
              >
                <span className="mt-1.5 h-1.5 w-1.5 shrink-0 rounded-full bg-primary" />
                <span>{item}</span>
              </li>
            ))}
          </ul>
        </CardContent>
      </Card>
    </div>
  );
}
