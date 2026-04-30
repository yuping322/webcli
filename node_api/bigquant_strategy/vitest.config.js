import { defineConfig } from 'vitest/config';
import path from 'path';
import { fileURLToPath } from 'url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));

export default defineConfig({
  root: path.resolve(__dirname, '..'),
  test: {
    globals: true,
    environment: 'node',
    include: ['bigquant_strategy/tests/**/*.test.js'],
    coverage: {
      provider: 'v8',
      reporter: ['text', 'json', 'html'],
      include: [
        'bigquant_strategy/request/**/*.js',
        'bigquant_strategy/lib/**/*.js',
        'bigquant_strategy/browser/**/*.js'
      ],
      exclude: [
        '**/node_modules/**',
        '**/tests/**',
        '**/data/**'
      ]
    },
    testTimeout: 30000,
    hookTimeout: 30000
  }
});