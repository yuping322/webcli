import { createPaths } from '../common/paths.js';

const paths = createPaths(import.meta.url, 'zhipu', { pattern: 'object' });

export const PATHS = {
  ...paths,
};
