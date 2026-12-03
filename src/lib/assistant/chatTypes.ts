export type ChatErrorCode =
  | 'UNAUTHENTICATED'
  | 'SESSION_REQUIRED'
  | 'SESSION_EXPIRED'
  | 'ASSISTANT_NOT_ENABLED'
  | 'NO_ACCESS'
  | 'RATE_LIMITED'
  | 'MESSAGE_TOO_LONG'
  | 'LLM_UNAVAILABLE'
  | 'INTERNAL';

export interface ChatStreamRequest {
  conversationId?: string;
  clientMessageId: string;
  message: string;
}

export interface ChatMetaEvent {
  conversationId: string;
  messageId: string;
}

export interface ChatTokenEvent {
  text: string;
}

export interface ChatToolStartEvent {
  toolName: string;
  label: string;
}

export interface ChatToolResultEvent {
  toolName: string;
  ok: boolean;
  display?: string;
}

export interface ChatUsage {
  inputTokens?: number;
  outputTokens?: number;
}

export interface ChatDoneEvent {
  messageId: string;
  usage?: ChatUsage;
}

export interface ChatErrorEvent {
  code: ChatErrorCode | string;
  message: string;
  retryAfter?: number;
}

export type ChatStreamEvent =
  | { type: 'meta'; data: ChatMetaEvent }
  | { type: 'token'; data: ChatTokenEvent }
  | { type: 'tool_start'; data: ChatToolStartEvent }
  | { type: 'tool_result'; data: ChatToolResultEvent }
  | { type: 'done'; data: ChatDoneEvent }
  | { type: 'error'; data: ChatErrorEvent };

export interface ToolCallChip {
  id?: string;
  toolName: string;
  label: string;
  status: 'running' | 'done' | 'failed';
  display?: string;
}

export interface ChatMessage {
  id: string;
  clientMessageId?: string;
  role: 'user' | 'assistant';
  content: string;
  createdAt: string;
  toolCalls?: ToolCallChip[];
  stopped?: boolean;
}

export interface ConversationSummary {
  id: string;
  title: string;
  updatedAt: string;
}

export interface ConversationDetail extends ConversationSummary {
  messages: ChatMessage[];
}

export interface ConversationsListResponse {
  success: true;
  conversations: ConversationSummary[];
}

export interface ConversationDetailResponse {
  success: true;
  conversation: ConversationDetail;
}

export interface RenameConversationResponse {
  success: true;
  conversation: ConversationSummary;
}

