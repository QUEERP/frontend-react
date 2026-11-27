import { useEffect, useState } from 'react';
import * as Separator from '@radix-ui/react-separator';
import { Bot, CheckCircle2, Loader2, MessageSquare, ShieldCheck, XCircle } from 'lucide-react';
import type { AssistantHealthResponse } from '@/mocks/fixtures/health';

export interface AssistantShellProps {
  businessId?: string;
}

type HealthState =
  | { status: 'loading' }
  | { status: 'ready'; data: AssistantHealthResponse }
  | { status: 'error'; message: string };

const ASSISTANT_API_BASE = (import.meta.env.VITE_ASSISTANT_API_URL || '').replace(/\/$/, '');

export function AssistantShell({ businessId }: AssistantShellProps) {
  const [health, setHealth] = useState<HealthState>({ status: 'loading' });

  useEffect(() => {
    let active = true;
    const base = ASSISTANT_API_BASE || '/api/assistant';
    const healthUrl = base.endsWith('/api/assistant')
      ? `${base}/health`
      : `${base}/api/assistant/health`;

    fetch(healthUrl, { credentials: 'include' })
      .then(async (res) => {
        if (!res.ok) throw new Error(`HTTP ${res.status}`);
        return (await res.json()) as AssistantHealthResponse;
      })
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

    return () => {
      active = false;
    };
  }, []);

  return (
    <div className="flex min-h-[calc(100vh-4rem)] flex-col rounded-xl border border-border bg-card shadow-xs">
      <header className="flex flex-wrap items-center justify-between gap-3 px-5 py-4">
        <div className="flex items-center gap-3">
          <div className="flex size-9 items-center justify-center rounded-lg bg-primary text-primary-foreground">
            <Bot className="size-4" />
          </div>
          <div>
            <h1 className="text-base font-semibold leading-tight text-foreground">
              QueERP AI Assistant
            </h1>
            <p className="text-xs text-muted-foreground">
              Read-only workspace{businessId ? ` • Business ${businessId}` : ''}
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2">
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
        </div>
      </header>

      <Separator.Root className="h-px bg-border" />

      <div className="grid flex-1 gap-4 p-5 md:grid-cols-[240px_1fr]">
        <aside className="space-y-2 rounded-lg border border-border bg-muted/30 p-3">
          <div className="flex items-center gap-2 rounded-md bg-primary px-3 py-2 text-xs font-medium text-primary-foreground">
            <MessageSquare className="size-3.5" />
            <span>Assistant Chat</span>
          </div>
          <div className="flex items-center gap-2 rounded-md px-3 py-2 text-xs text-muted-foreground">
            <ShieldCheck className="size-3.5" />
            <span>Access Control (Step 3)</span>
          </div>
        </aside>

        <section className="flex flex-col justify-center rounded-lg border border-dashed border-border p-6 text-center">
          <p className="text-sm font-medium text-foreground">Assistant Shell Initialized (F01)</p>
          <p className="mt-1 text-xs text-muted-foreground">
            Authentication, permission mirror, SSE chat streaming, and read-only ERP tools will be
            connected in subsequent steps.
          </p>
        </section>
      </div>
    </div>
  );
}
