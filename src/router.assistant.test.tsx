import { render, screen } from '@testing-library/react';
import { createMemoryRouter, RouterProvider } from 'react-router-dom';
import { describe, expect, it, vi } from 'vitest';
import { router } from './router';

const mockUseBusinessData = vi.fn();

vi.mock('@/components/dashboard/business-data-provider', () => ({
  BusinessDataProvider: ({ children }: { children: React.ReactNode }) => <>{children}</>,
  useBusinessData: () => mockUseBusinessData(),
}));

vi.mock('@/components/dashboard/app-sidebar', () => ({
  AppSidebar: () => <div data-testid="mock-sidebar" />,
}));

vi.mock('@/components/dashboard/global-header', () => ({
  DashboardGlobalHeader: () => <div data-testid="mock-header" />,
}));

vi.mock('@/components/dashboard/dashboard-loading-gate', () => ({
  DashboardLoadingGate: ({ children }: { children: React.ReactNode }) => <>{children}</>,
}));

vi.mock('@/components/dashboard/dashboard-theme-provider', () => ({
  DashboardThemeProvider: ({ children }: { children: React.ReactNode }) => <>{children}</>,
}));

vi.mock('@/components/ui/sidebar', () => ({
  SidebarProvider: ({ children }: { children: React.ReactNode }) => <>{children}</>,
  SidebarInset: ({ children }: { children: React.ReactNode }) => <>{children}</>,
}));

vi.mock('@/components/ui/toaster', () => ({
  Toaster: () => null,
}));

describe('router /dashboard/:businessId/assistant resolution', () => {
  it('resolves /dashboard/:businessId/assistant through router.tsx and renders AssistantShell when ai_assistant is allocated', async () => {
    document.cookie = 'token=test-token; path=/';
    mockUseBusinessData.mockReturnValue({
      loading: false,
      business: { id: 'biz-router-1', allocatedModules: ['sales', 'ai_assistant'] },
    });

    const memoryRouter = createMemoryRouter(router.routes, {
      initialEntries: ['/dashboard/biz-router-1/assistant'],
    });

    render(<RouterProvider router={memoryRouter} />);

    expect(
      await screen.findByRole('heading', { name: /QueERP AI Assistant/i }, { timeout: 5000 }),
    ).toBeInTheDocument();
    expect(screen.getByText(/Business biz-router-1/i)).toBeInTheDocument();
    expect(await screen.findByText(/API Ready \(gemini: gemini-2\.5-flash\)/i)).toBeInTheDocument();
  });

  it('resolves /dashboard/:businessId/assistant and blocks access when ai_assistant is absent', async () => {
    document.cookie = 'token=test-token; path=/';
    mockUseBusinessData.mockReturnValue({
      loading: false,
      business: { id: 'biz-router-2', allocatedModules: ['sales'] },
    });

    const memoryRouter = createMemoryRouter(router.routes, {
      initialEntries: ['/dashboard/biz-router-2/assistant'],
    });

    render(<RouterProvider router={memoryRouter} />);

    expect(
      await screen.findByRole('heading', { name: /AI Assistant is not enabled/i }),
    ).toBeInTheDocument();
  });
});
