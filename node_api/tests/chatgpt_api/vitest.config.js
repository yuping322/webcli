import { defineConfig } from 'vitest/config';

export default defineConfig({
  test: {
    environment: 'node',
    include: ['**/*.test.js'],
    exclude: ['**/node_modules/**'],
    globals: true,
    testTimeout: 30000,
    hookTimeout: 30000,
  },
});
