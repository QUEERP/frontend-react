import { http, HttpResponse } from 'msw';
import { assistantBusinessesFixture, assistantMeFixture } from './fixtures/auth';
import { assistantHealthFixture } from './fixtures/health';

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
      return HttpResponse.json(
        { success: false, code: 'CSRF_REJECTED', message: 'Missing header' },
        { status: 403 },
      );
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
      return HttpResponse.json(
        { success: false, code: 'CSRF_REJECTED', message: 'Missing header' },
        { status: 403 },
      );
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
      return HttpResponse.json(
        { success: false, code: 'CSRF_REJECTED', message: 'Missing header' },
        { status: 403 },
      );
    }
    return HttpResponse.json({ success: true });
  }),
];
