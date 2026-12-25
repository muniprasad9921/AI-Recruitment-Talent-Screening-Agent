import { CheckCircle2, AlertTriangle, XCircle } from "lucide-react";
import { Badge } from "@/components/ui/badge";

type StatusKind = "ok" | "degraded" | "offline";

interface ServiceStatusBadgeProps {
  label: string;
  status: StatusKind;
}

export function ServiceStatusBadge({ label, status }: ServiceStatusBadgeProps) {
  if (status === "ok") {
    return (
      <Badge variant="success">
        <CheckCircle2 className="h-3.5 w-3.5" />
        <span>{label}</span>
      </Badge>
    );
  }
  if (status === "degraded") {
    return (
      <Badge variant="warning">
        <AlertTriangle className="h-3.5 w-3.5" />
        <span>{label}</span>
      </Badge>
    );
  }
  return (
    <Badge variant="destructive">
      <XCircle className="h-3.5 w-3.5" />
      <span>{label}</span>
    </Badge>
  );
}
