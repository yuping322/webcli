import { createPaths } from '../common/paths.js';

const paths = createPaths(import.meta.url, 'deepseek', {
  pattern: 'object',
  extras: {
    conversationsFile: new URL('./data/conversations.json', import.meta.url).pathname,
    accountsFile: new URL('./data/accounts.json', import.meta.url).pathname,
    historyDir: new URL('./data/history', import.meta.url).pathname
  }
});

export const PATHS = paths;
