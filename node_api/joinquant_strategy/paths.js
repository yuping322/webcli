import { fileURLToPath } from 'url';
import { dirname, resolve } from 'path';
import { createPaths } from '../../common/paths.js';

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
