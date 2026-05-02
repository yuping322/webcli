import { createPaths } from '../common/paths.js';

const paths = createPaths(import.meta.url, 'chatglm', { pattern: 'object' });

const conversationsFile = `${paths.data}/conversations.json`;

export const PATHS = {
  ...paths,
  conversationsFile,
};
