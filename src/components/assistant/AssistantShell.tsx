import { useCallback, useEffect, useRef, useState } from 'react';
import * as Separator from '@radix-ui/react-separator';
import {
  AlertTriangle,
  Bot,
  Building2,
  CheckCircle2,
  Loader2,
  LogOut,
  Menu,
  RefreshCw,
  ShieldCheck,
  XCircle,
} from 'lucide-react';
import { AssistantLoginCard } from '@/components/assistant/AssistantLoginCard';
import { ChatComposer } from '@/components/assistant/ChatComposer';
import { ConversationSidebar } from '@/components/assistant/ConversationSidebar';
import { MessageList } from '@/components/assistant/MessageList';
import {
  AssistantApiError,
  assistantApi,
  getSavedBusinessId,
  saveLastBusinessId,
} from '@/lib/assistant/assistantApi';
import { chatApi, StreamDroppedError } from '@/lib/assistant/chatClient';
import type { ChatMessage, ChatStreamEvent, ConversationSummary } from '@/lib/assistant/chatTypes';
import type { AssistantBusinessOption, AssistantMeResponse } from '@/mocks/fixtures/auth';
import type { AssistantHealthResponse } from '@/mocks/fixtures/health';

export interface AssistantShellProps {
  businessId?: string;
}

type HealthState =
  | { status: 'loading' }
  | { status: 'ready'; data: AssistantHealthResponse }
  | { status: 'error'; message: string };

type AuthState =
  | { status: 'loading' }
  | { status: 'unauthenticated'; notice: string | null }
  | {
      status: 'authenticated';
      me: AssistantMeResponse;
      businesses: AssistantBusinessOption[];
      switchingBusiness: boolean;
      businessError: string | null;
    };

interface ChatErrorBanner {
  code: string;
  message: string;
  canRetry: boolean;
}

interface PendingRetryTurn {
  clientMessageId: string;
  message: string;
  conversationId?: string;
  userMessageId: string;
  assistantMessageId: string;
}

function makeUuid(): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return crypto.randomUUID();
  }
  return `msg-${Date.now()}-${Math.random().toString(16).slice(2, 10)}`;
}

function buildConversationTitle(message: string): string {
  const trimmed = message.trim().replace(/\s+/g, ' ');
  return trimmed.length > 48 ? `${trimmed.slice(0, 45)}...` : trimmed;
}

function formatChatErrorMessage(code: string, message: string, retryAfter?: number): string {
  if (code === 'RATE_LIMITED') {
    return retryAfter
      ? `Rate limit reached. Please wait ${retryAfter} seconds before trying again.`
      : 'Rate limit reached. Please wait a moment before trying again.';
  }
  if (code === 'MESSAGE_TOO_LONG') {
    return 'Message exceeds the 4000-character limit.';
  }
  if (code === 'NO_ACCESS') {
    return 'AI Assistant is not available for this user or business. Contact your business owner for access.';
  }
  if (code === 'LLM_UNAVAILABLE') {
    return 'The AI service is temporarily unavailable. Please try again shortly.';
  }
  return message || 'Something went wrong. Please try again.';
}

export function AssistantShell({ businessId }: AssistantShellProps) {
  const [health, setHealth] = useState<HealthState>({ status: 'loading' });
  const [auth, setAuth] = useState<AuthState>({ status: 'loading' });
  const [loginError, setLoginError] = useState<{ code: string; message: string } | null>(null);
  const [switchedBusinessId, setSwitchedBusinessId] = useState<string | null>(null);

  // Chat state (kept strictly in memory — never persisted to browser storage)
  const [conversations, setConversations] = useState<ConversationSummary[]>([]);
  const [loadedConversationsBizId, setLoadedConversationsBizId] = useState<string | null>(null);
  const [activeConversationId, setActiveConversationId] = useState<string | null>(null);
  const [loadingConversation, setLoadingConversation] = useState(false);
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [composerValue, setComposerValue] = useState('');
  const [isStreaming, setIsStreaming] = useState(false);
  const [streamingMessageId, setStreamingMessageId] = useState<string | null>(null);
  const [chatError, setChatError] = useState<ChatErrorBanner | null>(null);
  const [pendingRetry, setPendingRetry] = useState<PendingRetryTurn | null>(null);
  const [mobileSidebarOpen, setMobileSidebarOpen] = useState(false);

  const streamAbortRef = useRef<AbortController | null>(null);

  const resetChatState = useCallback(() => {
    if (streamAbortRef.current) {
      streamAbortRef.current.abort();
      streamAbortRef.current = null;
    }
    setConversations([]);
    setLoadedConversationsBizId(null);
    setActiveConversationId(null);
    setLoadingConversation(false);
    setMessages([]);
    setComposerValue('');
    setIsStreaming(false);
    setStreamingMessageId(null);
    setChatError(null);
    setPendingRetry(null);
    setMobileSidebarOpen(false);
  }, []);

  const handleUnauthenticated = useCallback(() => {
    resetChatState();
    setAuth({
      status: 'unauthenticated',
      notice: 'Your session expired. Please sign in again.',
    });
  }, [resetChatState]);

  const handleAssistantBlocked = useCallback((code: string, message: string) => {
    if (streamAbortRef.current) {
      streamAbortRef.current.abort();
      streamAbortRef.current = null;
    }
    setIsStreaming(false);
    setStreamingMessageId(null);
    if (code === 'ASSISTANT_NOT_ENABLED') {
      setAuth((prev) =>
        prev.status === 'authenticated'
          ? {
              ...prev,
              me: { ...prev.me, assistantEnabledForBusiness: false },
              businessError: message || null,
            }
          : prev,
      );
      return;
    }
    setChatError({
      code,
      message: formatChatErrorMessage(code, message),
      canRetry: false,
    });
  }, []);

  useEffect(() => {
    let active = true;
    assistantApi
      .getHealth()
      .then((data) => {
        if (!active) return;
        if (!data.ok) {
          setHealth({ status: 'error', message: 'Assistant not configured' });
          return;
        }
        setHealth({ status: 'ready', data });
      })
      .catch((err: unknown) => {
        if (active) {
          setHealth({
            status: 'error',
            message: err instanceof Error ? err.message : 'Unable to reach assistant API',
          });
        }
      });

    Promise.all([
      assistantApi.getMe(),
      assistantApi.listBusinesses().catch(() => ({
        success: true as const,
        activeBusinessId: '',
        businesses: [],
      })),
    ])
      .then(([me, bizRes]) => {
        if (!active) return;
        if (me.business.id) {
          saveLastBusinessId(me.business.id);
        }
        setAuth({
          status: 'authenticated',
          me,
          businesses: bizRes.businesses,
          switchingBusiness: false,
          businessError: null,
        });
      })
      .catch((err: unknown) => {
        if (!active) return;
        if (err instanceof AssistantApiError && err.status === 401) {
          setAuth({
            status: 'unauthenticated',
            notice:
              err.code === 'SESSION_EXPIRED' ? 'Your session expired. Please sign in again.' : null,
          });
          return;
        }
        if (err instanceof AssistantApiError && err.status === 403) {
          setLoginError({ code: err.code, message: err.message });
          setAuth({ status: 'unauthenticated', notice: null });
          return;
        }
        setAuth({
          status: 'unauthenticated',
          notice: null,
        });
      });

    return () => {
      active = false;
    };
  }, []);

  const activeBizIdForChat =
    auth.status === 'authenticated' && auth.me.assistantEnabledForBusiness
      ? auth.me.business.id
      : null;

  const loadingConversations =
    activeBizIdForChat !== null && loadedConversationsBizId !== activeBizIdForChat;

  useEffect(() => {
    if (!activeBizIdForChat) return;
    let active = true;
    chatApi
      .listConversations()
      .then((res) => {
        if (!active) return;
        setConversations(res.conversations);
        setLoadedConversationsBizId(activeBizIdForChat);
      })
      .catch((err: unknown) => {
        if (!active) return;
        setLoadedConversationsBizId(activeBizIdForChat);
        if (
          err instanceof AssistantApiError &&
          (err.status === 401 ||
            err.code === 'UNAUTHENTICATED' ||
            err.code === 'SESSION_EXPIRED' ||
            err.code === 'SESSION_REQUIRED')
        ) {
          handleUnauthenticated();
          return;
        }
        if (err instanceof AssistantApiError && err.status === 403) {
          handleAssistantBlocked(err.code, err.message);
        }
      });

    return () => {
      active = false;
    };
  }, [activeBizIdForChat, handleAssistantBlocked, handleUnauthenticated]);

  async function handleLogin(credentials: { email: string; password: string }) {
    setLoginError(null);
    const preferredBusinessId = businessId || getSavedBusinessId() || undefined;
    try {
      const res = await assistantApi.login({
        ...credentials,
        preferredBusinessId,
      });
      if (res.business.id) {
        saveLastBusinessId(res.business.id);
      }
      resetChatState();
      setAuth({
        status: 'authenticated',
        me: res,
        businesses: res.businesses,
        switchingBusiness: false,
        businessError: res.reasonMessage ?? null,
      });
    } catch (err) {
      if (err instanceof AssistantApiError) {
        setLoginError({ code: err.code, message: err.message });
      } else {
        setLoginError({
          code: 'NETWORK_ERROR',
          message: err instanceof Error ? err.message : 'Unable to sign in',
        });
      }
    }
  }

  async function handleSwitchBusiness(nextBusinessId: string) {
    if (auth.status !== 'authenticated' || !nextBusinessId) return;
    resetChatState();
    setAuth({ ...auth, switchingBusiness: true, businessError: null });
    try {
      const updated = await assistantApi.switchBusiness(nextBusinessId);
      saveLastBusinessId(updated.business.id);
      setSwitchedBusinessId(updated.business.id);
      setAuth({
        status: 'authenticated',
        me: updated,
        businesses: auth.businesses,
        switchingBusiness: false,
        businessError: null,
      });
    } catch (err) {
      if (err instanceof AssistantApiError && err.status === 401) {
        handleUnauthenticated();
        return;
      }
      const message = err instanceof Error ? err.message : 'Unable to switch business';
      setAuth({
        ...auth,
        switchingBusiness: false,
        businessError: message,
      });
    }
  }

  async function handleLogout() {
    resetChatState();
    try {
      await assistantApi.logout();
    } finally {
      setLoginError(null);
      setSwitchedBusinessId(null);
      setAuth({ status: 'unauthenticated', notice: null });
    }
  }

  function handleNewChat() {
    if (isStreaming) return;
    setActiveConversationId(null);
    setMessages([]);
    setChatError(null);
    setPendingRetry(null);
  }

  async function handleSelectConversation(conversationId: string) {
    if (isStreaming) return;
    setLoadingConversation(true);
    setChatError(null);
    setPendingRetry(null);
    setActiveConversationId(conversationId);
    try {
      const res = await chatApi.getConversation(conversationId);
      setMessages(res.conversation.messages);
    } catch (err) {
      if (
        err instanceof AssistantApiError &&
        (err.status === 401 || err.code === 'UNAUTHENTICATED' || err.code === 'SESSION_EXPIRED')
      ) {
        handleUnauthenticated();
        return;
      }
      if (err instanceof AssistantApiError && err.status === 403) {
        handleAssistantBlocked(err.code, err.message);
        return;
      }
      setChatError({
        code: err instanceof AssistantApiError ? err.code : 'INTERNAL',
        message: err instanceof Error ? err.message : 'Unable to load conversation',
        canRetry: false,
      });
    } finally {
      setLoadingConversation(false);
    }
  }

  async function handleRenameConversation(conversationId: string, title: string) {
    try {
      const res = await chatApi.renameConversation(conversationId, title);
      setConversations((prev) => prev.map((c) => (c.id === conversationId ? res.conversation : c)));
    } catch (err) {
      if (err instanceof AssistantApiError && err.status === 401) {
        handleUnauthenticated();
      }
    }
  }

  async function handleDeleteConversation(conversationId: string) {
    try {
      await chatApi.deleteConversation(conversationId);
      setConversations((prev) => prev.filter((c) => c.id !== conversationId));
      if (activeConversationId === conversationId) {
        setActiveConversationId(null);
        setMessages([]);
        setPendingRetry(null);
      }
    } catch (err) {
      if (err instanceof AssistantApiError && err.status === 401) {
        handleUnauthenticated();
      }
    }
  }

  async function executeStreamTurn(turn: PendingRetryTurn) {
    const controller = new AbortController();
    streamAbortRef.current = controller;

    let resolvedConversationId = turn.conversationId;
    let streamErrored = false;

    setIsStreaming(true);
    setStreamingMessageId(turn.assistantMessageId);
    setChatError(null);

    const applyStreamEvent = (event: ChatStreamEvent) => {
      if (event.type === 'meta') {
        resolvedConversationId = event.data.conversationId;
        setActiveConversationId(event.data.conversationId);
        setConversations((prev) => {
          const exists = prev.some((c) => c.id === event.data.conversationId);
          const nowIso = new Date().toISOString();
          if (exists) {
            return prev.map((c) =>
              c.id === event.data.conversationId ? { ...c, updatedAt: nowIso } : c,
            );
          }
          return [
            {
              id: event.data.conversationId,
              title: buildConversationTitle(turn.message),
              updatedAt: nowIso,
            },
            ...prev,
          ];
        });
        return;
      }

      if (event.type === 'tool_start') {
        setMessages((prev) =>
          prev.map((m) =>
            m.id === turn.assistantMessageId
              ? {
                  ...m,
                  toolCalls: [
                    ...(m.toolCalls ?? []),
                    {
                      toolName: event.data.toolName,
                      label: event.data.label,
                      status: 'running',
                    },
                  ],
                }
              : m,
          ),
        );
        return;
      }

      if (event.type === 'tool_result') {
        setMessages((prev) =>
          prev.map((m) => {
            if (m.id !== turn.assistantMessageId) return m;
            const chips = [...(m.toolCalls ?? [])];
            const idx = chips.findIndex(
              (c) => c.toolName === event.data.toolName && c.status === 'running',
            );
            const nextStatus = event.data.ok ? ('done' as const) : ('failed' as const);
            if (idx !== -1) {
              chips[idx] = {
                ...chips[idx]!,
                status: nextStatus,
                display: event.data.display,
              };
            } else {
              chips.push({
                toolName: event.data.toolName,
                label: event.data.toolName,
                status: nextStatus,
                display: event.data.display,
              });
            }
            return { ...m, toolCalls: chips };
          }),
        );
        return;
      }

      if (event.type === 'token') {
        setMessages((prev) =>
          prev.map((m) =>
            m.id === turn.assistantMessageId
              ? { ...m, content: `${m.content}${event.data.text}` }
              : m,
          ),
        );
        return;
      }

      if (event.type === 'done') {
        setPendingRetry(null);
        setMessages((prev) =>
          prev.map((m) =>
            m.id === turn.assistantMessageId ? { ...m, id: event.data.messageId || m.id } : m,
          ),
        );
        return;
      }

      if (event.type === 'error') {
        streamErrored = true;
        const { code, message, retryAfter } = event.data;
        if (
          code === 'UNAUTHENTICATED' ||
          code === 'SESSION_EXPIRED' ||
          code === 'SESSION_REQUIRED'
        ) {
          handleUnauthenticated();
          return;
        }
        if (code === 'NO_ACCESS' || code === 'ASSISTANT_NOT_ENABLED') {
          handleAssistantBlocked(code, message);
          return;
        }
        setPendingRetry({ ...turn, conversationId: resolvedConversationId });
        setChatError({
          code,
          message: formatChatErrorMessage(code, message, retryAfter),
          canRetry: code !== 'MESSAGE_TOO_LONG' && code !== 'RATE_LIMITED',
        });
      }
    };

    try {
      await chatApi.streamChat({
        payload: {
          conversationId: turn.conversationId,
          clientMessageId: turn.clientMessageId,
          message: turn.message,
        },
        signal: controller.signal,
        onEvent: applyStreamEvent,
      });

      if (!streamErrored) {
        setPendingRetry(null);
      }
    } catch (err) {
      if (err instanceof Error && err.name === 'AbortError') {
        setMessages((prev) =>
          prev.map((m) => (m.id === turn.assistantMessageId ? { ...m, stopped: true } : m)),
        );
        setPendingRetry(null);
        return;
      }

      if (err instanceof AssistantApiError) {
        if (
          err.status === 401 ||
          err.code === 'UNAUTHENTICATED' ||
          err.code === 'SESSION_EXPIRED' ||
          err.code === 'SESSION_REQUIRED'
        ) {
          handleUnauthenticated();
          return;
        }
        if (
          err.status === 403 ||
          err.code === 'NO_ACCESS' ||
          err.code === 'ASSISTANT_NOT_ENABLED'
        ) {
          handleAssistantBlocked(err.code, err.message);
          return;
        }
        setPendingRetry({ ...turn, conversationId: resolvedConversationId });
        setChatError({
          code: err.code,
          message: formatChatErrorMessage(err.code, err.message, err.retryAfter),
          canRetry: err.code !== 'MESSAGE_TOO_LONG' && err.code !== 'RATE_LIMITED',
        });
        return;
      }

      if (err instanceof StreamDroppedError) {
        // Reload conversation once; do NOT auto-resend.
        if (resolvedConversationId) {
          try {
            const loaded = await chatApi.getConversation(resolvedConversationId);
            const loadedMessages = loaded.conversation.messages;
            const userIdx = loadedMessages.findIndex(
              (m) => m.role === 'user' && m.clientMessageId === turn.clientMessageId,
            );
            const hasSavedReply =
              userIdx !== -1
                ? loadedMessages.slice(userIdx + 1).some((m) => m.role === 'assistant')
                : loadedMessages.length > 0 &&
                  loadedMessages[loadedMessages.length - 1]?.role === 'assistant';

            if (hasSavedReply) {
              setMessages(loadedMessages);
              setPendingRetry(null);
              setChatError(null);
              return;
            }
          } catch {
            // Fall through to Connection lost + Retry
          }
        }

        setPendingRetry({ ...turn, conversationId: resolvedConversationId });
        setChatError({
          code: 'STREAM_DROPPED',
          message: 'Connection lost before the reply finished.',
          canRetry: true,
        });
        return;
      }

      setPendingRetry({ ...turn, conversationId: resolvedConversationId });
      setChatError({
        code: 'INTERNAL',
        message: err instanceof Error ? err.message : 'Unable to send message',
        canRetry: true,
      });
    } finally {
      if (streamAbortRef.current === controller) {
        streamAbortRef.current = null;
      }
      setIsStreaming(false);
      setStreamingMessageId(null);
    }
  }

  function handleSendMessage(overrideText?: string) {
    if (isStreaming) return;
    const raw = overrideText ?? composerValue;
    if (!raw.trim() || raw.length > 4000) return;

    const clientMessageId = makeUuid();
    const userMessageId = `user-${clientMessageId}`;
    const assistantMessageId = `asst-${clientMessageId}`;
    const nowIso = new Date().toISOString();

    const userMsg: ChatMessage = {
      id: userMessageId,
      clientMessageId,
      role: 'user',
      content: raw.trim(),
      createdAt: nowIso,
    };
    const assistantPlaceholder: ChatMessage = {
      id: assistantMessageId,
      role: 'assistant',
      content: '',
      createdAt: nowIso,
      toolCalls: [],
    };

    if (!overrideText) {
      setComposerValue('');
    }
    setMessages((prev) => [...prev, userMsg, assistantPlaceholder]);

    const turn: PendingRetryTurn = {
      clientMessageId,
      message: raw.trim(),
      conversationId: activeConversationId ?? undefined,
      userMessageId,
      assistantMessageId,
    };
    setPendingRetry(turn);
    void executeStreamTurn(turn);
  }

  function handleRetry() {
    if (!pendingRetry || isStreaming) return;
    // Reset the failed assistant placeholder while keeping the same clientMessageId
    setMessages((prev) => {
      const hasPlaceholder = prev.some((m) => m.id === pendingRetry.assistantMessageId);
      if (!hasPlaceholder) {
        return [
          ...prev,
          {
            id: pendingRetry.assistantMessageId,
            role: 'assistant',
            content: '',
            createdAt: new Date().toISOString(),
            toolCalls: [],
          },
        ];
      }
      return prev.map((m) =>
        m.id === pendingRetry.assistantMessageId
          ? { ...m, content: '', toolCalls: [], stopped: false }
          : m,
      );
    });
    void executeStreamTurn(pendingRetry);
  }

  function handleStopStreaming() {
    streamAbortRef.current?.abort();
  }

  const displayedBusinessId =
    switchedBusinessId ??
    businessId ??
    (auth.status === 'authenticated' ? auth.me.business.id : undefined);

  return (
    <div className="flex min-h-[calc(100vh-4rem)] flex-col rounded-xl border border-border bg-card shadow-xs">
      <header className="flex flex-wrap items-center justify-between gap-3 px-5 py-4">
        <div className="flex items-center gap-3">
          {auth.status === 'authenticated' && auth.me.assistantEnabledForBusiness && (
            <button
              type="button"
              aria-label="Toggle conversations"
              onClick={() => setMobileSidebarOpen((v) => !v)}
              className="inline-flex size-8 items-center justify-center rounded-md border border-border bg-background text-foreground hover:bg-muted md:hidden"
            >
              <Menu className="size-4" />
            </button>
          )}
          <div className="flex size-9 items-center justify-center rounded-lg bg-primary text-primary-foreground">
            <Bot className="size-4" />
          </div>
          <div>
            <h1 className="text-base font-semibold leading-tight text-foreground">
              QueERP AI Assistant
            </h1>
            <p className="text-xs text-muted-foreground">
              Read-only workspace{displayedBusinessId ? ` • Business ${displayedBusinessId}` : ''}
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {auth.status === 'authenticated' && auth.businesses.length > 0 && (
            <label className="inline-flex items-center gap-1.5 rounded-md border border-border bg-background px-2.5 py-1 text-xs">
              <Building2 className="size-3.5 text-muted-foreground" />
              <span className="sr-only">Active Business</span>
              <select
                aria-label="Active Business"
                value={auth.me.business.id}
                disabled={auth.switchingBusiness}
                onChange={(e) => void handleSwitchBusiness(e.target.value)}
                className="bg-transparent text-xs font-medium text-foreground outline-none"
              >
                {auth.businesses.map((biz) => (
                  <option key={biz.id} value={biz.id}>
                    {biz.name}
                  </option>
                ))}
              </select>
            </label>
          )}

          {health.status === 'loading' && (
            <span className="inline-flex items-center gap-1.5 rounded-full border border-border bg-secondary px-2.5 py-1 text-xs font-medium text-muted-foreground">
              <Loader2 className="size-3.5 animate-spin" />
              Checking API
            </span>
          )}
          {health.status === 'error' && (
            <span className="inline-flex items-center gap-1.5 rounded-full border border-red-200 bg-red-50 px-2.5 py-1 text-xs font-medium text-red-700">
              <XCircle className="size-3.5" />
              API Offline ({health.message})
            </span>
          )}
          {health.status === 'ready' && (
            <span className="inline-flex items-center gap-1.5 rounded-full border border-emerald-200 bg-emerald-50 px-2.5 py-1 text-xs font-medium text-emerald-700">
              <CheckCircle2 className="size-3.5" />
              API Ready ({health.data.llmProvider}: {health.data.llmModel})
            </span>
          )}

          {auth.status === 'authenticated' && (
            <button
              type="button"
              onClick={() => void handleLogout()}
              className="inline-flex items-center gap-1.5 rounded-md border border-border bg-background px-2.5 py-1 text-xs font-medium text-foreground hover:bg-muted"
            >
              <LogOut className="size-3.5" />
              Sign out
            </button>
          )}
        </div>
      </header>

      <Separator.Root className="h-px bg-border" />

      {auth.status === 'loading' && (
        <div className="flex flex-1 items-center justify-center p-8 text-sm text-muted-foreground">
          <Loader2 className="mr-2 size-4 animate-spin" />
          Loading session...
        </div>
      )}

      {auth.status === 'unauthenticated' && (
        <div className="flex flex-1 items-center justify-center p-4">
          <AssistantLoginCard
            onSubmit={handleLogin}
            errorState={loginError}
            sessionNotice={auth.notice}
          />
        </div>
      )}

      {auth.status === 'authenticated' && !auth.me.assistantEnabledForBusiness && (
        <div className="flex flex-1 flex-col p-5">
          {auth.businessError && (
            <div
              role="alert"
              className="mb-4 flex items-start gap-2 rounded-lg border border-red-200 bg-red-50 p-3 text-xs text-red-700"
            >
              <AlertTriangle className="mt-0.5 size-4 shrink-0" />
              <span>{auth.businessError}</span>
            </div>
          )}

          <div className="m-auto max-w-md space-y-4 text-center">
            <div>
              <h2 className="text-sm font-semibold text-foreground">
                {!auth.me.business.isActive
                  ? 'This business is inactive'
                  : !auth.me.business.subscription.isActive
                    ? 'Subscription expired or inactive'
                    : 'AI Assistant is not enabled for this business'}
              </h2>
              <p className="mt-1 text-xs text-muted-foreground">
                {!auth.me.business.isActive
                  ? `Business "${auth.me.business.name}" is currently inactive. Pick another business below or contact your administrator.`
                  : !auth.me.business.subscription.isActive
                    ? `Business "${auth.me.business.name}" does not have an active subscription. Pick another business below or renew your subscription.`
                    : `Business "${auth.me.business.name}" does not have AI Assistant allocated. Pick another business below or contact your Subscription Admin.`}
              </p>
            </div>
            {auth.businesses.length > 1 && (
              <div className="space-y-2 text-left">
                <p className="text-xs font-medium text-foreground">Choose a business</p>
                <div className="space-y-1.5">
                  {auth.businesses.map((biz) => (
                    <button
                      key={biz.id}
                      type="button"
                      disabled={auth.switchingBusiness || biz.id === auth.me.business.id}
                      onClick={() => void handleSwitchBusiness(biz.id)}
                      className="flex w-full items-center justify-between rounded-md border border-border bg-card px-3 py-2 text-xs hover:bg-muted disabled:opacity-50"
                    >
                      <span className="font-medium text-foreground">{biz.name}</span>
                      <span className="text-muted-foreground">
                        {biz.allocatedModules.includes('ai_assistant')
                          ? 'AI Enabled'
                          : 'Not Allocated'}
                      </span>
                    </button>
                  ))}
                </div>
              </div>
            )}
          </div>
        </div>
      )}

      {auth.status === 'authenticated' && auth.me.assistantEnabledForBusiness && (
        <div className="flex min-h-0 flex-1 gap-4 p-4">
          <ConversationSidebar
            conversations={conversations}
            activeConversationId={activeConversationId}
            loading={loadingConversations}
            mobileOpen={mobileSidebarOpen}
            onCloseMobile={() => setMobileSidebarOpen(false)}
            onNewChat={handleNewChat}
            onSelect={(id) => void handleSelectConversation(id)}
            onRename={handleRenameConversation}
            onDelete={handleDeleteConversation}
          />

          <section className="flex min-h-[460px] flex-1 flex-col overflow-hidden rounded-lg border border-border bg-background/60">
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-border bg-muted/20 px-4 py-2 text-xs text-muted-foreground">
              <span>Assistant Session Ready — {auth.me.business.name}</span>
              <span className="inline-flex items-center gap-1.5">
                <ShieldCheck className="size-3.5" />
                {auth.me.isOwner ? 'Owner (Full Access)' : auth.me.user.role?.name || 'Member'}
              </span>
            </div>

            {chatError && (
              <div
                role="alert"
                className="mx-4 mt-3 flex items-center justify-between gap-3 rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-xs text-red-700"
              >
                <div className="flex items-start gap-2">
                  <AlertTriangle className="mt-0.5 size-4 shrink-0" />
                  <span>{chatError.message}</span>
                </div>
                {chatError.canRetry && pendingRetry && (
                  <button
                    type="button"
                    onClick={handleRetry}
                    className="inline-flex shrink-0 items-center gap-1 rounded border border-red-300 bg-white px-2.5 py-1 text-xs font-medium text-red-700 hover:bg-red-100"
                  >
                    <RefreshCw className="size-3" />
                    Retry
                  </button>
                )}
              </div>
            )}

            <MessageList
              messages={messages}
              isStreaming={isStreaming}
              streamingMessageId={streamingMessageId}
              loadingConversation={loadingConversation}
              onSelectPrompt={(prompt) => handleSendMessage(prompt)}
            />

            <ChatComposer
              value={composerValue}
              onChange={setComposerValue}
              onSend={() => handleSendMessage()}
              onStop={handleStopStreaming}
              isStreaming={isStreaming}
              disabled={chatError?.code === 'NO_ACCESS'}
            />
          </section>
        </div>
      )}
    </div>
  );
}
