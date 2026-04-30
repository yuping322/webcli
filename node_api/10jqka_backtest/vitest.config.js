import { defineConfig } from 'vitest/config';

export default defineConfig({
  test: {
    globals: true,
    environment: 'node',
    include: [
      '../tests/10jqka_backtest/**/*.test.js',
      './tests/**/*.test.js'
    ],
    coverage: {
      provider: 'v8',
      reporter: ['text', 'json', 'html'],
      include: [
        'request/**/*.js',
        'lib/**/*.js',
        'browser/**/*.js',
        '*.js'
      ],
      exclude: [
        '__tests__/**',
        'data/**',
        'examples/**',
        'node_modules/**',
        'tests/**'
      ]
    },
    testTimeout: 30000,
    hookTimeout: 30000
  }
});