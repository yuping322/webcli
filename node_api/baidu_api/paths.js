import { createPaths } from '../common/paths.js';

const paths = createPaths(import.meta.url, 'baidu', { pattern: 'object' });

export const PATHS = paths;
