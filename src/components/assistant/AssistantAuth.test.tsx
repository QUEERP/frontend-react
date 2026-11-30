import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { HttpResponse, http } from 'msw';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { ASSISTANT_LAST_BUSINESS_STORAGE_KEY } from '@/lib/assistant/assistantApi';
import { assistantBusinessesFixture, assistantMeFixture } from '@/mocks/fixtures/auth';
import { server } from '@/mocks/server';
import { AssistantShell } from './AssistantShell';

describe('AssistantShell Auth, Business Picker & Security', () => {
  beforeEach(() => {
    window.localStorage.clear();
    window.sessionStorage.clear();
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  it('renders login form on 401 and displays wrong password, inactive user, expired subscription, and disabled states', async () => {
    server.use(
      http.get('*/api/assistant/auth/me', () =>
        HttpResponse.json({ success: false, code: 'SESSION_REQUIRED' }, { status: 401 }),
      ),
    );

    render(<AssistantShell />);
    expect(
      await screen.findByRole('heading', { name: /Sign in to AI Assistant/i }),
    ).toBeInTheDocument();

    // 1. Wrong password
    server.use(
      http.post('*/api/assistant/auth/login', () =>
        HttpResponse.json(
          { success: false, code: 'INVALID_CREDENTIALS', message: 'Invalid email or password' },
          { status: 401 },
        ),
      ),
    );
    fireEvent.change(screen.getByLabelText(/^Email$/i), { target: { value: 'owner@test.com' } });
    fireEvent.change(screen.getByLabelText(/^Password$/i), { target: { value: 'wrong' } });
    fireEvent.click(screen.getByRole('button', { name: /Sign in/i }));
    expect(await screen.findByText(/Invalid credentials/i)).toBeInTheDocument();

    // 2. Inactive user
    server.use(
      http.post('*/api/assistant/auth/login', () =>
        HttpResponse.json(
          { success: false, code: 'USER_INACTIVE', message: 'User account is disabled' },
          { status: 403 },
        ),
      ),
    );
    fireEvent.click(screen.getByRole('button', { name: /Sign in/i }));
    expect(await screen.findByText(/Account inactive/i)).toBeInTheDocument();

    // 3. Expired subscription returned after login -> renders expired subscription banner
    server.use(
      http.post('*/api/assistant/auth/login', () =>
        HttpResponse.json({
          success: true,
          ...assistantMeFixture,
          assistantEnabledForBusiness: false,
          business: {
            ...assistantMeFixture.business,
            id: 'biz-test-2',
            name: 'Secondary Services Ltd',
            subscription: { status: 'EXPIRED', expiresAt: null, isActive: false },
          },
          businesses: assistantBusinessesFixture,
        }),
      ),
    );
    fireEvent.click(screen.getByRole('button', { name: /Sign in/i }));
    expect(await screen.findByText(/Subscription expired or inactive/i)).toBeInTheDocument();
  });

  it('sends X-Assistant-Request + credentials, saves only business ID in localStorage, switches business, and handles expiry/logout', async () => {
    const fetchSpy = vi.spyOn(globalThis, 'fetch');
    const seenHeaders: Array<string | null> = [];

    server.use(
      http.get('*/api/assistant/auth/me', () =>
        HttpResponse.json({ success: false, code: 'SESSION_REQUIRED' }, { status: 401 }),
      ),
      http.post('*/api/assistant/auth/login', ({ request }) => {
        seenHeaders.push(request.headers.get('x-assistant-request'));
        return HttpResponse.json({
          success: true,
          ...assistantMeFixture,
          businesses: assistantBusinessesFixture,
        });
      }),
    );

    render(<AssistantShell />);
    await screen.findByRole('heading', { name: /Sign in to AI Assistant/i });

    fireEvent.change(screen.getByLabelText(/^Email$/i), { target: { value: 'owner@test.com' } });
    fireEvent.change(screen.getByLabelText(/^Password$/i), { target: { value: 'secret-pass' } });
    fireEvent.click(screen.getByRole('button', { name: /Sign in/i }));

    expect(
      await screen.findByText(/Assistant Session Ready — Testing Trading Co/i),
    ).toBeInTheDocument();
    expect(seenHeaders[0]).toBe('1');
    const loginCall = fetchSpy.mock.calls.find(([url]) => String(url).includes('/auth/login'));
    expect((loginCall?.[1] as RequestInit | undefined)?.credentials).toBe('include');

    // Only business ID in localStorage; never tokens or passwords
    expect(window.localStorage.getItem(ASSISTANT_LAST_BUSINESS_STORAGE_KEY)).toBe('biz-test-1');
    expect(JSON.stringify(window.localStorage)).not.toContain('secret-pass');
    expect(JSON.stringify(window.localStorage)).not.toContain('token');

    // Switch to business without ai_assistant -> shows not enabled screen
    const switcher = screen.getByLabelText(/Active Business/i);
    fireEvent.change(switcher, { target: { value: 'biz-test-2' } });
    expect(
      await screen.findByText(/AI Assistant is not enabled for this business/i),
    ).toBeInTheDocument();
    expect(window.localStorage.getItem(ASSISTANT_LAST_BUSINESS_STORAGE_KEY)).toBe('biz-test-2');

    // Simulate 401 session expiry on next switch
    server.use(
      http.post('*/api/assistant/session/business', () =>
        HttpResponse.json({ success: false, code: 'SESSION_EXPIRED' }, { status: 401 }),
      ),
    );
    fireEvent.change(screen.getByLabelText(/Active Business/i), {
      target: { value: 'biz-test-1' },
    });
    expect(
      await screen.findByText(/Your session expired\. Please sign in again\./i),
    ).toBeInTheDocument();

    // Sign back in then click Sign out
    fireEvent.change(screen.getByLabelText(/^Email$/i), { target: { value: 'owner@test.com' } });
    fireEvent.change(screen.getByLabelText(/^Password$/i), { target: { value: 'secret-pass' } });
    fireEvent.click(screen.getByRole('button', { name: /Sign in/i }));
    await screen.findByText(/Assistant Session Ready — Testing Trading Co/i);

    fireEvent.click(screen.getByRole('button', { name: /Sign out/i }));
    await waitFor(() => {
      expect(screen.getByRole('heading', { name: /Sign in to AI Assistant/i })).toBeInTheDocument();
    });
  });

  it('displays dedicated message when active business is inactive', async () => {
    server.use(
      http.get('*/api/assistant/auth/me', () =>
        HttpResponse.json({
          ...assistantMeFixture,
          assistantEnabledForBusiness: false,
          business: {
            ...assistantMeFixture.business,
            isActive: false,
          },
        }),
      ),
    );

    render(<AssistantShell />);
    expect(await screen.findByText(/This business is inactive/i)).toBeInTheDocument();
  });
});
