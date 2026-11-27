import { render, screen } from '@testing-library/react';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { describe, expect, it, vi } from 'vitest';
import AssistantPage from './page';

const mockUseBusinessData = vi.fn();

vi.mock('@/components/dashboard/business-data-provider', () => ({
  useBusinessData: () => mockUseBusinessData(),
}));

function renderPage(businessId = 'biz-1') {
  return render(
    <MemoryRouter initialEntries={[`/dashboard/${businessId}/assistant`]}>
      <Routes>
        <Route path="/dashboard/:businessId/assistant" element={<AssistantPage />} />
      </Routes>
    </MemoryRouter>,
  );
}

describe('AssistantPage opt-in gating', () => {
  it('blocks businesses with empty allocatedModules (strictly opt-in)', () => {
    mockUseBusinessData.mockReturnValue({
      loading: false,
      business: { id: 'biz-1', allocatedModules: [] },
    });

    renderPage();
    expect(
      screen.getByRole('heading', { name: /AI Assistant is not enabled/i }),
    ).toBeInTheDocument();
    expect(screen.queryByText(/Assistant Shell Initialized/i)).not.toBeInTheDocument();
  });

  it('blocks businesses without ai_assistant in allocatedModules', () => {
    mockUseBusinessData.mockReturnValue({
      loading: false,
      business: { id: 'biz-1', allocatedModules: ['sales', 'procurement'] },
    });

    renderPage();
    expect(
      screen.getByRole('heading', { name: /AI Assistant is not enabled/i }),
    ).toBeInTheDocument();
    expect(screen.queryByText(/Assistant Shell Initialized/i)).not.toBeInTheDocument();
  });

  it('renders AssistantShell when ai_assistant is in allocatedModules', async () => {
    mockUseBusinessData.mockReturnValue({
      loading: false,
      business: { id: 'biz-1', allocatedModules: ['sales', 'ai_assistant'] },
    });

    renderPage();
    expect(screen.getByRole('heading', { name: /QueERP AI Assistant/i })).toBeInTheDocument();
    expect(await screen.findByText(/API Ready \(gemini: gemini-2\.5-flash\)/i)).toBeInTheDocument();
  });
});
