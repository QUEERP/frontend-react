import { http, HttpResponse } from 'msw';
import { assistantHealthFixture } from './fixtures/health';

export const assistantHandlers = [
  http.get('*/api/assistant/health', () => {
    return HttpResponse.json(assistantHealthFixture);
  }),
];
