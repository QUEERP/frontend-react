import { useState, type FormEvent } from 'react';
import { AlertCircle, Loader2, Lock } from 'lucide-react';

export interface AssistantLoginCardProps {
  onSubmit: (credentials: { email: string; password: string }) => Promise<void>;
  errorState: { code: string; message: string } | null;
  sessionNotice?: string | null;
}

function getBannerTitle(code: string): string {
  switch (code) {
    case 'INVALID_CREDENTIALS':
      return 'Invalid credentials';
    case 'USER_INACTIVE':
      return 'Account inactive';
    case 'SUBSCRIPTION_INACTIVE':
      return 'Subscription expired or inactive';
    case 'ASSISTANT_NOT_ENABLED':
    case 'ASSISTANT_UNAVAILABLE':
      return 'AI Assistant not enabled';
    case 'RATE_LIMITED':
      return 'Too many login attempts';
    default:
      return 'Unable to sign in';
  }
}

export function AssistantLoginCard({
  onSubmit,
  errorState,
  sessionNotice,
}: AssistantLoginCardProps) {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [submitting, setSubmitting] = useState(false);

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!email.trim() || !password) return;
    setSubmitting(true);
    try {
      await onSubmit({ email: email.trim(), password });
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="mx-auto my-8 w-full max-w-md rounded-xl border border-border bg-card p-6 shadow-xs">
      <div className="mb-5 flex items-center gap-3">
        <div className="flex size-9 items-center justify-center rounded-lg bg-primary text-primary-foreground">
          <Lock className="size-4" />
        </div>
        <div>
          <h2 className="text-base font-semibold text-foreground">Sign in to AI Assistant</h2>
          <p className="text-xs text-muted-foreground">
            Authenticate with your QueERP account. Credentials stay on the server.
          </p>
        </div>
      </div>

      {sessionNotice && (
        <div
          role="status"
          className="mb-4 flex items-start gap-2 rounded-lg border border-amber-200 bg-amber-50 p-3 text-xs text-amber-800"
        >
          <AlertCircle className="mt-0.5 size-4 shrink-0" />
          <span>{sessionNotice}</span>
        </div>
      )}

      {errorState && (
        <div
          role="alert"
          className="mb-4 flex items-start gap-2 rounded-lg border border-red-200 bg-red-50 p-3 text-xs text-red-700"
        >
          <AlertCircle className="mt-0.5 size-4 shrink-0" />
          <div>
            <p className="font-semibold">{getBannerTitle(errorState.code)}</p>
            <p className="mt-0.5">{errorState.message}</p>
          </div>
        </div>
      )}

      <form onSubmit={handleSubmit} className="space-y-4">
        <div className="space-y-1.5">
          <label htmlFor="assistant-login-email" className="text-xs font-medium text-foreground">
            Email
          </label>
          <input
            id="assistant-login-email"
            type="email"
            autoComplete="email"
            required
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            placeholder="you@company.com"
            className="w-full rounded-md border border-border bg-background px-3 py-2 text-sm text-foreground outline-none focus:ring-2 focus:ring-primary"
          />
        </div>

        <div className="space-y-1.5">
          <label htmlFor="assistant-login-password" className="text-xs font-medium text-foreground">
            Password
          </label>
          <input
            id="assistant-login-password"
            type="password"
            autoComplete="current-password"
            required
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            placeholder="••••••••"
            className="w-full rounded-md border border-border bg-background px-3 py-2 text-sm text-foreground outline-none focus:ring-2 focus:ring-primary"
          />
        </div>

        <button
          type="submit"
          disabled={submitting || !email.trim() || !password}
          className="inline-flex w-full items-center justify-center gap-2 rounded-md bg-primary px-4 py-2 text-sm font-medium text-primary-foreground transition-opacity hover:opacity-90 disabled:cursor-not-allowed disabled:opacity-50"
        >
          {submitting && <Loader2 className="size-4 animate-spin" />}
          <span>{submitting ? 'Signing in...' : 'Sign in'}</span>
        </button>
      </form>
    </div>
  );
}

