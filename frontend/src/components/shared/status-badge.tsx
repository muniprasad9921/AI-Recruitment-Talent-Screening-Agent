import { Badge } from "@/components/ui/badge";

export type CandidateStatus =
  | "screening"
  | "review"
  | "interview"
  | "offer"
  | "hired"
  | "rejected"
  | "on_hold";

const STATUS_CONFIG: Record<
  CandidateStatus,
  {
    label: string;
    variant: "success" | "warning" | "destructive" | "ai" | "secondary" | "outline";
  }
> = {
  screening: { label: "Screening", variant: "ai" },
  review: { label: "In Review", variant: "secondary" },
  interview: { label: "Interview", variant: "warning" },
  offer: { label: "Offer Stage", variant: "success" },
  hired: { label: "Hired", variant: "success" },
  rejected: { label: "Rejected", variant: "destructive" },
  on_hold: { label: "On Hold", variant: "outline" },
};

export function StatusBadge({ status }: { status: CandidateStatus }) {
  const cfg = STATUS_CONFIG[status];
  return <Badge variant={cfg.variant}>{cfg.label}</Badge>;
}
