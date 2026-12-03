import { render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { AssistantShell } from './AssistantShell';

describe('AssistantShell', () => {
  it('renders the base shell and loads assistant API health via MSW', async () => {
    render(<AssistantShell businessId="biz-test-1" />);

    expect(screen.getByRole('heading', { name: /QueERP AI Assistant/i })).toBeInTheDocument();
    expect(screen.getByText(/Business biz-test-1/i)).toBeInTheDocument();
    expect(await screen.findByText(/API Ready \(gemini: gemini-2\.5-flash\)/i)).toBeInTheDocument();
  });
});
