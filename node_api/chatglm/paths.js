import { createPaths } from '../common/paths.js';

const paths = createPaths(import.meta.url, 'chatglm', { pattern: 'object' });

const zhipuSessionFile = `${paths.data}/session.json`;
const accountsDir = `${paths.data}/accounts`;
const accountsConfigFile = `${paths.data}/accounts-config.json`;
const conversationsFile = `${paths.data}/conversations.json`;

export const PATHS = {
  ...paths,
  zhipuSession: zhipuSessionFile,
  accountsDir,
  accountsConfigFile,
  conversationsFile,
};
