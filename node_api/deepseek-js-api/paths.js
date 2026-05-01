import { createPaths } from '../common/paths.js';

const paths = createPaths(import.meta.url, 'deepseek', { pattern: 'object' });

export const PATHS = paths;
