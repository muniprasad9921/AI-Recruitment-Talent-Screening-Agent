"use client";

import * as React from "react";
import Link from "next/link";
import {
  AlertTriangle,
  Bot,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Copy,
  Database,
  History,
  Info,
  MessageSquarePlus,
  PanelRightClose,
  PanelRightOpen,
  Paperclip,
  RefreshCw,
  Send,
  ShieldAlert,
  Sparkles,
  Square,
  ThumbsDown,
  ThumbsUp,
  Trash2,
  User,
  X,
} from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Textarea } from "@/components/ui/textarea";
import { ConfirmDialog } from "@/components/ui/confirm-dialog";
import { DrawerPanel, DrawerRoot, DrawerTrigger } from "@/components/ui/drawer";
import { useToast } from "@/components/ui/toast";
import { cn } from "@/lib/utils";
import {
  confirmCopilotAction,
  deleteConversationApi,
  fetchConversationDetail,
  fetchConversations,
  fetchCopilotStatus,
  fetchCopilotSuggestions,
  sendCopilotMessageStream,
  submitCopilotFeedback,
  uploadCopilotAttachment,
  type ConversationSummary,
  type CopilotActorHeaders,
  type CopilotStatus,
  type CopilotStructuredPayload,
  type CopilotSuggestion,
} from "@/lib/api/copilot";

interface UIMessage {
  id: string;
  role: "user" | "assistant";
  content: string;
  intent?: string | null;
  agent_name?: string | null;
  provider_mode?: string | null;
  payload?: CopilotStructuredPayload;
  feedback?: "helpful" | "not_helpful";
}

const GROUNDING_STYLE: Record<string, { label: string; variant: "success" | "ai" | "warning" | "destructive" | "outline" }> = {
  verified: { label: "Verified", variant: "success" },
  interpretation: { label: "AI Interpretation", variant: "ai" },
  unverified: { label: "Unverified", variant: "warning" },
  missing: { label: "Missing Info", variant: "destructive" },
  conflicting: { label: "Conflicting", variant: "destructive" },
};

export function CopilotWorkspace() {
  const { notify } = useToast();

  // Actor context switcher (allows testing real RBAC & multi-tenant isolation live!)
  const [actor, setActor] = React.useState<CopilotActorHeaders>({
    orgId: "org-acme",
    userId: "user-hannah",
    role: "recruiter",
  });

  const [status, setStatus] = React.useState<CopilotStatus | null>(null);
  const [backendOffline, setBackendOffline] = React.useState(false);
  const [suggestions, setSuggestions] = React.useState<CopilotSuggestion[]>([]);
  const [conversations, setConversations] = React.useState<ConversationSummary[]>([]);
  const [activeConvId, setActiveConvId] = React.useState<string | null>(null);
  const [messages, setMessages] = React.useState<UIMessage[]>([]);
  const [contextState, setContextState] = React.useState<Record<string, unknown>>({});

  const [input, setInput] = React.useState("");
  const [attachment, setAttachment] = React.useState<File | null>(null);
  const [isStreaming, setIsStreaming] = React.useState(false);
  const [rightPanelOpen, setRightPanelOpen] = React.useState(true);
  const [deleteConvId, setDeleteConvId] = React.useState<string | null>(null);
  const [expandedMsgIds, setExpandedMsgIds] = React.useState<Record<string, boolean>>({});
  const [lastUserPrompt, setLastUserPrompt] = React.useState<string>("");
  const [lastMeta, setLastMeta] = React.useState<{
    intent?: string;
    agent?: string;
    latencyMs?: number;
    orchestrator?: string;
  }>({});

  const abortRef = React.useRef<AbortController | null>(null);
  const fileRef = React.useRef<HTMLInputElement | null>(null);
  const scrollRef = React.useRef<HTMLDivElement | null>(null);

  const loadBootstrap = React.useCallback(async () => {
    try {
      const [st, sugs, convs] = await Promise.all([
        fetchCopilotStatus(actor),
        fetchCopilotSuggestions(),
        fetchConversations(actor),
      ]);
      setStatus(st);
      setSuggestions(sugs);
      setConversations(convs);
      setBackendOffline(false);
    } catch {
      setBackendOffline(true);
    }
  }, [actor]);

  React.useEffect(() => {
    void loadBootstrap();
  }, [loadBootstrap]);

  React.useEffect(() => {
    scrollRef.current?.scrollTo({
      top: scrollRef.current.scrollHeight,
      behavior: "smooth",
    });
  }, [messages, isStreaming]);

  const startNewConversation = () => {
    abortRef.current?.abort();
    setActiveConvId(null);
    setMessages([]);
    setContextState({});
    setLastMeta({});
  };

  const openConversation = async (id: string) => {
    try {
      const detail = await fetchConversationDetail(id, actor);
      setActiveConvId(detail.id);
      setContextState(detail.context_state || {});
      setMessages(
        detail.messages.map((m) => ({
          id: m.id,
          role: m.role,
          content: m.content,
          intent: m.intent,
          agent_name: m.agent_name,
          provider_mode: m.provider_mode,
          payload: m.structured_payload,
        }))
      );
    } catch {
      notify({
        title: "Could not load conversation",
        description: "Verify backend access and organization scope.",
        kind: "error",
      });
    }
  };

  const handleSend = async (promptOverride?: string) => {
    const text = (promptOverride ?? input).trim();
    if (!text && !attachment) return;
    if (isStreaming) return;

    const queryText = text || "Analyse this resume and summarise the candidate.";
    setLastUserPrompt(queryText);
    setInput("");

    const tempUserId = `u_${Date.now()}`;
    const tempAiId = `a_${Date.now() + 1}`;
    setMessages((prev) => [
      ...prev,
      {
        id: tempUserId,
        role: "user",
        content: attachment ? `${queryText}\n[Attached: ${attachment.name}]` : queryText,
      },
      {
        id: tempAiId,
        role: "assistant",
        content: "Querying authorized recruitment records...",
      },
    ]);

    const controller = new AbortController();
    abortRef.current = controller;
    setIsStreaming(true);

    try {
      const currentFile = attachment;
      setAttachment(null);

      const response = currentFile
        ? await uploadCopilotAttachment({
            file: currentFile,
            message: queryText,
            conversationId: activeConvId,
            actor,
            signal: controller.signal,
          })
        : await sendCopilotMessageStream({
            message: queryText,
            conversationId: activeConvId,
            actor,
            signal: controller.signal,
            onToken: (partial) => {
              setMessages((prev) =>
                prev.map((m) =>
                  m.id === tempAiId ? { ...m, content: partial } : m
                )
              );
            },
          });

      setActiveConvId(response.conversation_id);
      setContextState(response.context_state || {});
      setLastMeta({
        intent: response.intent,
        agent: response.agent_name,
        latencyMs: response.latency_ms,
        orchestrator: response.orchestrator,
      });

      setMessages((prev) =>
        prev.map((m) =>
          m.id === tempAiId
            ? {
                id: response.message_id,
                role: "assistant",
                content: response.short_answer,
                intent: response.intent,
                agent_name: response.agent_name,
                provider_mode: response.provider_mode,
                payload: response,
              }
            : m
        )
      );

      const updatedConvs = await fetchConversations(actor);
      setConversations(updatedConvs);
      setBackendOffline(false);
    } catch (err) {
      if ((err as Error).name === "AbortError") {
        setMessages((prev) =>
          prev.map((m) =>
            m.id === tempAiId
              ? { ...m, content: "Generation stopped by user." }
              : m
          )
        );
      } else {
        setMessages((prev) =>
          prev.map((m) =>
            m.id === tempAiId
              ? {
                  ...m,
                  content: `Unable to reach the TalentFlow AI Copilot backend (${(err as Error).message}). Make sure FastAPI is running on http://localhost:8000.`,
                }
              : m
          )
        );
      }
    } finally {
      setIsStreaming(false);
      abortRef.current = null;
    }
  };

  const handleConfirm = async (
    msgId: string,
    actionId: string,
    decision: "approve" | "cancel"
  ) => {
    try {
      const res = await confirmCopilotAction(actionId, decision, actor);
      setMessages((prev) =>
        prev.map((m) => {
          if (m.id !== msgId || !m.payload?.pending_action) return m;
          return {
            ...m,
            payload: {
              ...m.payload,
              pending_action: {
                ...m.payload.pending_action,
                status: res.status,
              },
              tool_result: res.result ?? null,
            },
          };
        })
      );
      notify({
        title:
          decision === "approve"
            ? res.result?.success
              ? "Action executed & verified"
              : "Action completed with warning"
            : "Action cancelled",
        description: res.result?.message || res.result?.error,
        kind: decision === "approve" && res.result?.success ? "success" : "warning",
      });
    } catch (err) {
      notify({
        title: "Action blocked",
        description: (err as Error).message,
        kind: "error",
      });
    }
  };

  const handleFeedback = async (
    messageId: string,
    rating: "helpful" | "not_helpful"
  ) => {
    if (!activeConvId) return;
    await submitCopilotFeedback({
      conversationId: activeConvId,
      messageId,
      rating,
      actor,
    });
    setMessages((prev) =>
      prev.map((m) => (m.id === messageId ? { ...m, feedback: rating } : m))
    );
    notify({ title: "Feedback recorded", kind: "info" });
  };

  const historyList = (
    <div className="flex h-full flex-col">
      <div className="border-b p-3">
        <Button size="sm" className="w-full" onClick={startNewConversation}>
          <MessageSquarePlus className="h-4 w-4" />
          New Conversation
        </Button>
      </div>
      <div className="flex-1 space-y-1 overflow-y-auto p-2">
        {conversations.length === 0 ? (
          <p className="px-2 py-6 text-center text-xs text-muted-foreground">
            No saved conversations yet for {actor.orgId}.
          </p>
        ) : (
          conversations.map((conv) => (
            <div
              key={conv.id}
              className={cn(
                "group flex items-center justify-between gap-1 rounded-lg px-2.5 py-2 text-xs transition-colors",
                activeConvId === conv.id
                  ? "bg-primary/10 font-medium text-primary"
                  : "text-foreground/80 hover:bg-muted"
              )}
            >
              <button
                type="button"
                onClick={() => void openConversation(conv.id)}
                className="min-w-0 flex-1 truncate text-left"
                title={conv.title}
              >
                {conv.title}
              </button>
              <button
                type="button"
                aria-label="Delete conversation"
                onClick={() => setDeleteConvId(conv.id)}
                className="rounded p-1 text-muted-foreground opacity-0 transition-opacity hover:bg-destructive/10 hover:text-destructive group-hover:opacity-100"
              >
                <Trash2 className="h-3.5 w-3.5" />
              </button>
            </div>
          ))
        )}
      </div>
    </div>
  );

  return (
    <div className="flex h-[calc(100vh-8.5rem)] min-h-[620px] flex-col overflow-hidden rounded-xl border bg-card shadow-card">
      {/* Top Copilot Branding & Status Bar */}
      <div className="flex flex-wrap items-center justify-between gap-3 border-b bg-card px-4 py-3">
        <div className="flex items-center gap-2.5">
          <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-primary text-primary-foreground shadow-sm">
            <Bot className="h-5 w-5" />
          </div>
          <div>
            <div className="flex items-center gap-2">
              <h1 className="text-sm font-semibold text-foreground sm:text-base">
                AI Recruitment Operations Copilot
              </h1>
              {backendOffline ? (
                <Badge variant="destructive">Backend Offline</Badge>
              ) : status?.gemini_configured ? (
                <Badge variant="success">Gemini Live</Badge>
              ) : (
                <Badge variant="warning">Grounded Local Engine</Badge>
              )}
            </div>
            <p className="text-[11px] text-muted-foreground">
              {status
                ? `DB: ${status.database_backend} · Orchestrator: ${status.langgraph_available ? "LangGraph" : "Sequential"} · Model: ${status.gemini_model}`
                : "Connecting to FastAPI backend..."}
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {/* Mobile History Drawer */}
          <DrawerRoot>
            <DrawerTrigger asChild>
              <Button variant="outline" size="sm" className="lg:hidden">
                <History className="h-3.5 w-3.5" />
                History
              </Button>
            </DrawerTrigger>
            <DrawerPanel side="left" title="Conversations">
              {historyList}
            </DrawerPanel>
          </DrawerRoot>

          {/* Org & Role Switcher (real tenant/RBAC testing!) */}
          <select
            aria-label="Active Organization"
            value={actor.orgId}
            onChange={(e) => {
              setActor((a) => ({ ...a, orgId: e.target.value }));
              startNewConversation();
            }}
            className="h-8 rounded-md border border-input bg-background px-2 text-xs font-medium"
          >
            <option value="org-acme">Org: Acme Labs</option>
            <option value="org-rival">Org: Rival Corp (Isolated)</option>
          </select>

          <select
            aria-label="Active Role"
            value={actor.role}
            onChange={(e) => setActor((a) => ({ ...a, role: e.target.value }))}
            className="h-8 rounded-md border border-input bg-background px-2 text-xs font-medium"
          >
            <option value="recruiter">Role: Recruiter</option>
            <option value="owner">Role: Owner</option>
            <option value="hiring_manager">Role: Hiring Manager</option>
            <option value="viewer">Role: Viewer (Read-only)</option>
          </select>

          <Button
            variant="ghost"
            size="icon"
            className="hidden xl:inline-flex"
            onClick={() => setRightPanelOpen((v) => !v)}
            aria-label="Toggle context panel"
          >
            {rightPanelOpen ? (
              <PanelRightClose className="h-4 w-4" />
            ) : (
              <PanelRightOpen className="h-4 w-4" />
            )}
          </Button>
        </div>
      </div>

      {/* Main 3-Panel Body */}
      <div className="flex min-h-0 flex-1">
        {/* Left Panel: Conversation History */}
        <aside className="hidden w-64 shrink-0 border-r bg-muted/20 lg:block">
          {historyList}
        </aside>

        {/* Center Panel: Conversation & Composer */}
        <section className="flex min-w-0 flex-1 flex-col">
          {/* Messages */}
          <div ref={scrollRef} className="flex-1 space-y-5 overflow-y-auto p-4 sm:p-6">
            {messages.length === 0 && (
              <div className="mx-auto max-w-2xl space-y-4 py-8 text-center">
                <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-xl bg-primary/10 text-primary">
                  <Sparkles className="h-6 w-6" />
                </div>
                <div className="space-y-1">
                  <h2 className="text-lg font-semibold text-foreground">
                    Ask your Recruitment Operations Assistant
                  </h2>
                  <p className="text-sm text-muted-foreground">
                    Queries live authorized database records via LangGraph specialist agents. Supports follow-ups, PDF/DOCX resume uploads, analytics, and permission-gated actions.
                  </p>
                </div>
                {status && !status.gemini_configured && (
                  <div className="mx-auto max-w-xl rounded-lg border border-warning/30 bg-warning/5 px-4 py-2.5 text-left text-xs text-foreground">
                    <span className="font-semibold">Honest Status:</span>{" "}
                    <code className="font-mono">GEMINI_API_KEY</code> is not configured in the backend environment yet, so responses run using deterministic DB-grounded specialist agents without inventing AI scores or fake claims.
                  </div>
                )}
              </div>
            )}

            {messages.map((msg) => (
              <div
                key={msg.id}
                className={cn(
                  "flex gap-3",
                  msg.role === "user" && "flex-row-reverse"
                )}
              >
                <div
                  className={cn(
                    "flex h-8 w-8 shrink-0 items-center justify-center rounded-full",
                    msg.role === "user"
                      ? "bg-muted text-foreground"
                      : "bg-primary/10 text-primary"
                  )}
                >
                  {msg.role === "user" ? (
                    <User className="h-4 w-4" />
                  ) : (
                    <Bot className="h-4 w-4" />
                  )}
                </div>

                <div
                  className={cn(
                    "max-w-[90%] space-y-3 sm:max-w-[82%]",
                    msg.role === "user" && "items-end"
                  )}
                >
                  {msg.role === "user" ? (
                    <div className="whitespace-pre-line rounded-2xl bg-primary px-4 py-2.5 text-sm text-primary-foreground">
                      {msg.content}
                    </div>
                  ) : (
                    <Card className="space-y-3.5 p-4 shadow-sm">
                      {/* Meta strip */}
                      {(msg.agent_name || msg.intent) && (
                        <div className="flex flex-wrap items-center gap-1.5 text-[10px]">
                          {msg.agent_name && (
                            <Badge variant="ai" className="font-mono text-[10px]">
                              {msg.agent_name}
                            </Badge>
                          )}
                          {msg.intent && (
                            <Badge variant="outline" className="text-[10px]">
                              {msg.intent}
                            </Badge>
                          )}
                          {msg.provider_mode && (
                            <Badge variant="secondary" className="text-[10px]">
                              {msg.provider_mode === "gemini_live"
                                ? "Gemini Live"
                                : "DB-Grounded Engine"}
                            </Badge>
                          )}
                        </div>
                      )}

                      {/* Short Answer First */}
                      <p className="whitespace-pre-line text-sm font-medium leading-relaxed text-foreground">
                        {msg.content}
                      </p>

                      {/* Warnings */}
                      {msg.payload?.warnings && msg.payload.warnings.length > 0 && (
                        <div className="space-y-1 rounded-lg border border-warning/30 bg-warning/5 p-3 text-xs text-foreground">
                          {msg.payload.warnings.map((w, i) => (
                            <div key={i} className="flex items-start gap-2">
                              <AlertTriangle className="mt-0.5 h-3.5 w-3.5 shrink-0 text-warning" />
                              <span>{w}</span>
                            </div>
                          ))}
                        </div>
                      )}

                      {/* Candidate Cards */}
                      {msg.payload?.candidate_cards &&
                        msg.payload.candidate_cards.length > 0 && (
                          <div className="grid gap-3 md:grid-cols-2">
                            {msg.payload.candidate_cards.map((c) => (
                              <div
                                key={c.id}
                                className="space-y-2 rounded-lg border bg-muted/20 p-3 text-xs"
                              >
                                <div className="flex items-start justify-between gap-2">
                                  <div>
                                    <p className="font-semibold text-foreground">
                                      {c.name}
                                    </p>
                                    <p className="text-muted-foreground">
                                      {c.role}
                                      {c.company ? ` · ${c.company}` : ""}
                                    </p>
                                  </div>
                                  {c.match_score !== undefined && (
                                    <Badge variant="ai" className="shrink-0">
                                      {c.match_score}%
                                    </Badge>
                                  )}
                                </div>

                                {c.explanation && (
                                  <p className="text-muted-foreground">
                                    {c.explanation}
                                  </p>
                                )}

                                {(c.matched_skills || c.skills) && (
                                  <div className="flex flex-wrap gap-1">
                                    {(c.matched_skills || c.skills || [])
                                      .slice(0, 5)
                                      .map((sk) => (
                                        <Badge
                                          key={sk}
                                          variant="success"
                                          className="text-[10px]"
                                        >
                                          {sk}
                                        </Badge>
                                      ))}
                                    {(c.missing_skills || []).map((sk) => (
                                      <Badge
                                        key={sk}
                                        variant="destructive"
                                        className="text-[10px]"
                                      >
                                        Missing: {sk}
                                      </Badge>
                                    ))}
                                  </div>
                                )}

                                {c.evidence && c.evidence.length > 0 && (
                                  <p className="italic text-muted-foreground">
                                    Evidence: {c.evidence[0]}
                                  </p>
                                )}

                                {c.href && (
                                  <Button
                                    asChild
                                    size="sm"
                                    variant="outline"
                                    className="h-7 text-[11px]"
                                  >
                                    <Link href={c.href}>View Profile</Link>
                                  </Button>
                                )}
                              </div>
                            ))}
                          </div>
                        )}

                      {/* Data Tables */}
                      {msg.payload?.tables &&
                        msg.payload.tables.map((tbl, ti) => (
                          <div
                            key={ti}
                            className="overflow-x-auto rounded-lg border"
                          >
                            <div className="border-b bg-muted/40 px-3 py-2 text-xs font-semibold text-foreground">
                              {tbl.title}
                            </div>
                            <table className="w-full text-left text-xs">
                              <thead>
                                <tr className="border-b bg-muted/20 text-muted-foreground">
                                  {tbl.columns.map((col) => (
                                    <th key={col} className="px-3 py-2 font-medium">
                                      {col}
                                    </th>
                                  ))}
                                </tr>
                              </thead>
                              <tbody className="divide-y">
                                {tbl.rows.map((r, ri) => (
                                  <tr key={ri}>
                                    {r.map((cell, ci) => (
                                      <td key={ci} className="px-3 py-2 text-foreground">
                                        {cell}
                                      </td>
                                    ))}
                                  </tr>
                                ))}
                              </tbody>
                            </table>
                          </div>
                        ))}

                      {/* Pending Action Confirmation Card */}
                      {msg.payload?.pending_action && (
                        <div className="space-y-2.5 rounded-lg border border-primary/30 bg-accent/50 p-3.5 text-xs">
                          <div className="flex items-center justify-between gap-2">
                            <span className="flex items-center gap-1.5 font-semibold text-primary">
                              <ShieldAlert className="h-4 w-4" />
                              Confirmation Required ({msg.payload.pending_action.tool_name})
                            </span>
                            <Badge variant="outline" className="capitalize">
                              {msg.payload.pending_action.status}
                            </Badge>
                          </div>
                          <p className="text-foreground">
                            {msg.payload.pending_action.summary}
                          </p>
                          {msg.payload.pending_action.status === "pending" && (
                            <div className="flex flex-wrap gap-2">
                              <Button
                                size="sm"
                                onClick={() =>
                                  void handleConfirm(
                                    msg.id,
                                    msg.payload!.pending_action!.id,
                                    "approve"
                                  )
                                }
                              >
                                <CheckCircle2 className="h-3.5 w-3.5" />
                                Approve &amp; Execute
                              </Button>
                              <Button
                                size="sm"
                                variant="outline"
                                onClick={() =>
                                  void handleConfirm(
                                    msg.id,
                                    msg.payload!.pending_action!.id,
                                    "cancel"
                                  )
                                }
                              >
                                Cancel
                              </Button>
                            </div>
                          )}
                        </div>
                      )}

                      {/* Verified Tool Result */}
                      {msg.payload?.tool_result && (
                        <div className="rounded-md border border-success/30 bg-success/5 px-3 py-2 text-xs text-foreground">
                          <span className="font-semibold">Tool Outcome: </span>
                          {String(
                            msg.payload.tool_result.message ||
                              msg.payload.tool_result.error ||
                              "Done"
                          )}
                        </div>
                      )}

                      {/* Grounding Labels */}
                      {msg.payload?.grounding_items &&
                        msg.payload.grounding_items.length > 0 && (
                          <div className="space-y-1.5">
                            {msg.payload.grounding_items.map((g, gi) => {
                              const st = GROUNDING_STYLE[g.kind] ?? {
                                label: g.kind,
                                variant: "outline" as const,
                              };
                              return (
                                <div
                                  key={gi}
                                  className="flex items-start gap-2 text-[11px] text-muted-foreground"
                                >
                                  <Badge
                                    variant={st.variant}
                                    className="shrink-0 px-1.5 py-0 text-[10px]"
                                  >
                                    {st.label}
                                  </Badge>
                                  <span>{g.detail}</span>
                                </div>
                              );
                            })}
                          </div>
                        )}

                      {/* Expandable Detailed Analysis */}
                      {msg.payload?.detailed_analysis && (
                        <div className="border-t pt-2">
                          <button
                            type="button"
                            onClick={() =>
                              setExpandedMsgIds((prev) => ({
                                ...prev,
                                [msg.id]: !prev[msg.id],
                              }))
                            }
                            className="inline-flex items-center gap-1 text-xs font-medium text-primary hover:underline"
                          >
                            {expandedMsgIds[msg.id] ? (
                              <>
                                <ChevronUp className="h-3.5 w-3.5" /> Hide
                                detailed analysis
                              </>
                            ) : (
                              <>
                                <ChevronDown className="h-3.5 w-3.5" /> Show
                                detailed analysis
                              </>
                            )}
                          </button>
                          {expandedMsgIds[msg.id] && (
                            <pre className="mt-2 whitespace-pre-wrap rounded-md border bg-muted/30 p-3 font-mono text-[11px] text-foreground">
                              {msg.payload.detailed_analysis}
                            </pre>
                          )}
                        </div>
                      )}

                      {/* Recommendations & Sources */}
                      {msg.payload?.sources && msg.payload.sources.length > 0 && (
                        <div className="flex flex-wrap items-center gap-1.5 border-t pt-2.5 text-[11px]">
                          <Database className="h-3 w-3 text-muted-foreground" />
                          {msg.payload.sources.map((s, si) =>
                            s.href ? (
                              <Link
                                key={si}
                                href={s.href}
                                className="rounded border bg-muted/30 px-2 py-0.5 text-foreground hover:border-primary"
                              >
                                {s.label}
                              </Link>
                            ) : (
                              <span
                                key={si}
                                className="rounded border bg-muted/30 px-2 py-0.5 text-muted-foreground"
                              >
                                {s.label}
                              </span>
                            )
                          )}
                        </div>
                      )}

                      {/* Copy / Regenerate / Feedback Actions */}
                      <div className="flex flex-wrap items-center justify-end gap-1 border-t pt-2">
                        <Button
                          variant="ghost"
                          size="sm"
                          className="h-7 px-2 text-xs text-muted-foreground"
                          onClick={() => {
                            void navigator.clipboard.writeText(msg.content);
                            notify({ title: "Copied response", kind: "info" });
                          }}
                        >
                          <Copy className="h-3.5 w-3.5" />
                          Copy
                        </Button>
                        {lastUserPrompt && (
                          <Button
                            variant="ghost"
                            size="sm"
                            className="h-7 px-2 text-xs text-muted-foreground"
                            disabled={isStreaming}
                            onClick={() => void handleSend(lastUserPrompt)}
                          >
                            <RefreshCw className="h-3.5 w-3.5" />
                            Regenerate
                          </Button>
                        )}
                        <Button
                          variant="ghost"
                          size="icon"
                          className={cn(
                            "h-7 w-7",
                            msg.feedback === "helpful" && "text-success"
                          )}
                          aria-label="Mark helpful"
                          onClick={() => void handleFeedback(msg.id, "helpful")}
                        >
                          <ThumbsUp className="h-3.5 w-3.5" />
                        </Button>
                        <Button
                          variant="ghost"
                          size="icon"
                          className={cn(
                            "h-7 w-7",
                            msg.feedback === "not_helpful" && "text-destructive"
                          )}
                          aria-label="Mark not helpful"
                          onClick={() =>
                            void handleFeedback(msg.id, "not_helpful")
                          }
                        >
                          <ThumbsDown className="h-3.5 w-3.5" />
                        </Button>
                      </div>
                    </Card>
                  )}
                </div>
              </div>
            ))}
          </div>

          {/* Quick Actions + Composer */}
          <div className="space-y-2.5 border-t bg-card p-3 sm:p-4">
            {/* 10 Suggested Quick Actions */}
            <div className="flex gap-1.5 overflow-x-auto pb-1">
              {suggestions.map((sug) => (
                <button
                  key={sug.id}
                  type="button"
                  disabled={isStreaming}
                  onClick={() => void handleSend(sug.prompt)}
                  className="shrink-0 rounded-full border bg-muted/40 px-3 py-1 text-[11px] font-medium text-foreground transition-colors hover:border-primary hover:bg-accent"
                >
                  {sug.label}
                </button>
              ))}
            </div>

            {attachment && (
              <div className="inline-flex items-center gap-2 rounded-md border border-primary/25 bg-accent px-2.5 py-1 text-xs">
                <Paperclip className="h-3.5 w-3.5 text-primary" />
                <span className="max-w-xs truncate font-medium">
                  {attachment.name}
                </span>
                <button
                  type="button"
                  onClick={() => setAttachment(null)}
                  aria-label="Remove attachment"
                >
                  <X className="h-3.5 w-3.5 text-muted-foreground hover:text-foreground" />
                </button>
              </div>
            )}

            <div className="flex items-end gap-2">
              <input
                ref={fileRef}
                type="file"
                accept=".pdf,.docx,.txt"
                className="hidden"
                onChange={(e) => {
                  const file = e.target.files?.[0];
                  if (file) setAttachment(file);
                  e.target.value = "";
                }}
              />
              <Button
                type="button"
                variant="outline"
                size="icon"
                onClick={() => fileRef.current?.click()}
                aria-label="Attach resume or job description"
                title="Attach PDF, DOCX, or TXT"
              >
                <Paperclip className="h-4 w-4" />
              </Button>

              <Textarea
                value={input}
                onChange={(e) => setInput(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === "Enter" && !e.shiftKey) {
                    e.preventDefault();
                    void handleSend();
                  }
                }}
                placeholder="Ask about candidates, jobs, pipeline bottlenecks, or actions... (Enter to send, Shift+Enter newline)"
                className="min-h-[44px] max-h-32 resize-none py-2.5"
              />

              {isStreaming ? (
                <Button
                  type="button"
                  variant="destructive"
                  size="icon"
                  onClick={() => abortRef.current?.abort()}
                  aria-label="Stop generation"
                >
                  <Square className="h-4 w-4" />
                </Button>
              ) : (
                <Button
                  type="button"
                  size="icon"
                  onClick={() => void handleSend()}
                  aria-label="Send message"
                >
                  <Send className="h-4 w-4" />
                </Button>
              )}
            </div>
          </div>
        </section>

        {/* Right Panel: Collapsible Context & Insights */}
        {rightPanelOpen && (
          <aside className="hidden w-72 shrink-0 space-y-4 overflow-y-auto border-l bg-muted/20 p-4 xl:block">
            <div className="space-y-2">
              <p className="text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
                Active Conversation Context
              </p>
              <div className="space-y-2 rounded-lg border bg-card p-3 text-xs">
                <div>
                  <span className="text-muted-foreground">Intent: </span>
                  <span className="font-medium text-foreground">
                    {lastMeta.intent ?? "—"}
                  </span>
                </div>
                <div>
                  <span className="text-muted-foreground">Agent: </span>
                  <span className="font-mono text-[11px] font-medium text-foreground">
                    {lastMeta.agent ?? "—"}
                  </span>
                </div>
                <div>
                  <span className="text-muted-foreground">Active Job: </span>
                  <span className="font-medium text-foreground">
                    {String(contextState.active_job_title ?? "None")}
                  </span>
                </div>
                <div>
                  <span className="text-muted-foreground">Focused Candidate: </span>
                  <span className="font-medium text-foreground">
                    {String(contextState.focused_candidate_name ?? "None")}
                  </span>
                </div>
                {lastMeta.latencyMs !== undefined && (
                  <div>
                    <span className="text-muted-foreground">Latency: </span>
                    <span className="font-mono">{lastMeta.latencyMs} ms</span>
                  </div>
                )}
              </div>
            </div>

            <div className="space-y-2">
              <p className="text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
                Data Grounding Legend
              </p>
              <div className="space-y-1.5 rounded-lg border bg-card p-3 text-[11px]">
                <div className="flex items-center gap-2">
                  <Badge variant="success" className="text-[10px]">Verified</Badge>
                  <span className="text-muted-foreground">From DB / Resume</span>
                </div>
                <div className="flex items-center gap-2">
                  <Badge variant="ai" className="text-[10px]">AI Interpretation</Badge>
                  <span className="text-muted-foreground">Advisory summary</span>
                </div>
                <div className="flex items-center gap-2">
                  <Badge variant="warning" className="text-[10px]">Unverified</Badge>
                  <span className="text-muted-foreground">Confirm in screen</span>
                </div>
                <div className="flex items-center gap-2">
                  <Badge variant="destructive" className="text-[10px]">Missing Info</Badge>
                  <span className="text-muted-foreground">Not in records</span>
                </div>
              </div>
            </div>

            {status && status.missing_credentials.length > 0 && (
              <div className="space-y-2">
                <p className="flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-wider text-warning">
                  <Info className="h-3.5 w-3.5" />
                  Unconfigured Integrations
                </p>
                <div className="space-y-1 rounded-lg border border-warning/30 bg-warning/5 p-3 text-[11px]">
                  {status.missing_credentials.map((cred) => (
                    <p key={cred} className="font-mono text-foreground">
                      • {cred}
                    </p>
                  ))}
                </div>
              </div>
            )}
          </aside>
        )}
      </div>

      <ConfirmDialog
        open={deleteConvId !== null}
        onOpenChange={(open) => {
          if (!open) setDeleteConvId(null);
        }}
        title="Delete conversation?"
        description="This permanently removes the saved thread and messages from the backend database."
        confirmLabel="Delete"
        onConfirm={async () => {
          if (!deleteConvId) return;
          await deleteConversationApi(deleteConvId, actor);
          if (activeConvId === deleteConvId) startNewConversation();
          setConversations(await fetchConversations(actor));
          notify({ title: "Conversation deleted", kind: "warning" });
        }}
      />
    </div>
  );
}
