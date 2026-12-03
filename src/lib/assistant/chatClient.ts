import { AssistantApiError, getAssistantBaseUrl, requestAssistant } from './assistantApi';
import type {
  ChatDoneEvent,
  ChatErrorEvent,
  ChatMetaEvent,
  ChatStreamEvent,
  ChatStreamRequest,
  ChatTokenEvent,
  ChatToolResultEvent,
  ChatToolStartEvent,
  ConversationDetailResponse,
  ConversationsListResponse,
  RenameConversationResponse,
} from './chatTypes';

export class StreamDroppedError extends Error {
  constructor(message = 'Connection lost before reply completed') {
    super(message);
    this.name = 'StreamDroppedError';
  }
}

const KNOWN_SSE_EVENTS = new Set(['meta', 'token', 'tool_start', 'tool_result', 'done', 'error']);

function dispatchParsedSseBlock(
  rawBlock: string,
  onEvent: (event: ChatStreamEvent) => void,
): { terminal: boolean } {
  const lines = rawBlock.split('\n');
  let eventName = 'message';
  const dataLines: string[] = [];

  for (const line of lines) {
    if (!line || line.startsWith(':')) {
      continue;
    }
    const colonIdx = line.indexOf(':');
    const field = colonIdx === -1 ? line : line.slice(0, colonIdx);
    const rawValue = colonIdx === -1 ? '' : line.slice(colonIdx + 1);
    const value = rawValue.startsWith(' ') ? rawValue.slice(1) : rawValue;

    if (field === 'event') {
      eventName = value.trim();
    } else if (field === 'data') {
      dataLines.push(value);
    }
  }

  if (!KNOWN_SSE_EVENTS.has(eventName) || dataLines.length === 0) {
    return { terminal: false };
  }

  const rawData = dataLines.join('\n');
  let parsed: unknown;
  try {
    parsed = JSON.parse(rawData);
  } catch {
    // Reject/ignore malformed JSON chunks without crashing the client
    return { terminal: false };
  }

  if (!parsed || typeof parsed !== 'object') {
    return { terminal: false };
  }

  switch (eventName) {
    case 'meta':
      onEvent({ type: 'meta', data: parsed as ChatMetaEvent });
      return { terminal: false };
    case 'token':
      onEvent({ type: 'token', data: parsed as ChatTokenEvent });
      return { terminal: false };
    case 'tool_start':
      onEvent({ type: 'tool_start', data: parsed as ChatToolStartEvent });
      return { terminal: false };
    case 'tool_result':
      onEvent({ type: 'tool_result', data: parsed as ChatToolResultEvent });
      return { terminal: false };
    case 'done':
      onEvent({ type: 'done', data: parsed as ChatDoneEvent });
      return { terminal: true };
    case 'error':
      onEvent({ type: 'error', data: parsed as ChatErrorEvent });
      return { terminal: true };
    default:
      return { terminal: false };
  }
}

export async function consumeChatSseStream(
  body: ReadableStream<Uint8Array>,
  onEvent: (event: ChatStreamEvent) => void,
): Promise<void> {
  const reader = body.getReader();
  const decoder = new TextDecoder('utf-8');
  let buffer = '';
  let sawTerminal = false;

  try {
    while (true) {
      const { value, done } = await reader.read();
      if (value) {
        buffer += decoder.decode(value, { stream: !done }).replace(/\r\n/g, '\n');
      } else if (done) {
        buffer += decoder.decode().replace(/\r\n/g, '\n');
      }

      let boundaryIdx = buffer.indexOf('\n\n');
      while (boundaryIdx !== -1) {
        const block = buffer.slice(0, boundaryIdx);
        buffer = buffer.slice(boundaryIdx + 2);
        if (block.trim()) {
          const { terminal } = dispatchParsedSseBlock(block, onEvent);
          if (terminal) {
            sawTerminal = true;
          }
        }
        boundaryIdx = buffer.indexOf('\n\n');
      }

      if (done) {
        if (buffer.trim()) {
          const { terminal } = dispatchParsedSseBlock(buffer, onEvent);
          if (terminal) {
            sawTerminal = true;
          }
        }
        break;
      }
    }
  } catch (err) {
    if (err instanceof DOMException && err.name === 'AbortError') {
      throw err;
    }
    if (err instanceof Error && err.name === 'AbortError') {
      throw err;
    }
    if (!sawTerminal) {
      throw new StreamDroppedError(
        err instanceof Error ? err.message : 'Connection lost while streaming',
      );
    }
  } finally {
    reader.releaseLock();
  }

  if (!sawTerminal) {
    throw new StreamDroppedError();
  }
}

export const chatApi = {
  listConversations(): Promise<ConversationsListResponse> {
    return requestAssistant<ConversationsListResponse>('/conversations', { method: 'GET' });
  },

  getConversation(conversationId: string): Promise<ConversationDetailResponse> {
    return requestAssistant<ConversationDetailResponse>(
      `/conversations/${encodeURIComponent(conversationId)}`,
      { method: 'GET' },
    );
  },

  renameConversation(conversationId: string, title: string): Promise<RenameConversationResponse> {
    return requestAssistant<RenameConversationResponse>(
      `/conversations/${encodeURIComponent(conversationId)}`,
      {
        method: 'PATCH',
        body: JSON.stringify({ title }),
      },
    );
  },

  deleteConversation(conversationId: string): Promise<{ success: true }> {
    return requestAssistant<{ success: true }>(
      `/conversations/${encodeURIComponent(conversationId)}`,
      { method: 'DELETE', body: JSON.stringify({}) },
    );
  },

  async streamChat(params: {
    payload: ChatStreamRequest;
    signal?: AbortSignal;
    onEvent: (event: ChatStreamEvent) => void;
  }): Promise<void> {
    let res: Response;
    try {
      res = await fetch(`${getAssistantBaseUrl()}/chat/stream`, {
        method: 'POST',
        headers: {
          Accept: 'text/event-stream',
          'Content-Type': 'application/json',
          'X-Assistant-Request': '1',
        },
        credentials: 'include',
        body: JSON.stringify(params.payload),
        signal: params.signal,
      });
    } catch (err) {
      if (err instanceof Error && err.name === 'AbortError') {
        throw err;
      }
      throw new StreamDroppedError(
        err instanceof Error ? err.message : 'Network error connecting to assistant stream',
      );
    }

    if (!res.ok) {
      const text = await res.text().catch(() => '');
      let parsed: Record<string, unknown> = {};
      if (text) {
        try {
          parsed = JSON.parse(text) as Record<string, unknown>;
        } catch {
          parsed = {};
        }
      }
      const code = typeof parsed.code === 'string' ? parsed.code : `HTTP_${res.status}`;
      const message =
        typeof parsed.message === 'string' && parsed.message.trim()
          ? parsed.message
          : `Request failed (HTTP ${res.status})`;
      const headerRetry = Number(res.headers.get('retry-after'));
      const retryAfter =
        typeof parsed.retryAfter === 'number' && Number.isFinite(parsed.retryAfter)
          ? parsed.retryAfter
          : Number.isFinite(headerRetry) && headerRetry > 0
            ? headerRetry
            : undefined;
      throw new AssistantApiError(res.status, code, message, retryAfter);
    }

    if (!res.body) {
      throw new StreamDroppedError('Response stream body was empty');
    }

    await consumeChatSseStream(res.body, params.onEvent);
  },
};
