import { defineConfig } from 'vitest/config';
import path from 'node:path';

export default defineConfig({
  test: {
    globals: true,
    environment: 'node',
    include: ['guorn_strategy/__tests__/**/*.test.js'],
    coverage: {
      provider: 'v8',
      reporter: ['text', 'json', 'html'],
      include: [
        'guorn_strategy/request/**/*.js',
        'guorn_strategy/browser/**/*.js'
      ],
      exclude: [
        '**/node_modules/**',
        '**/__tests__/**',
        '**/data/**'
      ]
    },
    testTimeout: 30000,
    hookTimeout: 30000,
    setupFiles: ['./guorn_strategy/__tests__/setup.js'],
    resolve: {
      alias: {
        '../../request': path.resolve(__dirname, 'guorn_strategy/request'),
        '../../browser': path.resolve(__dirname, 'guorn_strategy/browser'),
        '../../lib': path.resolve(__dirname, 'guorn_strategy/lib'),
        '../../common_auth/auto-login.js': path.resolve(__dirname, 'common_auth/auto-login.js'),
        '../../common_auth/auth-manager.js': path.resolve(__dirname, 'common_auth/auth-manager.js'),
      }
    }
  }
});
