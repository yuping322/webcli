import { fileURLToPath } from 'url';
import { dirname } from 'path';
import { createPaths } from '../common/paths.js';

const paths = createPaths(import.meta.url, 'doubao', { pattern: 'object' });

export const PATHS = paths;