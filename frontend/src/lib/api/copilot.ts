import { env } from "@/lib/env";

export interface CopilotActorHeaders {
  orgId: string;
  userId: string;
  role: string;
}

export interface CopilotStatus {
  database_backend: string;
  gemini_configured: boolean;
  gemini_model: string;
  provider_mode: string;
  langgraph_available: boolean;
  calendar_provider_configured: boolean;
  email_provider_configured: boolean;
  missing_credentials: string[];
  active_org_id: string;
  active_user_id: string;
  active_role: string;
}

export interface CopilotSuggestion {
  id: string;
  label: string;
  prompt: string;
  category: string;
}

export interface ConversationSummary {
  id: string;
  title: string;
  context_state: Record<string, unknown>;
  updated_at: string | null;
}

export interface CopilotTable {
  title: string;
  columns: string[];
  rows: string[][];
}

export interface CopilotCandidateCard {
  id: string;
  name: string;
  role: string;
  company?: string;
  years_experience?: number | null;
  match_score?: number;
  stage?: string;
  skills?: string[];
  matched_skills?: string[];
  missing_skills?: string[];
  unverified?: string[];
  evidence?: string[];
  explanation?: string;
  source?: string;
  href?: string;
}

export interface CopilotPendingAction {
  id: string;
  tool_name: string;
  summary: string;
  arguments: Record<string, unknown>;
  status: string;
}

export interface CopilotStructuredPayload {
  short_answer?: string;
  tables?: CopilotTable[];
  candidate_cards?: CopilotCandidateCard[];
  grounding_items?: { kind: string; detail: string }[];
  sources?: { label: string; type: string; href?: string }[];
  warnings?: string[];
  recommendations?: string[];
  detailed_analysis?: string | null;
  pending_action?: CopilotPendingAction | null;
  tool_result?: Record<string, unknown> | null;
  context_state?: Record<string, unknown>;
  context_snapshot?: Record<string, unknown>;
}

export interface CopilotChatResponse extends CopilotStructuredPayload {
  conversation_id: string;
  message_id: string;
  intent: string;
  agent_name: string;
  provider_mode: string;
  orchestrator: string;
  latency_ms: number;
  short_answer: string;
}

export interface ConversationMessageDTO {
  id: string;
  role: "user" | "assistant";
  content: string;
  intent?: string | null;
  agent_name?: string | null;
  provider_mode?: string | null;
  structured_payload?: CopilotStructuredPayload;
  created_at?: string | null;
}

function makeHeaders(actor: CopilotActorHeaders): Record<string, string> {
  return {
    "X-Org-Id": actor.orgId,
    "X-User-Id": actor.userId,
    "X-User-Role": actor.role,
  };
}

export async function fetchCopilotStatus(
  actor: CopilotActorHeaders
): Promise<CopilotStatus> {
  const res = await fetch(`${env.apiBaseUrl}/copilot/status`, {
    headers: makeHeaders(actor),
    cache: "no-store",
  });
  if (!res.ok) throw new Error(`Status check failed (${res.status})`);
  return (await res.json()) as CopilotStatus;
}

export async function fetchCopilotSuggestions(): Promise<CopilotSuggestion[]> {
  const res = await fetch(`${env.apiBaseUrl}/copilot/suggestions`, {
    cache: "no-store",
  });
  if (!res.ok) return [];
  return (await res.json()) as CopilotSuggestion[];
}

export async function fetchConversations(
  actor: CopilotActorHeaders
): Promise<ConversationSummary[]> {
  const res = await fetch(`${env.apiBaseUrl}/copilot/conversations`, {
    headers: makeHeaders(actor),
    cache: "no-store",
  });
  if (!res.ok) throw new Error("Failed to load conversations");
  const json = (await res.json()) as { data: ConversationSummary[] };
  return json.data;
}

export async function fetchConversationDetail(
  id: string,
  actor: CopilotActorHeaders
): Promise<{
  id: string;
  title: string;
  context_state: Record<string, unknown>;
  messages: ConversationMessageDTO[];
}> {
  const res = await fetch(`${env.apiBaseUrl}/copilot/conversations/${id}`, {
    headers: makeHeaders(actor),
    cache: "no-store",
  });
  if (!res.ok) throw new Error("Conversation not found");
  return await res.json();
}

export async function deleteConversationApi(
  id: string,
  actor: CopilotActorHeaders
): Promise<void> {
  const res = await fetch(`${env.apiBaseUrl}/copilot/conversations/${id}`, {
    method: "DELETE",
    headers: makeHeaders(actor),
  });
  if (!res.ok) throw new Error("Could not delete conversation");
}

export async function sendCopilotMessageStream(params: {
  message: string;
  conversationId: string | null;
  actor: CopilotActorHeaders;
  signal: AbortSignal;
  onToken?: (partial: string) => void;
}): Promise<CopilotChatResponse> {
  const res = await fetch(`${env.apiBaseUrl}/copilot/chat`, {
    method: "POST",
    headers: {
      ...makeHeaders(params.actor),
      "Content-Type": "application/json",
    },
    body: JSON.stringify({
      message: params.message,
      conversation_id: params.conversationId,
      stream: true,
    }),
    signal: params.signal,
  });

  if (!res.ok || !res.body) {
    throw new Error(`Copilot request failed (${res.status})`);
  }

  const reader = res.body.getReader();
  const decoder = new TextDecoder();
  let buffer = "";
  let accumulated = "";
  let finalPayload: CopilotChatResponse | null = null;

  while (true) {
    const { done, value } = await reader.read();
    if (done) break;
    buffer += decoder.decode(value, { stream: true });
    const frames = buffer.split("\n\n");
    buffer = frames.pop() ?? "";

    for (const frame of frames) {
      const lines = frame.split("\n");
      const eventLine = lines.find((l) => l.startsWith("event:"));
      const dataLine = lines.find((l) => l.startsWith("data:"));
      if (!eventLine || !dataLine) continue;
      const evt = eventLine.replace("event:", "").trim();
      const jsonStr = dataLine.replace("data:", "").trim();
      const parsed = JSON.parse(jsonStr);
      if (evt === "token" && parsed.delta) {
        accumulated += String(parsed.delta);
        params.onToken?.(accumulated);
      } else if (evt === "final") {
        finalPayload = parsed as CopilotChatResponse;
      }
    }
  }

  if (!finalPayload) {
    throw new Error("Stream ended without final Copilot payload.");
  }
  return finalPayload;
}

export async function uploadCopilotAttachment(params: {
  file: File;
  message: string;
  conversationId: string | null;
  actor: CopilotActorHeaders;
  signal: AbortSignal;
}): Promise<CopilotChatResponse> {
  const form = new FormData();
  form.append("file", params.file);
  form.append("message", params.message);
  if (params.conversationId) {
    form.append("conversation_id", params.conversationId);
  }
  const res = await fetch(`${env.apiBaseUrl}/copilot/chat/upload`, {
    method: "POST",
    headers: makeHeaders(params.actor),
    body: form,
    signal: params.signal,
  });
  if (!res.ok) {
    const txt = await res.text();
    throw new Error(txt || `Upload failed (${res.status})`);
  }
  return (await res.json()) as CopilotChatResponse;
}

export async function confirmCopilotAction(
  actionId: string,
  decision: "approve" | "cancel",
  actor: CopilotActorHeaders
): Promise<{
  action_id: string;
  status: string;
  duplicate_prevented?: boolean;
  result?: { success?: boolean; message?: string; error?: string };
}> {
  const res = await fetch(`${env.apiBaseUrl}/copilot/actions/confirm`, {
    method: "POST",
    headers: {
      ...makeHeaders(actor),
      "Content-Type": "application/json",
    },
    body: JSON.stringify({ action_id: actionId, decision }),
  });
  if (!res.ok) {
    const err = await res.json().catch(() => ({}));
    throw new Error(err.detail || `Action failed (${res.status})`);
  }
  return await res.json();
}

export async function submitCopilotFeedback(params: {
  conversationId: string;
  messageId: string;
  rating: "helpful" | "not_helpful";
  actor: CopilotActorHeaders;
}): Promise<void> {
  await fetch(`${env.apiBaseUrl}/copilot/feedback`, {
    method: "POST",
    headers: {
      ...makeHeaders(params.actor),
      "Content-Type": "application/json",
    },
    body: JSON.stringify({
      conversation_id: params.conversationId,
      message_id: params.messageId,
      rating: params.rating,
    }),
  });
}
