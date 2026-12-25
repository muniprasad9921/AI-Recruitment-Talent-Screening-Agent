import { env } from "@/lib/env";

export interface HealthLiveResponse {
  status: string;
  service: string;
  version: string;
  environment: string;
  timestamp: string;
}

export interface HealthReadyResponse {
  status: string;
  checks: {
    database: { status: string; detail?: string };
    redis: { status: string; detail?: string };
  };
}

export async function fetchApiHealth(): Promise<{
  live: HealthLiveResponse | null;
  ready: HealthReadyResponse | null;
  reachable: boolean;
}> {
  try {
    const liveRes = await fetch(`${env.apiBaseUrl}/health/live`, {
      cache: "no-store",
    });
    const live = liveRes.ok
      ? ((await liveRes.json()) as HealthLiveResponse)
      : null;

    let ready: HealthReadyResponse | null = null;
    try {
      const readyRes = await fetch(`${env.apiBaseUrl}/health/ready`, {
        cache: "no-store",
      });
      ready = (await readyRes.json()) as HealthReadyResponse;
    } catch {
      ready = null;
    }

    return { live, ready, reachable: live !== null };
  } catch {
    return { live: null, ready: null, reachable: false };
  }
}
