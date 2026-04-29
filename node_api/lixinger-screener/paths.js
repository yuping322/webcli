import { fileURLToPath } from 'url';
import { dirname, resolve } from 'path';
import { createPaths } from '../../common/paths.js';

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
