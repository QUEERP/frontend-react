import type { ConversationDetail, ConversationSummary } from '@/lib/assistant/chatTypes';

export const initialConversationsFixture: ConversationDetail[] = [
  {
    id: 'conv-1',
    title: 'Recent purchase orders',
    updatedAt: new Date(Date.now() - 12 * 60_000).toISOString(),
    messages: [
      {
        id: 'm-1',
        clientMessageId: '11111111-1111-4111-8111-111111111111',
        role: 'user',
        content: 'Show recent purchase orders',
        createdAt: new Date(Date.now() - 13 * 60_000).toISOString(),
      },
      {
        id: 'm-2',
        role: 'assistant',
        content:
          'Here are the latest purchase orders:\n\n| PO # | Vendor | Status |\n| --- | --- | --- |\n| PO-104 | Apex Supplies | Approved |\n| PO-103 | Metro Traders | Received |',
        createdAt: new Date(Date.now() - 12 * 60_000).toISOString(),
        toolCalls: [
          {
            id: 'tc-1',
            toolName: 'list_purchase_orders',
            label: 'Looking up purchase orders...',
            status: 'done',
            display: 'Found 2 orders',
          },
        ],
      },
    ],
  },
  {
    id: 'conv-2',
    title: 'Low inventory items',
    updatedAt: new Date(Date.now() - 3 * 3600_000).toISOString(),
    messages: [
      {
        id: 'm-3',
        clientMessageId: '22222222-2222-4222-8222-222222222222',
        role: 'user',
        content: 'Which items are low in stock?',
        createdAt: new Date(Date.now() - 3 * 3600_000).toISOString(),
      },
      {
        id: 'm-4',
        role: 'assistant',
        content: 'All tracked SKUs currently have sufficient stock across both warehouses.',
        createdAt: new Date(Date.now() - 3 * 3600_000).toISOString(),
        toolCalls: [
          {
            id: 'tc-2',
            toolName: 'get_stock_levels',
            label: 'Checking inventory stock levels...',
            status: 'done',
            display: 'Checked 2 warehouses',
          },
        ],
      },
    ],
  },
];

let store: ConversationDetail[] = structuredClone(initialConversationsFixture);

export function resetMockChatStore(): void {
  store = structuredClone(initialConversationsFixture);
}

export function getMockConversationSummaries(): ConversationSummary[] {
  return [...store]
    .sort((a, b) => Date.parse(b.updatedAt) - Date.parse(a.updatedAt))
    .map(({ id, title, updatedAt }) => ({ id, title, updatedAt }));
}

export function getMockConversationById(id: string): ConversationDetail | null {
  return store.find((c) => c.id === id) ?? null;
}

export function renameMockConversation(id: string, title: string): ConversationSummary | null {
  const conv = store.find((c) => c.id === id);
  if (!conv) return null;
  conv.title = title;
  conv.updatedAt = new Date().toISOString();
  return { id: conv.id, title: conv.title, updatedAt: conv.updatedAt };
}

export function deleteMockConversation(id: string): boolean {
  const before = store.length;
  store = store.filter((c) => c.id !== id);
  return store.length < before;
}

export function upsertMockTurn(params: {
  conversationId?: string;
  clientMessageId: string;
  userText: string;
  assistantText: string;
}): { conversationId: string; assistantMessageId: string } {
  const nowIso = new Date().toISOString();
  let conv = params.conversationId ? store.find((c) => c.id === params.conversationId) : undefined;
  if (!conv) {
    const newId = params.conversationId || `conv-${Date.now()}`;
    conv = {
      id: newId,
      title: params.userText.trim().slice(0, 48) || 'New chat',
      updatedAt: nowIso,
      messages: [],
    };
    store.unshift(conv);
  }

  const existingUser = conv.messages.find(
    (m) => m.role === 'user' && m.clientMessageId === params.clientMessageId,
  );
  if (existingUser) {
    const existingAsst = conv.messages.find(
      (m, idx) => idx > conv!.messages.indexOf(existingUser) && m.role === 'assistant',
    );
    return {
      conversationId: conv.id,
      assistantMessageId: existingAsst?.id ?? `msg-${Date.now()}`,
    };
  }

  const assistantMessageId = `msg-${Date.now()}-${Math.random().toString(16).slice(2, 6)}`;
  conv.messages.push(
    {
      id: `user-${params.clientMessageId}`,
      clientMessageId: params.clientMessageId,
      role: 'user',
      content: params.userText,
      createdAt: nowIso,
    },
    {
      id: assistantMessageId,
      role: 'assistant',
      content: params.assistantText,
      createdAt: nowIso,
      toolCalls: [
        {
          toolName: 'list_purchase_orders',
          label: 'Looking up purchase orders...',
          status: 'done',
          display: 'Found 2 orders',
        },
      ],
    },
  );
  conv.updatedAt = nowIso;
  return { conversationId: conv.id, assistantMessageId };
}

export function formatSseEvent(event: string, data: unknown): string {
  return `event: ${event}\ndata: ${JSON.stringify(data)}\n\n`;
}

export function buildSseReadableStream(
  chunks: Array<{ text: string; delayMs?: number }>,
  signal?: AbortSignal,
): ReadableStream<Uint8Array> {
  const encoder = new TextEncoder();
  return new ReadableStream<Uint8Array>({
    async start(controller) {
      for (const chunk of chunks) {
        if (signal?.aborted) {
          controller.close();
          return;
        }
        if (chunk.delayMs && chunk.delayMs > 0) {
          await new Promise<void>((resolve) => setTimeout(resolve, chunk.delayMs));
        }
        if (signal?.aborted) {
          controller.close();
          return;
        }
        controller.enqueue(encoder.encode(chunk.text));
      }
      controller.close();
    },
  });
}
