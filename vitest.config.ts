import { defineConfig } from 'vitest/config';
export default defineConfig({
  test: {
    include: ['backend/**/*.test.ts', 'shared/**/*.test.ts', 'frontend/**/*.test.tsx'],
    exclude: ['node_modules/**', 'tests/e2e/**'],
    testTimeout: 30000,
    hookTimeout: 180000,
    fileParallelism: false,
    environment: 'node',
  },
});
