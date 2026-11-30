import { act, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { HttpResponse, http } from 'msw';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { ASSISTANT_LAST_BUSINESS_STORAGE_KEY } from '@/lib/assistant/assistantApi';
import { consumeChatSseStream, StreamDroppedError } from '@/lib/assistant/chatClient';
import type { ChatStreamEvent } from '@/lib/assistant/chatTypes';
import { assistantBusinessesFixture, assistantMeFixture } from '@/mocks/fixtures/auth';
import { formatSseEvent, resetMockChatStore } from '@/mocks/fixtures/chat';
import { server } from '@/mocks/server';
import { AssistantShell } from './AssistantShell';
import { SafeMarkdown } from './SafeMarkdown';

describe('SafeMarkdown sanitiser & renderer', () => {
  it('renders XSS payloads, javascript: links, and images safely without script/img elements', () => {
    const payload = [
      '# Summary',
      '',
      'Hello **bold** and *italic* and `inline_code`.',
      '',
      '<script>alert(1)</script>',
      '',
      '<img src="x" onerror="alert(1)" />',
      '',
      '![alt](https://example.com/pic.png)',
      '',
      '[bad js](javascript:alert(1)) and [bad data](data:text/html,hi)',
      '',
      '[safe link](https://example.com/orders) and [email](mailto:ops@example.com)',
      '',
      '- item one',
      '- item two',
      '',
      '1. first',
      '2. second',
      '',
      '| Col A | Col B |',
      '| --- | --- |',
      '| val 1 | val 2 |',
      '',
      '```ts',
      'const x = 1;',
      '```',
    ].join('\n');

    const { container } = render(<SafeMarkdown content={payload} />);

    expect(container.querySelector('script')).toBeNull();
    expect(container.querySelector('img')).toBeNull();
    expect(screen.getByText(/<script>alert\(1\)<\/script>/i)).toBeInTheDocument();
    expect(screen.getByText(/<img src="x" onerror="alert\(1\)" \/>/i)).toBeInTheDocument();

    const links = Array.from(container.querySelectorAll('a'));
    expect(links).toHaveLength(2);
    expect(links[0]).toHaveAttribute('href', 'https://example.com/orders');
    expect(links[0]).toHaveAttribute('rel', 'noopener noreferrer');
    expect(links[1]).toHaveAttribute('href', 'mailto:ops@example.com');
    expect(screen.queryByRole('link', { name: /bad js/i })).toBeNull();
    expect(screen.queryByRole('link', { name: /bad data/i })).toBeNull();
    expect(container.querySelector('table')).not.toBeNull();
    expect(container.querySelector('pre code')).not.toBeNull();
  });
});

describe('SSE stream parser', () => {
  it('handles arbitrarily split chunks, unknown events, malformed JSON, and throws StreamDroppedError if closed before done', async () => {
    const encoder = new TextEncoder();
    const raw =
      'event: unknown_evt\ndata: {"ignored":true}\n\n' +
      'event: token\ndata: {malformed-json}\n\n' +
      'event: meta\ndata: {"conversationId":"c1","messageId":"m1"}\n\n' +
      'event: token\ndata: {"text":"Hello "}\n\n' +
      'event: token\ndata: {"text":"world"}\n\n' +
      'event: done\ndata: {"messageId":"m1"}\n\n';

    // Split mid-line every 7 bytes
    const parts: Uint8Array[] = [];
    for (let i = 0; i < raw.length; i += 7) {
      parts.push(encoder.encode(raw.slice(i, i + 7)));
    }

    const stream = new ReadableStream<Uint8Array>({
      start(controller) {
        for (const p of parts) controller.enqueue(p);
        controller.close();
      },
    });

    const events: ChatStreamEvent[] = [];
    await consumeChatSseStream(stream, (e) => events.push(e));
    expect(events.map((e) => e.type)).toEqual(['meta', 'token', 'token', 'done']);

    const droppedStream = new ReadableStream<Uint8Array>({
      start(controller) {
        controller.enqueue(encoder.encode('event: token\ndata: {"text":"partial"}\n\n'));
        controller.close();
      },
    });

    await expect(consumeChatSseStream(droppedStream, () => {})).rejects.toBeInstanceOf(
      StreamDroppedError,
    );
  });
});

describe('AssistantShell Chat UI, Streaming, Sidebar & Error Handling', () => {
  beforeEach(() => {
    resetMockChatStore();
    window.localStorage.clear();
    window.sessionStorage.clear();
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  it('streams tokens progressively, handles Enter vs Shift+Enter, blocks empty/over-limit messages, disables composer while streaming, and writes zero chat data to storage', async () => {
    const encoder = new TextEncoder();
    let releaseSecondToken!: () => void;
    const secondTokenGate = new Promise<void>((resolve) => {
      releaseSecondToken = resolve;
    });
    let streamCalls = 0;

    server.use(
      http.post('*/api/assistant/chat/stream', () => {
        streamCalls += 1;
        const stream = new ReadableStream<Uint8Array>({
          async start(controller) {
            controller.enqueue(
              encoder.encode(
                formatSseEvent('meta', { conversationId: 'conv-live', messageId: 'm-1' }),
              ),
            );
            controller.enqueue(
              encoder.encode(
                formatSseEvent('tool_start', {
                  toolName: 'list_purchase_orders',
                  label: 'Looking up purchase orders...',
                }),
              ),
            );
            controller.enqueue(encoder.encode(formatSseEvent('token', { text: 'First chunk ' })));
            await secondTokenGate;
            controller.enqueue(
              encoder.encode(
                formatSseEvent('tool_result', {
                  toolName: 'list_purchase_orders',
                  ok: true,
                  display: 'Found 2 orders',
                }),
              ),
            );
            controller.enqueue(encoder.encode(formatSseEvent('token', { text: 'second chunk.' })));
            controller.enqueue(encoder.encode(formatSseEvent('done', { messageId: 'm-1' })));
            controller.close();
          },
        });
        return new HttpResponse(stream, {
          status: 200,
          headers: { 'Content-Type': 'text/event-stream' },
        });
      }),
    );

    render(<AssistantShell />);
    const composer = await screen.findByLabelText(/Message QueERP AI Assistant/i);
    const sendBtn = screen.getByRole('button', { name: /Send message/i });

    // Empty / whitespace-only blocked
    fireEvent.change(composer, { target: { value: '   ' } });
    expect(sendBtn).toBeDisabled();

    // Over 4000 chars blocked
    fireEvent.change(composer, { target: { value: 'a'.repeat(4001) } });
    expect(screen.getByText(/4001 \/ 4000 \(limit exceeded\)/i)).toBeInTheDocument();
    expect(sendBtn).toBeDisabled();

    // Shift+Enter does not prevent default newline insertion and does not send; Enter sends
    fireEvent.change(composer, { target: { value: 'Line 1' } });
    const shiftNotPrevented = fireEvent.keyDown(composer, { key: 'Enter', shiftKey: true });
    expect(shiftNotPrevented).toBe(true);
    expect(streamCalls).toBe(0);
    expect(screen.queryByTestId('assistant-message-scroll')).toBeNull();

    fireEvent.keyDown(composer, { key: 'Enter', shiftKey: false });
    await waitFor(() => expect(streamCalls).toBe(1));

    // While streaming: progressive first token, tool chip, and disabled composer
    expect(await screen.findByText(/First chunk/i)).toBeInTheDocument();
    expect(screen.getByText(/Looking up purchase orders\.\.\./i)).toBeInTheDocument();
    expect(composer).toBeDisabled();
    expect(screen.getByRole('button', { name: /Stop/i })).toBeInTheDocument();

    await act(async () => {
      releaseSecondToken();
    });

    expect(await screen.findByText(/First chunk second chunk\./i)).toBeInTheDocument();
    expect(screen.getByText(/Found 2 orders/i)).toBeInTheDocument();
    expect(composer).not.toBeDisabled();

    // Browser storage must contain no chat content (only last business id)
    expect(window.localStorage.getItem(ASSISTANT_LAST_BUSINESS_STORAGE_KEY)).toBe('biz-test-1');
    expect(JSON.stringify(window.localStorage)).not.toContain('First chunk');
    expect(JSON.stringify(window.localStorage)).not.toContain('Line 1');
    expect(window.sessionStorage.length).toBe(0);
  });

  it('aborts stream on Stop, retains partial text, and marks reply Stopped', async () => {
    const encoder = new TextEncoder();
    server.use(
      http.post('*/api/assistant/chat/stream', ({ request }) => {
        const stream = new ReadableStream<Uint8Array>({
          start(controller) {
            controller.enqueue(
              encoder.encode(
                formatSseEvent('meta', { conversationId: 'conv-stop', messageId: 'm-stop' }),
              ),
            );
            controller.enqueue(encoder.encode(formatSseEvent('token', { text: 'Partial text ' })));
            request.signal.addEventListener('abort', () => {
              try {
                controller.close();
              } catch {
                // ignore
              }
            });
          },
        });
        return new HttpResponse(stream, {
          status: 200,
          headers: { 'Content-Type': 'text/event-stream' },
        });
      }),
    );

    render(<AssistantShell />);
    const composer = await screen.findByLabelText(/Message QueERP AI Assistant/i);
    fireEvent.change(composer, { target: { value: 'slow query' } });
    fireEvent.keyDown(composer, { key: 'Enter' });

    expect(await screen.findByText(/Partial text/i)).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: /Stop/i }));

    expect(await screen.findByText(/^Stopped$/i)).toBeInTheDocument();
    expect(screen.getByText(/Partial text/i)).toBeInTheDocument();
  });

  it('handles dropped stream by reloading conversation once without auto-resending, and Retry reuses the same clientMessageId', async () => {
    const encoder = new TextEncoder();
    const seenClientIds: string[] = [];
    let getConvCalls = 0;
    let shouldPersistOnGet = false;

    server.use(
      http.post('*/api/assistant/chat/stream', async ({ request }) => {
        const body = (await request.json()) as { clientMessageId: string };
        seenClientIds.push(body.clientMessageId);

        if (seenClientIds.length === 1) {
          const dropped = new ReadableStream<Uint8Array>({
            start(controller) {
              controller.enqueue(
                encoder.encode(
                  formatSseEvent('meta', { conversationId: 'conv-drop-1', messageId: 'm-drop' }),
                ),
              );
              controller.enqueue(encoder.encode(formatSseEvent('token', { text: 'Halfway' })));
              controller.close();
            },
          });
          return new HttpResponse(dropped, {
            status: 200,
            headers: { 'Content-Type': 'text/event-stream' },
          });
        }

        const okStream = new ReadableStream<Uint8Array>({
          start(controller) {
            controller.enqueue(
              encoder.encode(
                formatSseEvent('meta', { conversationId: 'conv-drop-1', messageId: 'm-ok' }),
              ),
            );
            controller.enqueue(
              encoder.encode(formatSseEvent('token', { text: 'Recovered reply' })),
            );
            controller.enqueue(encoder.encode(formatSseEvent('done', { messageId: 'm-ok' })));
            controller.close();
          },
        });
        return new HttpResponse(okStream, {
          status: 200,
          headers: { 'Content-Type': 'text/event-stream' },
        });
      }),
      http.get('*/api/assistant/conversations/conv-drop-1', () => {
        getConvCalls += 1;
        return HttpResponse.json({
          success: true,
          conversation: {
            id: 'conv-drop-1',
            title: 'Drop check',
            updatedAt: new Date().toISOString(),
            messages: shouldPersistOnGet
              ? [
                  {
                    id: 'u-1',
                    clientMessageId: seenClientIds[0],
                    role: 'user',
                    content: 'drop test',
                    createdAt: new Date().toISOString(),
                  },
                  {
                    id: 'a-1',
                    role: 'assistant',
                    content: 'Already saved on server',
                    createdAt: new Date().toISOString(),
                  },
                ]
              : [],
          },
        });
      }),
    );

    render(<AssistantShell />);
    const composer = await screen.findByLabelText(/Message QueERP AI Assistant/i);
    fireEvent.change(composer, { target: { value: 'drop test' } });
    fireEvent.keyDown(composer, { key: 'Enter' });

    expect(
      await screen.findByText(/Connection lost before the reply finished\./i),
    ).toBeInTheDocument();
    expect(seenClientIds).toHaveLength(1);
    expect(getConvCalls).toBe(1);

    // Retry must reuse the exact same clientMessageId
    fireEvent.click(screen.getByRole('button', { name: /Retry/i }));
    expect(await screen.findByText(/Recovered reply/i)).toBeInTheDocument();
    expect(seenClientIds).toHaveLength(2);
    expect(seenClientIds[1]).toBe(seenClientIds[0]);

    // Also test case where GET /conversations/:id already contains the saved reply
    shouldPersistOnGet = true;
    seenClientIds.length = 0;
    getConvCalls = 0;
    server.use(
      http.post('*/api/assistant/chat/stream', async ({ request }) => {
        const body = (await request.json()) as { clientMessageId: string };
        seenClientIds.push(body.clientMessageId);
        const dropped = new ReadableStream<Uint8Array>({
          start(controller) {
            controller.enqueue(
              encoder.encode(
                formatSseEvent('meta', { conversationId: 'conv-drop-1', messageId: 'm-drop-2' }),
              ),
            );
            controller.close();
          },
        });
        return new HttpResponse(dropped, {
          status: 200,
          headers: { 'Content-Type': 'text/event-stream' },
        });
      }),
    );

    fireEvent.change(composer, { target: { value: 'drop saved' } });
    fireEvent.keyDown(composer, { key: 'Enter' });

    expect(await screen.findByText(/Already saved on server/i)).toBeInTheDocument();
    expect(seenClientIds).toHaveLength(1);
    expect(getConvCalls).toBe(1);
  });

  it('displays appropriate UI for RATE_LIMITED, LLM_UNAVAILABLE, MESSAGE_TOO_LONG, NO_ACCESS, ASSISTANT_NOT_ENABLED, and UNAUTHENTICATED', async () => {
    render(<AssistantShell />);
    const composer = await screen.findByLabelText(/Message QueERP AI Assistant/i);

    // 1. RATE_LIMITED
    server.use(
      http.post('*/api/assistant/chat/stream', () =>
        HttpResponse.json(
          { success: false, code: 'RATE_LIMITED', message: 'Slow down', retryAfter: 25 },
          { status: 429 },
        ),
      ),
    );
    fireEvent.change(composer, { target: { value: 'ratelimit' } });
    fireEvent.keyDown(composer, { key: 'Enter' });
    expect(await screen.findByText(/Please wait 25 seconds/i)).toBeInTheDocument();

    // 2. LLM_UNAVAILABLE (stream error event)
    server.use(
      http.post('*/api/assistant/chat/stream', () => {
        const encoder = new TextEncoder();
        const s = new ReadableStream<Uint8Array>({
          start(c) {
            c.enqueue(
              encoder.encode(
                formatSseEvent('error', {
                  code: 'LLM_UNAVAILABLE',
                  message: 'Provider offline',
                }),
              ),
            );
            c.close();
          },
        });
        return new HttpResponse(s, {
          status: 200,
          headers: { 'Content-Type': 'text/event-stream' },
        });
      }),
    );
    fireEvent.change(composer, { target: { value: 'error' } });
    fireEvent.keyDown(composer, { key: 'Enter' });
    expect(await screen.findByText(/temporarily unavailable/i)).toBeInTheDocument();

    // 3. MESSAGE_TOO_LONG from server
    server.use(
      http.post('*/api/assistant/chat/stream', () =>
        HttpResponse.json(
          { success: false, code: 'MESSAGE_TOO_LONG', message: 'Too long' },
          { status: 400 },
        ),
      ),
    );
    fireEvent.change(composer, { target: { value: 'valid len locally' } });
    fireEvent.keyDown(composer, { key: 'Enter' });
    expect(await screen.findByText(/4000-character limit/i)).toBeInTheDocument();

    // 4. NO_ACCESS
    server.use(
      http.post('*/api/assistant/chat/stream', () =>
        HttpResponse.json(
          { success: false, code: 'NO_ACCESS', message: 'Access disabled' },
          { status: 403 },
        ),
      ),
    );
    fireEvent.change(composer, { target: { value: 'hello' } });
    fireEvent.keyDown(composer, { key: 'Enter' });
    expect(await screen.findByText(/not available for this user or business/i)).toBeInTheDocument();

    // 5. UNAUTHENTICATED -> clears chat and returns to login card with session-expired notice
    server.use(
      http.post('*/api/assistant/chat/stream', () =>
        HttpResponse.json(
          { success: false, code: 'UNAUTHENTICATED', message: 'Expired' },
          { status: 401 },
        ),
      ),
    );
    // Re-enable composer by starting fresh via New chat
    fireEvent.click(screen.getByRole('button', { name: /New chat/i }));
    const composer2 = await screen.findByLabelText(/Message QueERP AI Assistant/i);
    fireEvent.change(composer2, { target: { value: 'hello again' } });
    fireEvent.keyDown(composer2, { key: 'Enter' });
    expect(
      await screen.findByText(/Your session expired\. Please sign in again\./i),
    ).toBeInTheDocument();
    expect(screen.getByRole('heading', { name: /Sign in to AI Assistant/i })).toBeInTheDocument();
  });

  it('handles ASSISTANT_NOT_ENABLED error from chat stream by showing disabled screen', async () => {
    render(<AssistantShell />);
    const composer = await screen.findByLabelText(/Message QueERP AI Assistant/i);

    server.use(
      http.post('*/api/assistant/chat/stream', () =>
        HttpResponse.json(
          {
            success: false,
            code: 'ASSISTANT_NOT_ENABLED',
            message: 'AI Assistant is not enabled',
          },
          { status: 403 },
        ),
      ),
    );
    fireEvent.change(composer, { target: { value: 'test' } });
    fireEvent.keyDown(composer, { key: 'Enter' });

    expect(
      await screen.findByText(/AI Assistant is not enabled for this business/i),
    ).toBeInTheDocument();
  });

  it('supports conversation select, inline rename, delete with confirm dialog, new chat, and clears chat state on logout and business switch', async () => {
    const biz3 = {
      id: 'biz-test-3',
      name: 'Third Enabled Co',
      isActive: true,
      allocatedModules: ['sales', 'ai_assistant'],
      isOwner: true,
      roleName: 'Owner',
    };

    server.use(
      http.get('*/api/assistant/businesses', () =>
        HttpResponse.json({
          success: true,
          activeBusinessId: 'biz-test-1',
          businesses: [...assistantBusinessesFixture, biz3],
        }),
      ),
      http.post('*/api/assistant/session/business', async ({ request }) => {
        const body = (await request.json()) as { businessId: string };
        return HttpResponse.json({
          success: true,
          ...assistantMeFixture,
          assistantEnabledForBusiness: body.businessId !== 'biz-test-2',
          business: {
            ...assistantMeFixture.business,
            id: body.businessId,
            name: body.businessId === 'biz-test-3' ? 'Third Enabled Co' : 'Secondary Services Ltd',
          },
        });
      }),
    );

    render(<AssistantShell />);
    const sidebar = await screen.findByRole('complementary', { name: /^Conversations$/i });

    // Wait for initial conversations
    expect(await within(sidebar).findByText('Recent purchase orders')).toBeInTheDocument();
    expect(within(sidebar).getByText('Low inventory items')).toBeInTheDocument();

    // Select conversation and verify messages load
    fireEvent.click(within(sidebar).getByText('Recent purchase orders'));
    expect(await screen.findByText(/Show recent purchase orders/i)).toBeInTheDocument();
    expect(screen.getByText(/PO-104/i)).toBeInTheDocument();

    // Rename inline
    fireEvent.click(
      within(sidebar).getByRole('button', { name: /Rename Recent purchase orders/i }),
    );
    const renameInput = within(sidebar).getByLabelText(/Rename conversation title/i);
    fireEvent.change(renameInput, { target: { value: 'Renamed PO Thread' } });
    fireEvent.click(within(sidebar).getByRole('button', { name: /Save title/i }));
    expect(await within(sidebar).findByText('Renamed PO Thread')).toBeInTheDocument();

    // Delete with confirm dialog
    fireEvent.click(within(sidebar).getByRole('button', { name: /Delete Low inventory items/i }));
    const dialog = await screen.findByRole('alertdialog');
    expect(within(dialog).getByText(/Delete conversation\?/i)).toBeInTheDocument();
    fireEvent.click(within(dialog).getByRole('button', { name: /^Delete$/i }));
    await waitFor(() => {
      expect(within(sidebar).queryByText('Low inventory items')).toBeNull();
    });

    // Business switch clears active conversation messages (no leak across businesses)
    server.use(
      http.get('*/api/assistant/conversations', () =>
        HttpResponse.json({ success: true, conversations: [] }),
      ),
    );
    fireEvent.change(screen.getByLabelText(/Active Business/i), {
      target: { value: 'biz-test-3' },
    });
    expect(
      await screen.findByText(/Assistant Session Ready — Third Enabled Co/i),
    ).toBeInTheDocument();
    await waitFor(() => {
      expect(screen.queryByText(/Show recent purchase orders/i)).toBeNull();
      expect(within(sidebar).queryByText('Renamed PO Thread')).toBeNull();
    });

    // Send a message in biz-test-3 then logout -> clears chat state
    const composer = screen.getByLabelText(/Message QueERP AI Assistant/i);
    fireEvent.change(composer, { target: { value: 'Biz 3 secret prompt' } });
    fireEvent.keyDown(composer, { key: 'Enter' });
    expect(await screen.findByText(/Biz 3 secret prompt/i)).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: /Sign out/i }));
    await screen.findByRole('heading', { name: /Sign in to AI Assistant/i });
    expect(screen.queryByText(/Biz 3 secret prompt/i)).toBeNull();
  });
});
