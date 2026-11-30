import { useEffect, useState } from 'react';
import * as Separator from '@radix-ui/react-separator';
import {
  AlertTriangle,
  Bot,
  Building2,
  CheckCircle2,
  Loader2,
  LogOut,
  MessageSquare,
  ShieldCheck,
  XCircle,
} from 'lucide-react';
import { AssistantLoginCard } from '@/components/assistant/AssistantLoginCard';
import {
  AssistantApiError,
  assistantApi,
  getSavedBusinessId,
  saveLastBusinessId,
} from '@/lib/assistant/assistantApi';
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

export function AssistantShell({ businessId }: AssistantShellProps) {
  const [health, setHealth] = useState<HealthState>({ status: 'loading' });
  const [auth, setAuth] = useState<AuthState>({ status: 'loading' });
  const [loginError, setLoginError] = useState<{ code: string; message: string } | null>(null);
  const [switchedBusinessId, setSwitchedBusinessId] = useState<string | null>(null);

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
    setAuth({ ...auth, switchingBusiness: true, businessError: null });
    try {
      const updated = await assistantApi.switchBusiness(nextBusinessId);
      saveLastBusinessId(updated.business.id);
      setSwitchedBusinessId(updated.business.id);
      setAuth({
        ...auth,
        me: updated,
        switchingBusiness: false,
        businessError: null,
      });
    } catch (err) {
      if (err instanceof AssistantApiError && err.status === 401) {
        setAuth({
          status: 'unauthenticated',
          notice: 'Your session expired. Please sign in again.',
        });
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
    try {
      await assistantApi.logout();
    } finally {
      setLoginError(null);
      setSwitchedBusinessId(null);
      setAuth({ status: 'unauthenticated', notice: null });
    }
  }

  const displayedBusinessId =
    switchedBusinessId ??
    businessId ??
    (auth.status === 'authenticated' ? auth.me.business.id : undefined);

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

      {auth.status === 'authenticated' && (
        <div className="grid flex-1 gap-4 p-5 md:grid-cols-[240px_1fr]">
          <aside className="space-y-2 rounded-lg border border-border bg-muted/30 p-3">
            <div className="flex items-center gap-2 rounded-md bg-primary px-3 py-2 text-xs font-medium text-primary-foreground">
              <MessageSquare className="size-3.5" />
              <span>Assistant Chat</span>
            </div>
            <div className="flex items-center gap-2 rounded-md px-3 py-2 text-xs text-muted-foreground">
              <ShieldCheck className="size-3.5" />
              <span>
                {auth.me.isOwner ? 'Owner (Full Access)' : auth.me.user.role?.name || 'Member'}
              </span>
            </div>
          </aside>

          <section className="flex flex-col justify-between rounded-lg border border-dashed border-border bg-background/60 p-6">
            {auth.businessError && (
              <div
                role="alert"
                className="mb-4 flex items-start gap-2 rounded-lg border border-red-200 bg-red-50 p-3 text-xs text-red-700"
              >
                <AlertTriangle className="mt-0.5 size-4 shrink-0" />
                <span>{auth.businessError}</span>
              </div>
            )}

            {!auth.me.assistantEnabledForBusiness ? (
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
            ) : (
              <div className="m-auto max-w-md text-center">
                <h2 className="text-sm font-semibold text-foreground">
                  Assistant Session Ready — {auth.me.business.name}
                </h2>
                <p className="mt-1 text-xs text-muted-foreground">
                  Signed in as {auth.me.user.name || auth.me.user.email}. Phase 1 read-only tools
                  and chat streaming will connect in Step 3.
                </p>
              </div>
            )}
          </section>
        </div>
      )}
    </div>
  );
}
