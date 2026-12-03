import { setupWorker } from 'msw/browser';
import { assistantHandlers } from './handlers';

export const worker = setupWorker(...assistantHandlers);
