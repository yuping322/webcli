import { fileURLToPath } from 'url';
import { dirname } from 'path';
import { createPaths } from '../../common/paths.js';

const paths = createPaths(import.meta.url, 'chatgpt', { pattern: 'object' });

export const PATHS = paths;
