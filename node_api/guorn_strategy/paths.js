import { fileURLToPath } from 'url';
import { dirname } from 'path';
import { createPaths, toScreamingSnake } from '../common/paths.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = dirname(__filename);

const paths = createPaths(import.meta.url, 'guorn', {
  pattern: 'expanded',
  extras: { DEFAULT_STRATEGY_URL: 'https://guorn.com/stock' },
});

export const SKILL_ROOT = paths.root;
export const BROWSER_ROOT = paths.browserRoot;
export const REQUEST_ROOT = paths.requestRoot;
export const DATA_ROOT = paths.dataRoot;
export const OUTPUT_ROOT = paths.outputRoot;
export const SESSION_FILE = paths.sessionFile;
export const DEFAULT_STRATEGY_URL = paths.DEFAULT_STRATEGY_URL;

// Canonical PATHS object (see node_api/SKILL_GUIDE.md §2). Flat exports above
// are kept for backwards compatibility with existing import sites.
export const PATHS = toScreamingSnake(paths);
