import { fileURLToPath } from 'url';
import { dirname } from 'path';
import { createPaths, toScreamingSnake } from '../common/paths.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = dirname(__filename);

const paths = createPaths(import.meta.url, 'ricequant', { pattern: 'minimal' });

export const OUTPUT_ROOT = paths.outputRoot;
export const SESSION_FILE = paths.sessionFile;
export const CONTRACT_FILE = paths.contractFile;
export const RAW_CAPTURE_FILE = paths.rawCaptureFile;

// Canonical PATHS object (see node_api/SKILL_GUIDE.md §2). Flat exports above
// are kept for backwards compatibility with existing import sites.
export const PATHS = toScreamingSnake(paths);
