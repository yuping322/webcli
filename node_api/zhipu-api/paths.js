import { createPaths } from '../common/paths.js';

const paths = createPaths(import.meta.url, 'zhipu', { pattern: 'object' });

const zhipuSessionFile = `${paths.data}/session.json`;
const accountsDir = `${paths.data}/accounts`;
const accountsConfigFile = `${paths.data}/accounts-config.json`;

export const PATHS = {
  ...paths,
  zhipuSession: zhipuSessionFile,
  accountsDir,
  accountsConfigFile,
};
