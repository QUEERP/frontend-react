import '@testing-library/jest-dom/vitest';
import { render, screen } from '@testing-library/react';
import { createMemoryRouter, RouterProvider } from 'react-router-dom';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { router } from './router';

if (typeof globalThis.ResizeObserver === 'undefined') {
  globalThis.ResizeObserver = class ResizeObserver {
    observe() {}
    unobserve() {}
    disconnect() {}
  };
}

if (typeof window.matchMedia !== 'function') {
  Object.defineProperty(window, 'matchMedia', {
    writable: true,
    value: (query: string) => ({
      matches: false,
      media: query,
      onchange: null,
      addListener: () => {},
      removeListener: () => {},
      addEventListener: () => {},
      removeEventListener: () => {},
      dispatchEvent: () => false,
    }),
  });
}

vi.mock('@/pages/signin/page', () => ({
  default: () => <div data-testid="signin-page">SignIn Screen</div>,
}));

vi.mock('@/pages/dashboard/[businessId]/layout', () => ({
  default: ({ children }: { children: React.ReactNode }) => (
    <div data-testid="dashboard-layout">{children}</div>
  ),
}));

vi.mock('@/pages/dashboard/[businessId]/page', () => ({
  default: () => <div data-testid="dashboard-home">Business Dashboard</div>,
}));

function clearBrowserAuth() {
  document.cookie = 'token=; Path=/; Max-Age=0';
  document.cookie = 'accessToken=; Path=/; Max-Age=0';
  document.cookie = 'activeBusinessId=; Path=/; Max-Age=0';
  document.cookie = 'isSubscriptionAdmin=; Path=/; Max-Age=0';
  document.cookie = 'userRole=; Path=/; Max-Age=0';
  localStorage.clear();
  sessionStorage.clear();
}

describe('Root, /dashboard, and fallback URL redirects', () => {
  beforeEach(() => {
    clearBrowserAuth();
  });

  it('redirects unauthenticated users on /, /dashboard, and unknown URLs to /signin', async () => {
    for (const initialUrl of ['/', '/dashboard', '/dashboard/', '/unknown-typo']) {
      const memoryRouter = createMemoryRouter(router.routes, {
        initialEntries: [initialUrl],
      });
      const { unmount } = render(<RouterProvider router={memoryRouter} />);
      expect(await screen.findByTestId('signin-page', {}, { timeout: 5000 })).toBeInTheDocument();
      expect(memoryRouter.state.location.pathname).toBe('/signin');
      unmount();
    }
  });

  it('redirects logged-in users on /, /dashboard, and unknown/truncated URLs to their active business dashboard', async () => {
    document.cookie = 'token=valid-session-token; Path=/';
    document.cookie = 'activeBusinessId=biz-999; Path=/';

    for (const initialUrl of [
      '/',
      '/dashboard',
      '/dashboard/',
      '/dash',
      '/dashboard/biz-999/nonexistent-subpage',
    ]) {
      const memoryRouter = createMemoryRouter(router.routes, {
        initialEntries: [initialUrl],
      });
      const { unmount } = render(<RouterProvider router={memoryRouter} />);
      expect(await screen.findByTestId('dashboard-home', {}, { timeout: 5000 })).toBeInTheDocument();
      expect(memoryRouter.state.location.pathname).toBe('/dashboard/biz-999');
      unmount();
    }
  });
});

