import { useState, type KeyboardEvent } from 'react';
import * as AlertDialog from '@radix-ui/react-alert-dialog';
import { Check, Loader2, MessageSquare, Pencil, Plus, Trash2, X } from 'lucide-react';
import type { ConversationSummary } from '@/lib/assistant/chatTypes';

export interface ConversationSidebarProps {
  conversations: ConversationSummary[];
  activeConversationId: string | null;
  loading: boolean;
  mobileOpen: boolean;
  onCloseMobile: () => void;
  onNewChat: () => void;
  onSelect: (conversationId: string) => void;
  onRename: (conversationId: string, title: string) => Promise<void>;
  onDelete: (conversationId: string) => Promise<void>;
}

function formatRelativeTime(isoDate: string, nowMs = Date.now()): string {
  const ts = Date.parse(isoDate);
  if (!Number.isFinite(ts)) return '';
  const diffSec = Math.max(0, Math.floor((nowMs - ts) / 1000));
  if (diffSec < 60) return 'just now';
  const diffMin = Math.floor(diffSec / 60);
  if (diffMin < 60) return `${diffMin}m ago`;
  const diffHours = Math.floor(diffMin / 60);
  if (diffHours < 24) return `${diffHours}h ago`;
  const diffDays = Math.floor(diffHours / 24);
  if (diffDays < 30) return `${diffDays}d ago`;
  return new Date(ts).toLocaleDateString();
}

export function ConversationSidebar({
  conversations,
  activeConversationId,
  loading,
  mobileOpen,
  onCloseMobile,
  onNewChat,
  onSelect,
  onRename,
  onDelete,
}: ConversationSidebarProps) {
  const [editingId, setEditingId] = useState<string | null>(null);
  const [draftTitle, setDraftTitle] = useState('');
  const [savingId, setSavingId] = useState<string | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<ConversationSummary | null>(null);
  const [deleting, setDeleting] = useState(false);

  const sorted = [...conversations].sort(
    (a, b) => Date.parse(b.updatedAt) - Date.parse(a.updatedAt),
  );

  function startEditing(conv: ConversationSummary) {
    setEditingId(conv.id);
    setDraftTitle(conv.title);
  }

  async function commitRename(convId: string) {
    const trimmed = draftTitle.trim();
    if (!trimmed) {
      setEditingId(null);
      return;
    }
    setSavingId(convId);
    try {
      await onRename(convId, trimmed);
      setEditingId(null);
    } finally {
      setSavingId(null);
    }
  }

  function handleRenameKeyDown(event: KeyboardEvent<HTMLInputElement>, convId: string) {
    if (event.key === 'Enter') {
      event.preventDefault();
      void commitRename(convId);
    } else if (event.key === 'Escape') {
      setEditingId(null);
    }
  }

  async function confirmDelete() {
    if (!deleteTarget) return;
    setDeleting(true);
    try {
      await onDelete(deleteTarget.id);
      setDeleteTarget(null);
    } finally {
      setDeleting(false);
    }
  }

  const sidebarBody = (
    <div className="flex h-full flex-col gap-2">
      <div className="flex items-center justify-between gap-2">
        <button
          type="button"
          onClick={() => {
            onNewChat();
            onCloseMobile();
          }}
          className="inline-flex flex-1 items-center justify-center gap-1.5 rounded-md bg-primary px-3 py-2 text-xs font-medium text-primary-foreground transition-opacity hover:opacity-90"
        >
          <Plus className="size-3.5" />
          New chat
        </button>
        <button
          type="button"
          onClick={onCloseMobile}
          aria-label="Close conversations"
          className="inline-flex size-8 items-center justify-center rounded-md border border-border bg-background text-muted-foreground hover:bg-muted md:hidden"
        >
          <X className="size-4" />
        </button>
      </div>

      <div className="flex-1 space-y-1 overflow-y-auto pr-0.5">
        {loading && (
          <div className="flex items-center gap-2 px-2 py-4 text-xs text-muted-foreground">
            <Loader2 className="size-3.5 animate-spin" />
            Loading conversations...
          </div>
        )}

        {!loading && sorted.length === 0 && (
          <p className="px-2 py-4 text-center text-xs text-muted-foreground">
            No conversations yet. Start a new chat.
          </p>
        )}

        {!loading &&
          sorted.map((conv) => {
            const isActive = conv.id === activeConversationId;
            const isEditing = editingId === conv.id;

            return (
              <div
                key={conv.id}
                className={`group rounded-md border p-2 text-xs transition-colors ${
                  isActive
                    ? 'border-primary/40 bg-primary/10 text-foreground'
                    : 'border-transparent hover:border-border hover:bg-background/80'
                }`}
              >
                {isEditing ? (
                  <div className="flex items-center gap-1">
                    <input
                      type="text"
                      aria-label="Rename conversation title"
                      value={draftTitle}
                      autoFocus
                      disabled={savingId === conv.id}
                      onChange={(e) => setDraftTitle(e.target.value)}
                      onKeyDown={(e) => handleRenameKeyDown(e, conv.id)}
                      className="min-w-0 flex-1 rounded border border-border bg-background px-1.5 py-1 text-xs text-foreground outline-none focus:ring-1 focus:ring-primary"
                    />
                    <button
                      type="button"
                      aria-label="Save title"
                      disabled={savingId === conv.id}
                      onClick={() => void commitRename(conv.id)}
                      className="rounded p-1 text-emerald-700 hover:bg-emerald-50"
                    >
                      <Check className="size-3.5" />
                    </button>
                    <button
                      type="button"
                      aria-label="Cancel rename"
                      onClick={() => setEditingId(null)}
                      className="rounded p-1 text-muted-foreground hover:bg-muted"
                    >
                      <X className="size-3.5" />
                    </button>
                  </div>
                ) : (
                  <div className="flex items-start justify-between gap-1.5">
                    <button
                      type="button"
                      onClick={() => {
                        onSelect(conv.id);
                        onCloseMobile();
                      }}
                      className="min-w-0 flex-1 text-left"
                    >
                      <div className="flex items-center gap-1.5">
                        <MessageSquare className="size-3 shrink-0 text-muted-foreground" />
                        <span className="truncate font-medium text-foreground">{conv.title}</span>
                      </div>
                      <span className="mt-0.5 block pl-4 text-[10px] text-muted-foreground">
                        {formatRelativeTime(conv.updatedAt)}
                      </span>
                    </button>

                    <div className="flex shrink-0 items-center gap-0.5">
                      <button
                        type="button"
                        aria-label={`Rename ${conv.title}`}
                        onClick={() => startEditing(conv)}
                        className="rounded p-1 text-muted-foreground hover:bg-muted hover:text-foreground"
                      >
                        <Pencil className="size-3" />
                      </button>
                      <button
                        type="button"
                        aria-label={`Delete ${conv.title}`}
                        onClick={() => setDeleteTarget(conv)}
                        className="rounded p-1 text-muted-foreground hover:bg-red-50 hover:text-red-700"
                      >
                        <Trash2 className="size-3" />
                      </button>
                    </div>
                  </div>
                )}
              </div>
            );
          })}
      </div>

      <AlertDialog.Root
        open={Boolean(deleteTarget)}
        onOpenChange={(open) => {
          if (!open && !deleting) setDeleteTarget(null);
        }}
      >
        <AlertDialog.Portal>
          <AlertDialog.Overlay className="fixed inset-0 z-50 bg-black/40" />
          <AlertDialog.Content className="fixed top-1/2 left-1/2 z-50 w-[90vw] max-w-sm -translate-x-1/2 -translate-y-1/2 rounded-xl border border-border bg-card p-5 shadow-lg">
            <AlertDialog.Title className="text-sm font-semibold text-foreground">
              Delete conversation?
            </AlertDialog.Title>
            <AlertDialog.Description className="mt-1.5 text-xs text-muted-foreground">
              This will permanently delete &ldquo;{deleteTarget?.title}&rdquo; and its messages.
            </AlertDialog.Description>
            <div className="mt-4 flex justify-end gap-2">
              <AlertDialog.Cancel asChild>
                <button
                  type="button"
                  disabled={deleting}
                  className="rounded-md border border-border bg-background px-3 py-1.5 text-xs font-medium text-foreground hover:bg-muted"
                >
                  Cancel
                </button>
              </AlertDialog.Cancel>
              <AlertDialog.Action asChild>
                <button
                  type="button"
                  disabled={deleting}
                  onClick={(e) => {
                    e.preventDefault();
                    void confirmDelete();
                  }}
                  className="inline-flex items-center gap-1.5 rounded-md bg-red-600 px-3 py-1.5 text-xs font-medium text-white hover:bg-red-700 disabled:opacity-50"
                >
                  {deleting && <Loader2 className="size-3 animate-spin" />}
                  Delete
                </button>
              </AlertDialog.Action>
            </div>
          </AlertDialog.Content>
        </AlertDialog.Portal>
      </AlertDialog.Root>
    </div>
  );

  return (
    <>
      {/* Desktop sidebar */}
      <aside
        aria-label="Conversations"
        className="hidden w-64 shrink-0 flex-col rounded-lg border border-border bg-muted/30 p-3 md:flex"
      >
        {sidebarBody}
      </aside>

      {/* Mobile drawer */}
      {mobileOpen && (
        <div className="fixed inset-0 z-40 flex md:hidden">
          <div aria-hidden="true" onClick={onCloseMobile} className="fixed inset-0 bg-black/30" />
          <aside
            aria-label="Conversations drawer"
            className="relative z-10 flex h-full w-72 max-w-[85vw] flex-col border-r border-border bg-card p-3 shadow-xl"
          >
            {sidebarBody}
          </aside>
        </div>
      )}
    </>
  );
}
