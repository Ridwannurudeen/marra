import { defineConfig } from 'vitest/config';

export default defineConfig({
  test: {
    include: ['test/**/*.test.ts'],
    exclude: ['test/emulator/**', 'test/legacy-emulator/**', 'test/e2e/**'],
    environment: 'node',
    maxWorkers: 2,
  },
});
