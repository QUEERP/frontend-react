import path from 'path';
import react from '@vitejs/plugin-react';
import { defineConfig } from 'vitest/config';

export default defineConfig({
  plugins: [react()],
  resolve: {
    alias: {
      '@': path.resolve(__dirname, './src'),
    },
  },
  test: {
    environment: 'jsdom',
    setupFiles: ['./src/test/assistantSetup.ts'],
    include: [
      'src/components/assistant/**/*.test.{ts,tsx}',
      'src/pages/**/assistant/**/*.test.{ts,tsx}',
      'src/router.assistant.test.tsx',
    ],
    globals: true,
  },
});

