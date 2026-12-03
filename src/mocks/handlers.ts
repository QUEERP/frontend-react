import { http, HttpResponse } from 'msw';
import { assistantBusinessesFixture, assistantMeFixture } from './fixtures/auth';
import {
  buildSseReadableStream,
  deleteMockConversation,
  formatSseEvent,
  getMockConversationById,
  getMockConversationSummaries,
  renameMockConversation,
  upsertMockTurn,
} from './fixtures/chat';
import { assistantHealthFixture } from './fixtures/health';

function csrfRejected() {
  return HttpResponse.json(
    { success: false, code: 'CSRF_REJECTED', message: 'Missing header' },
    { status: 403 },
  );
}

export const assistantHandlers = [
  http.get('*/api/assistant/health', () => {
    return HttpResponse.json(assistantHealthFixture);
  }),

  http.get('*/api/assistant/auth/me', () => {
    return HttpResponse.json(assistantMeFixture);
  }),

  http.get('*/api/assistant/businesses', () => {
    return HttpResponse.json({
      success: true,
      activeBusinessId: assistantMeFixture.business.id,
      businesses: assistantBusinessesFixture,
    });
  }),

  http.post('*/api/assistant/auth/login', async ({ request }) => {
    if (request.headers.get('x-assistant-request') !== '1') {
      return csrfRejected();
    }
    const body = (await request.json().catch(() => ({}))) as { preferredBusinessId?: string };
    const chosen =
      assistantBusinessesFixture.find((b) => b.id === body.preferredBusinessId) ??
      assistantBusinessesFixture[0]!;

    return HttpResponse.json({
      success: true,
      ...assistantMeFixture,
      assistantEnabledForBusiness: chosen.allocatedModules.includes('ai_assistant'),
      business: {
        ...assistantMeFixture.business,
        id: chosen.id,
        name: chosen.name,
      },
      allowedModules: chosen.allocatedModules,
      businesses: assistantBusinessesFixture,
    });
  }),

  http.post('*/api/assistant/session/business', async ({ request }) => {
    if (request.headers.get('x-assistant-request') !== '1') {
      return csrfRejected();
    }
    const body = (await request.json().catch(() => ({}))) as { businessId?: string };
    const chosen =
      assistantBusinessesFixture.find((b) => b.id === body.businessId) ??
      assistantBusinessesFixture[0]!;

    return HttpResponse.json({
      success: true,
      ...assistantMeFixture,
      assistantEnabledForBusiness: chosen.allocatedModules.includes('ai_assistant'),
      business: {
        ...assistantMeFixture.business,
        id: chosen.id,
        name: chosen.name,
      },
      allowedModules: chosen.allocatedModules,
    });
  }),

  http.post('*/api/assistant/auth/logout', ({ request }) => {
    if (request.headers.get('x-assistant-request') !== '1') {
      return csrfRejected();
    }
    return HttpResponse.json({ success: true });
  }),

  http.get('*/api/assistant/conversations', () => {
    return HttpResponse.json({
      success: true,
      conversations: getMockConversationSummaries(),
    });
  }),

  http.get('*/api/assistant/conversations/:id', ({ params }) => {
    const conv = getMockConversationById(String(params.id));
    if (!conv) {
      return HttpResponse.json(
        { success: false, code: 'NOT_FOUND', message: 'Conversation not found' },
        { status: 404 },
      );
    }
    return HttpResponse.json({
      success: true,
      conversation: conv,
    });
  }),

  http.patch('*/api/assistant/conversations/:id', async ({ params, request }) => {
    if (request.headers.get('x-assistant-request') !== '1') {
      return csrfRejected();
    }
    const body = (await request.json().catch(() => ({}))) as { title?: string };
    const updated = renameMockConversation(String(params.id), (body.title ?? '').trim());
    if (!updated) {
      return HttpResponse.json(
        { success: false, code: 'NOT_FOUND', message: 'Conversation not found' },
        { status: 404 },
      );
    }
    return HttpResponse.json({
      success: true,
      conversation: updated,
    });
  }),

  http.delete('*/api/assistant/conversations/:id', ({ params, request }) => {
    if (request.headers.get('x-assistant-request') !== '1') {
      return csrfRejected();
    }
    const deleted = deleteMockConversation(String(params.id));
    if (!deleted) {
      return HttpResponse.json(
        { success: false, code: 'NOT_FOUND', message: 'Conversation not found' },
        { status: 404 },
      );
    }
    return HttpResponse.json({ success: true });
  }),

  http.post('*/api/assistant/chat/stream', async ({ request }) => {
    if (request.headers.get('x-assistant-request') !== '1') {
      return csrfRejected();
    }

    const body = (await request.json().catch(() => ({}))) as {
      conversationId?: string;
      clientMessageId?: string;
      message?: string;
    };
    const message = typeof body.message === 'string' ? body.message : '';
    const clientMessageId = body.clientMessageId || 'mock-client-id';

    if (!message.trim() || message.length > 4000) {
      return HttpResponse.json(
        {
          success: false,
          code: 'MESSAGE_TOO_LONG',
          message: 'Message must be between 1 and 4000 characters.',
        },
        { status: 400 },
      );
    }

    const lower = message.toLowerCase();

    if (lower.includes('ratelimit')) {
      return HttpResponse.json(
        {
          success: false,
          code: 'RATE_LIMITED',
          message: 'Too many requests',
          retryAfter: 15,
        },
        { status: 429 },
      );
    }

    if (lower.includes('error')) {
      const convId = body.conversationId || `conv-err-${Date.now()}`;
      const stream = buildSseReadableStream([
        { text: formatSseEvent('meta', { conversationId: convId, messageId: 'msg-err-1' }) },
        {
          text: formatSseEvent('error', {
            code: 'LLM_UNAVAILABLE',
            message: 'The AI service is temporarily unavailable.',
          }),
        },
      ]);
      return new HttpResponse(stream, {
        status: 200,
        headers: { 'Content-Type': 'text/event-stream; charset=utf-8' },
      });
    }

    if (lower.includes('drop')) {
      const convId = body.conversationId || `conv-drop-${Date.now()}`;
      const stream = buildSseReadableStream([
        { text: formatSseEvent('meta', { conversationId: convId, messageId: 'msg-drop-1' }) },
        { text: formatSseEvent('token', { text: 'Partial reply before ' }) },
        // Stream ends without done or error
      ]);
      return new HttpResponse(stream, {
        status: 200,
        headers: { 'Content-Type': 'text/event-stream; charset=utf-8' },
      });
    }

    if (lower.includes('slow')) {
      const convId = body.conversationId || `conv-slow-${Date.now()}`;
      const slowChunks: Array<{ text: string; delayMs?: number }> = [
        { text: formatSseEvent('meta', { conversationId: convId, messageId: 'msg-slow-1' }) },
        {
          text: formatSseEvent('tool_start', {
            toolName: 'list_purchase_orders',
            label: 'Looking up purchase orders...',
          }),
        },
        { text: formatSseEvent('token', { text: 'Checking ' }), delayMs: 40 },
        { text: formatSseEvent('token', { text: 'your ' }), delayMs: 40 },
        { text: formatSseEvent('token', { text: 'orders ' }), delayMs: 40 },
        { text: formatSseEvent('token', { text: 'slowly...' }), delayMs: 40 },
        {
          text: formatSseEvent('tool_result', {
            toolName: 'list_purchase_orders',
            ok: true,
            display: 'Found 2 orders',
          }),
          delayMs: 40,
        },
        { text: formatSseEvent('done', { messageId: 'msg-slow-1' }), delayMs: 40 },
      ];
      return new HttpResponse(buildSseReadableStream(slowChunks, request.signal), {
        status: 200,
        headers: { 'Content-Type': 'text/event-stream; charset=utf-8' },
      });
    }

    const replyText =
      'Here are your **read-only** QueERP highlights:\n\n- **PO-104**: Approved\n- **PO-103**: Received';
    const { conversationId, assistantMessageId } = upsertMockTurn({
      conversationId: body.conversationId,
      clientMessageId,
      userText: message,
      assistantText: replyText,
    });

    const stream = buildSseReadableStream([
      {
        text: formatSseEvent('meta', { conversationId, messageId: assistantMessageId }),
      },
      {
        text: formatSseEvent('tool_start', {
          toolName: 'list_purchase_orders',
          label: 'Looking up purchase orders...',
        }),
      },
      {
        text: formatSseEvent('tool_result', {
          toolName: 'list_purchase_orders',
          ok: true,
          display: 'Found 2 orders',
        }),
      },
      { text: formatSseEvent('token', { text: 'Here are your **read-only** ' }) },
      { text: formatSseEvent('token', { text: 'QueERP highlights:\n\n' }) },
      { text: formatSseEvent('token', { text: '- **PO-104**: Approved\n- **PO-103**: Received' }) },
      {
        text: formatSseEvent('done', {
          messageId: assistantMessageId,
          usage: { inputTokens: 120, outputTokens: 32 },
        }),
      },
    ]);

    return new HttpResponse(stream, {
      status: 200,
      headers: { 'Content-Type': 'text/event-stream; charset=utf-8' },
    });
  }),
];
