import { fileURLToPath } from 'url';
import { dirname, resolve } from 'path';
import { createPaths, toScreamingSnake } from '../common/paths.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = dirname(__filename);

const paths = createPaths(import.meta.url, 'lixinger', { pattern: 'expanded' });

export const SKILL_ROOT = paths.skillRoot;
export const BROWSER_ROOT = paths.browserRoot;
export const REQUEST_ROOT = paths.requestRoot;
export const DATA_ROOT = paths.dataRoot;
export const SESSION_FILE = paths.sessionFile;

export const REPO_ROOT = resolve(SKILL_ROOT, '..', '..');
export const OUTPUT_ROOT = resolve(REPO_ROOT, 'output');
export const LIXINGER_OUTPUT_DIR = paths.dataRoot;
export const CHROME_USER_DATA_DIR = resolve(REPO_ROOT, 'stock-crawler', 'chrome_user_data');

// Canonical PATHS object (see node_api/SKILL_GUIDE.md §2). Flat exports above
// are kept for backwards compatibility with existing import sites; the PATHS
// aggregate below makes every derived path reachable from one root.
export const PATHS = { ...toScreamingSnake(paths), SKILL_ROOT, BROWSER_ROOT, REQUEST_ROOT, DATA_ROOT, REPO_ROOT, OUTPUT_ROOT, LIXINGER_OUTPUT_DIR, CHROME_USER_DATA_DIR  };
