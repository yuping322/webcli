import { fileURLToPath } from 'url';
import { dirname, resolve } from 'path';
import { createPaths, toScreamingSnake } from '../common/paths.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = dirname(__filename);

const paths = createPaths(import.meta.url, 'joinquant', { pattern: 'expanded' });

export const SKILL_ROOT = paths.skillRoot;
export const BROWSER_ROOT = paths.browserRoot;
export const REQUEST_ROOT = paths.requestRoot;
export const DATA_ROOT = paths.dataRoot;
export const OUTPUT_ROOT = resolve(paths.skillRoot, '..', '..', 'output');
export const SESSION_FILE = paths.sessionFile;
export const REPO_ROOT = resolve(paths.skillRoot, '..', '..');
export const STRATEGIES_ROOT = resolve(REPO_ROOT, 'strategies');
export const JOINQUANT_STRATEGY_ROOT = resolve(STRATEGIES_ROOT, 'joinquant_strategy');
export const DEFAULT_STRATEGY_URL = 'https://www.joinquant.com/algorithm/index/list';

// Canonical PATHS object (see node_api/SKILL_GUIDE.md §2). Flat exports above
// are kept for backwards compatibility with existing import sites; the PATHS
// aggregate below makes every derived path reachable from one root.
export const PATHS = { ...toScreamingSnake(paths), SKILL_ROOT, BROWSER_ROOT, REQUEST_ROOT, DATA_ROOT, OUTPUT_ROOT, REPO_ROOT, STRATEGIES_ROOT, JOINQUANT_STRATEGY_ROOT, DEFAULT_STRATEGY_URL  };
