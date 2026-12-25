import type { LucideIcon } from "lucide-react";
import { ArrowDownRight, ArrowUpRight, Minus } from "lucide-react";
import { Card } from "@/components/ui/card";
import { cn } from "@/lib/utils";

interface KpiCardProps {
  title: string;
  value: string | number;
  delta?: string;
  deltaTone?: "positive" | "negative" | "neutral";
  subtitle?: string;
  icon: LucideIcon;
  tone?: "primary" | "success" | "warning" | "error" | "neutral";
  className?: string;
}

const ICON_TONES: Record<NonNullable<KpiCardProps["tone"]>, string> = {
  primary: "bg-primary/10 text-primary",
  success: "bg-success/10 text-success",
  warning: "bg-warning/10 text-warning",
  error: "bg-destructive/10 text-destructive",
  neutral: "bg-muted text-muted-foreground",
};

export function KpiCard({
  title,
  value,
  delta,
  deltaTone = "neutral",
  subtitle,
  icon: Icon,
  tone = "primary",
  className,
}: KpiCardProps) {
  const DeltaIcon =
    deltaTone === "positive"
      ? ArrowUpRight
      : deltaTone === "negative"
        ? ArrowDownRight
        : Minus;

  return (
    <Card
      className={cn(
        "p-5 shadow-card transition-shadow hover:shadow-md",
        className
      )}
    >
      <div className="flex items-start justify-between gap-3">
        <div className="space-y-1">
          <p className="text-xs font-medium uppercase tracking-wide text-muted-foreground">
            {title}
          </p>
          <p className="text-2xl font-semibold tracking-tight text-foreground sm:text-3xl">
            {value}
          </p>
        </div>
        <div
          className={cn(
            "flex h-10 w-10 shrink-0 items-center justify-center rounded-lg",
            ICON_TONES[tone]
          )}
        >
          <Icon className="h-5 w-5" />
        </div>
      </div>

      {(delta || subtitle) && (
        <div className="mt-3 flex flex-wrap items-center gap-2 text-xs">
          {delta && (
            <span
              className={cn(
                "inline-flex items-center gap-0.5 rounded-full px-2 py-0.5 font-medium",
                deltaTone === "positive" && "bg-success/10 text-success",
                deltaTone === "negative" &&
                  "bg-destructive/10 text-destructive",
                deltaTone === "neutral" && "bg-muted text-muted-foreground"
              )}
            >
              <DeltaIcon className="h-3 w-3" />
              {delta}
            </span>
          )}
          {subtitle && (
            <span className="text-muted-foreground">{subtitle}</span>
          )}
        </div>
      )}
    </Card>
  );
}
