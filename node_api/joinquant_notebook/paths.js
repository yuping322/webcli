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
export const EXAMPLES_ROOT = resolve(SKILL_ROOT, 'examples');
export const REPO_ROOT = resolve(SKILL_ROOT, '..', '..');
export const OUTPUT_ROOT = paths.outputRoot;
export const SESSION_FILE = paths.sessionFile;
export const CONTRACT_FILE = resolve(DATA_ROOT, 'api-contract.json');
export const RAW_CAPTURE_FILE = resolve(DATA_ROOT, 'network-capture.json');
export const DEFAULT_NOTEBOOK_URL = 'https://www.joinquant.com/research?target=research&url=/user/21333940833/notebooks/test.ipynb';
export const DEFAULT_NOTEBOOK_PATH = '/user/21333940833/notebooks/test.ipynb';

// Canonical PATHS object (see node_api/SKILL_GUIDE.md §2). Flat exports above
// are kept for backwards compatibility with existing import sites; the PATHS
// aggregate below makes every derived path reachable from one root.
export const PATHS = { ...toScreamingSnake(paths), SKILL_ROOT, BROWSER_ROOT, REQUEST_ROOT, DATA_ROOT, EXAMPLES_ROOT, REPO_ROOT, OUTPUT_ROOT, CONTRACT_FILE, RAW_CAPTURE_FILE, DEFAULT_NOTEBOOK_URL, DEFAULT_NOTEBOOK_PATH  };
