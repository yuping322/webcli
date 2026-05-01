import { createPaths } from '../common/paths.js';

const paths = createPaths(import.meta.url, 'kimi', { pattern: 'object' });

export const PATHS = paths;
