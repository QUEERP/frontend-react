import { useEffect, useRef, useState } from 'react';
import { ArrowDown, Bot, CheckCircle2, Loader2, Square, User, XCircle } from 'lucide-react';
import { SafeMarkdown } from '@/components/assistant/SafeMarkdown';
import type { ChatMessage, ToolCallChip } from '@/lib/assistant/chatTypes';

export interface MessageListProps {
  messages: ChatMessage[];
  isStreaming: boolean;
  streamingMessageId: string | null;
  loadingConversation?: boolean;
  onSelectPrompt?: (prompt: string) => void;
}

const STARTER_PROMPTS = [
  'Show my recent purchase orders',
  'Which customers have unpaid invoices?',
  'Check current inventory stock levels',
];

function ToolChip({ chip }: { chip: ToolCallChip }) {
  return (
    <div
      className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-[11px] font-medium ${
        chip.status === 'failed'
          ? 'border-red-200 bg-red-50 text-red-700'
          : chip.status === 'done'
            ? 'border-emerald-200 bg-emerald-50 text-emerald-700'
            : 'border-border bg-muted text-muted-foreground'
      }`}
    >
      {chip.status === 'running' && <Loader2 className="size-3 animate-spin" />}
      {chip.status === 'done' && <CheckCircle2 className="size-3" />}
      {chip.status === 'failed' && <XCircle className="size-3" />}
      <span>{chip.label}</span>
      {chip.status === 'done' && chip.display && (
        <span className="text-[10px] opacity-80">• {chip.display}</span>
      )}
      {chip.status === 'failed' && <span className="text-[10px]">• Failed</span>}
    </div>
  );
}

export function MessageList({
  messages,
  isStreaming,
  streamingMessageId,
  loadingConversation,
  onSelectPrompt,
}: MessageListProps) {
  const scrollRef = useRef<HTMLDivElement | null>(null);
  const [userScrolledUp, setUserScrolledUp] = useState(false);

  function handleScroll() {
    const el = scrollRef.current;
    if (!el) return;
    const distanceFromBottom = el.scrollHeight - el.scrollTop - el.clientHeight;
    setUserScrolledUp(distanceFromBottom > 48);
  }

  function scrollToBottom() {
    const el = scrollRef.current;
    if (!el) return;
    el.scrollTop = el.scrollHeight;
    setUserScrolledUp(false);
  }

  useEffect(() => {
    if (!userScrolledUp) {
      const el = scrollRef.current;
      if (el) {
        el.scrollTop = el.scrollHeight;
      }
    }
  }, [messages, isStreaming, userScrolledUp]);

  if (loadingConversation) {
    return (
      <div className="flex flex-1 items-center justify-center p-8 text-sm text-muted-foreground">
        <Loader2 className="mr-2 size-4 animate-spin" />
        Loading conversation...
      </div>
    );
  }

  if (messages.length === 0) {
    return (
      <div className="flex flex-1 flex-col items-center justify-center p-6 text-center">
        <div className="mb-3 flex size-10 items-center justify-center rounded-full bg-primary/10 text-primary">
          <Bot className="size-5" />
        </div>
        <h2 className="text-sm font-semibold text-foreground">Ask QueERP AI Assistant</h2>
        <p className="mt-1 max-w-md text-xs text-muted-foreground">
          Read-only insights across Procurement, Inventory, Sales, Invoices, and HR based on your
          permissions.
        </p>
        {onSelectPrompt && (
          <div className="mt-4 flex flex-wrap justify-center gap-2">
            {STARTER_PROMPTS.map((prompt) => (
              <button
                key={prompt}
                type="button"
                onClick={() => onSelectPrompt(prompt)}
                className="rounded-full border border-border bg-background px-3 py-1.5 text-xs text-foreground transition-colors hover:bg-muted"
              >
                {prompt}
              </button>
            ))}
          </div>
        )}
      </div>
    );
  }

  return (
    <div className="relative flex-1 overflow-hidden">
      <div
        ref={scrollRef}
        data-testid="assistant-message-scroll"
        onScroll={handleScroll}
        className="h-full space-y-4 overflow-y-auto p-4"
      >
        {messages.map((msg) => {
          const isActiveStream = isStreaming && msg.id === streamingMessageId;
          const isUser = msg.role === 'user';

          return (
            <div
              key={msg.id}
              className={`flex items-start gap-2.5 ${isUser ? 'justify-end' : 'justify-start'}`}
            >
              {!isUser && (
                <div className="mt-0.5 flex size-7 shrink-0 items-center justify-center rounded-md bg-primary text-primary-foreground">
                  <Bot className="size-3.5" />
                </div>
              )}

              <div
                aria-live={isActiveStream ? 'polite' : undefined}
                aria-atomic={isActiveStream ? false : undefined}
                className={`max-w-[85%] rounded-xl px-3.5 py-2.5 text-sm shadow-2xs ${
                  isUser
                    ? 'bg-primary text-primary-foreground'
                    : 'border border-border bg-card text-foreground'
                }`}
              >
                {!isUser && msg.toolCalls && msg.toolCalls.length > 0 && (
                  <div className="mb-2 flex flex-wrap gap-1.5">
                    {msg.toolCalls.map((chip, idx) => (
                      <ToolChip key={chip.id ?? `${chip.toolName}-${idx}`} chip={chip} />
                    ))}
                  </div>
                )}

                {isUser ? (
                  <p className="whitespace-pre-wrap break-words text-sm leading-relaxed">
                    {msg.content}
                  </p>
                ) : isActiveStream && !msg.content ? (
                  <div
                    role="status"
                    aria-label="Assistant is typing"
                    className="inline-flex items-center gap-1.5 text-xs text-muted-foreground"
                  >
                    <Loader2 className="size-3.5 animate-spin" />
                    <span>Thinking...</span>
                  </div>
                ) : (
                  <SafeMarkdown content={msg.content} />
                )}

                {!isUser && msg.stopped && (
                  <div className="mt-2 inline-flex items-center gap-1 rounded border border-amber-200 bg-amber-50 px-1.5 py-0.5 text-[10px] font-medium text-amber-800">
                    <Square className="size-2.5 fill-current" />
                    <span>Stopped</span>
                  </div>
                )}
              </div>

              {isUser && (
                <div className="mt-0.5 flex size-7 shrink-0 items-center justify-center rounded-md border border-border bg-muted text-foreground">
                  <User className="size-3.5" />
                </div>
              )}
            </div>
          );
        })}
      </div>

      {userScrolledUp && (
        <div className="pointer-events-none absolute inset-x-0 bottom-3 flex justify-center">
          <button
            type="button"
            onClick={scrollToBottom}
            className="pointer-events-auto inline-flex items-center gap-1.5 rounded-full border border-border bg-background px-3 py-1 text-xs font-medium text-foreground shadow-sm hover:bg-muted"
          >
            <ArrowDown className="size-3.5" />
            Jump to latest
          </button>
        </div>
      )}
    </div>
  );
}
