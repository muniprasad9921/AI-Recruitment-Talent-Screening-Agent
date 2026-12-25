"use client";

import * as React from "react";
import { RefreshCw, Server } from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Separator } from "@/components/ui/separator";
import { ServiceStatusBadge } from "@/components/shared/service-status-badge";
import {
  fetchApiHealth,
  type HealthLiveResponse,
  type HealthReadyResponse,
} from "@/lib/api/health";
import { env } from "@/lib/env";

export function SystemHealthPanel() {
  const [loading, setLoading] = React.useState(true);
  const [reachable, setReachable] = React.useState(false);
  const [live, setLive] = React.useState<HealthLiveResponse | null>(null);
  const [ready, setReady] = React.useState<HealthReadyResponse | null>(null);

  const checkHealth = React.useCallback(async () => {
    setLoading(true);
    const result = await fetchApiHealth();
    setReachable(result.reachable);
    setLive(result.live);
    setReady(result.ready);
    setLoading(false);
  }, []);

  React.useEffect(() => {
    void checkHealth();
  }, [checkHealth]);

  const dbStatus = ready?.checks?.database?.status;
  const redisStatus = ready?.checks?.redis?.status;

  return (
    <Card>
      <CardHeader className="flex flex-row items-start justify-between gap-4 space-y-0">
        <div className="space-y-1">
          <CardTitle className="flex items-center gap-2">
            <Server className="h-4 w-4 text-primary" />
            Live Foundation Connectivity
          </CardTitle>
          <CardDescription>
            Probes <code className="font-mono text-xs">{env.apiBaseUrl}</code>{" "}
            directly from your browser.
          </CardDescription>
        </div>
        <Button
          variant="outline"
          size="sm"
          onClick={() => void checkHealth()}
          disabled={loading}
        >
          <RefreshCw
            className={loading ? "h-3.5 w-3.5 animate-spin" : "h-3.5 w-3.5"}
          />
          Refresh
        </Button>
      </CardHeader>
      <CardContent className="space-y-4">
        <div className="grid gap-3 sm:grid-cols-3">
          <div className="rounded-md border bg-muted/30 p-3">
            <p className="text-xs font-medium text-muted-foreground">
              FastAPI Backend
            </p>
            <div className="mt-2">
              <ServiceStatusBadge
                label={
                  loading ? "Checking..." : reachable ? "Healthy" : "Offline"
                }
                status={loading ? "degraded" : reachable ? "ok" : "offline"}
              />
            </div>
            {live && (
              <p className="mt-2 font-mono text-[11px] text-muted-foreground">
                v{live.version} ({live.environment})
              </p>
            )}
          </div>

          <div className="rounded-md border bg-muted/30 p-3">
            <p className="text-xs font-medium text-muted-foreground">
              PostgreSQL (+ pgvector)
            </p>
            <div className="mt-2">
              <ServiceStatusBadge
                label={
                  !reachable
                    ? "Unknown"
                    : dbStatus === "ok"
                      ? "Connected"
                      : "Not Running"
                }
                status={
                  !reachable
                    ? "degraded"
                    : dbStatus === "ok"
                      ? "ok"
                      : "offline"
                }
              />
            </div>
            <p className="mt-2 text-[11px] text-muted-foreground">
              Start via Docker Compose in infrastructure/
            </p>
          </div>

          <div className="rounded-md border bg-muted/30 p-3">
            <p className="text-xs font-medium text-muted-foreground">Redis</p>
            <div className="mt-2">
              <ServiceStatusBadge
                label={
                  !reachable
                    ? "Unknown"
                    : redisStatus === "ok"
                      ? "Connected"
                      : "Not Running"
                }
                status={
                  !reachable
                    ? "degraded"
                    : redisStatus === "ok"
                      ? "ok"
                      : "offline"
                }
              />
            </div>
            <p className="mt-2 text-[11px] text-muted-foreground">
              Broker &amp; cache layer for future Celery jobs
            </p>
          </div>
        </div>

        <Separator />

        <p className="text-xs text-muted-foreground">
          No fake metrics or recruitment modules are rendered in Phase 1. Once
          infrastructure services are started, readiness checks report live
          status automatically.
        </p>
      </CardContent>
    </Card>
  );
}
