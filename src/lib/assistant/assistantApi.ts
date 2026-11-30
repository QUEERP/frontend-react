import type {
  AssistantBusinessOption,
  AssistantLoginResponse,
  AssistantMeResponse,
} from '@/mocks/fixtures/auth';
import type { AssistantHealthResponse } from '@/mocks/fixtures/health';

export const ASSISTANT_LAST_BUSINESS_STORAGE_KEY = 'queerp_assistant_last_business_id';

export class AssistantApiError extends Error {
  public readonly status: number;
  public readonly code: string;
  public readonly retryAfter?: number;

  constructor(status: number, code: string, message: string, retryAfter?: number) {
    super(message);
    this.name = 'AssistantApiError';
    this.status = status;
    this.code = code;
    this.retryAfter = retryAfter;
  }
}

export function getAssistantBaseUrl(): string {
  const raw = (import.meta.env.VITE_ASSISTANT_API_URL || '').replace(/\/$/, '');
  if (!raw) return '/api/assistant';
  return raw.endsWith('/api/assistant') ? raw : `${raw}/api/assistant`;
}

export async function requestAssistant<T>(path: string, init: RequestInit = {}): Promise<T> {
  const headers = new Headers(init.headers);
  headers.set('Accept', 'application/json');
  headers.set('X-Assistant-Request', '1');
  if (init.body !== undefined && !headers.has('Content-Type')) {
    headers.set('Content-Type', 'application/json');
  }

  const res = await fetch(`${getAssistantBaseUrl()}${path}`, {
    ...init,
    headers,
    credentials: 'include',
  });

  const text = await res.text();
  let parsed: Record<string, unknown> = {};
  if (text) {
    try {
      parsed = JSON.parse(text) as Record<string, unknown>;
    } catch {
      parsed = {};
    }
  }

  if (!res.ok) {
    const code = typeof parsed.code === 'string' ? parsed.code : `HTTP_${res.status}`;
    const message =
      typeof parsed.message === 'string' && parsed.message.trim()
        ? parsed.message
        : `Request failed (HTTP ${res.status})`;
    const retryAfter =
      typeof parsed.retryAfter === 'number' && Number.isFinite(parsed.retryAfter)
        ? parsed.retryAfter
        : undefined;
    throw new AssistantApiError(res.status, code, message, retryAfter);
  }

  return parsed as unknown as T;
}

export function getSavedBusinessId(): string | null {
  try {
    const value = window.localStorage.getItem(ASSISTANT_LAST_BUSINESS_STORAGE_KEY);
    return value && value.trim().length > 0 ? value.trim() : null;
  } catch {
    return null;
  }
}

export function saveLastBusinessId(businessId: string): void {
  try {
    if (businessId.trim()) {
      window.localStorage.setItem(ASSISTANT_LAST_BUSINESS_STORAGE_KEY, businessId.trim());
    }
  } catch {
    // Ignore storage failures in restricted browser environments
  }
}

export const assistantApi = {
  getHealth(): Promise<AssistantHealthResponse> {
    return requestAssistant<AssistantHealthResponse>('/health', { method: 'GET' });
  },

  getMe(): Promise<AssistantMeResponse> {
    return requestAssistant<AssistantMeResponse>('/auth/me', { method: 'GET' });
  },

  listBusinesses(): Promise<{
    success: true;
    activeBusinessId: string;
    businesses: AssistantBusinessOption[];
  }> {
    return requestAssistant('/businesses', { method: 'GET' });
  },

  login(payload: {
    email: string;
    password: string;
    businessId?: string;
    preferredBusinessId?: string;
  }): Promise<AssistantLoginResponse> {
    return requestAssistant<AssistantLoginResponse>('/auth/login', {
      method: 'POST',
      body: JSON.stringify(payload),
    });
  },

  switchBusiness(businessId: string): Promise<{ success: true } & AssistantMeResponse> {
    return requestAssistant('/session/business', {
      method: 'POST',
      body: JSON.stringify({ businessId }),
    });
  },

  logout(): Promise<{ success: true }> {
    return requestAssistant('/auth/logout', { method: 'POST', body: JSON.stringify({}) });
  },
};
