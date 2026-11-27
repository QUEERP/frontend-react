import { setupServer } from 'msw/node';
import { assistantHandlers } from './handlers';

export const server = setupServer(...assistantHandlers);
