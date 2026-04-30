import { createPaths } from '../common/paths.js';

const paths = createPaths(import.meta.url, 'volcengine', { pattern: 'object' });

export const PATHS = paths;
