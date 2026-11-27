export interface AssistantHealthResponse {
  ok: boolean;
  service: string;
  environment: string;
  llmProvider: string;
  llmModel: string;
  timestamp: string;
}

export const assistantHealthFixture: AssistantHealthResponse = {
  ok: true,
  service: 'queerp-assistant-api',
  environment: 'mock',
  llmProvider: 'gemini',
  llmModel: 'gemini-2.5-flash',
  timestamp: '2026-11-27T06:00:00.000Z',
};
