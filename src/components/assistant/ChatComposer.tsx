import { useEffect, useRef, type KeyboardEvent } from 'react';
import { Send, Square } from 'lucide-react';

export const MAX_CHAT_MESSAGE_LENGTH = 4000;

export interface ChatComposerProps {
  value: string;
  onChange: (next: string) => void;
  onSend: () => void;
  onStop: () => void;
  isStreaming: boolean;
  disabled?: boolean;
}

export function ChatComposer({
  value,
  onChange,
  onSend,
  onStop,
  isStreaming,
  disabled = false,
}: ChatComposerProps) {
  const textareaRef = useRef<HTMLTextAreaElement | null>(null);

  useEffect(() => {
    const el = textareaRef.current;
    if (!el) return;
    el.style.height = 'auto';
    const maxPx = 160;
    el.style.height = `${Math.min(el.scrollHeight, maxPx)}px`;
  }, [value]);

  const trimmedLength = value.trim().length;
  const isOverLimit = value.length > MAX_CHAT_MESSAGE_LENGTH;
  const canSend = !disabled && !isStreaming && trimmedLength > 0 && !isOverLimit;

  function handleKeyDown(event: KeyboardEvent<HTMLTextAreaElement>) {
    if (event.key === 'Enter' && !event.shiftKey && !event.nativeEvent.isComposing) {
      event.preventDefault();
      if (canSend) {
        onSend();
      }
    }
  }

  return (
    <div className="border-t border-border bg-card/80 p-3">
      <div className="flex items-end gap-2 rounded-lg border border-border bg-background p-2 focus-within:ring-2 focus-within:ring-primary/40">
        <textarea
          ref={textareaRef}
          rows={1}
          aria-label="Message QueERP AI Assistant"
          placeholder="Ask about purchase orders, stock levels, unpaid invoices, or leaves..."
          value={value}
          disabled={disabled || isStreaming}
          onChange={(e) => onChange(e.target.value)}
          onKeyDown={handleKeyDown}
          className="max-h-40 min-h-[36px] flex-1 resize-none bg-transparent px-1 py-1 text-sm text-foreground outline-none placeholder:text-muted-foreground disabled:cursor-not-allowed disabled:opacity-60"
        />

        {isStreaming ? (
          <button
            type="button"
            onClick={onStop}
            className="inline-flex h-9 shrink-0 items-center gap-1.5 rounded-md border border-red-200 bg-red-50 px-3 text-xs font-medium text-red-700 hover:bg-red-100"
          >
            <Square className="size-3.5 fill-current" />
            Stop
          </button>
        ) : (
          <button
            type="button"
            disabled={!canSend}
            onClick={onSend}
            aria-label="Send message"
            className="inline-flex h-9 shrink-0 items-center gap-1.5 rounded-md bg-primary px-3 text-xs font-medium text-primary-foreground transition-opacity hover:opacity-90 disabled:cursor-not-allowed disabled:opacity-50"
          >
            <Send className="size-3.5" />
            Send
          </button>
        )}
      </div>

      <div className="mt-1.5 flex items-center justify-between px-1 text-[11px] text-muted-foreground">
        <span>Enter to send • Shift+Enter for new line</span>
        <span className={isOverLimit ? 'font-medium text-red-600' : ''}>
          {value.length} / {MAX_CHAT_MESSAGE_LENGTH}
          {isOverLimit ? ' (limit exceeded)' : ''}
        </span>
      </div>
    </div>
  );
}
