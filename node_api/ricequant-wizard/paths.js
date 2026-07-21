import path from 'node:path';
import fs from 'node:fs';
import { fileURLToPath } from 'node:url';
import { createPaths, toScreamingSnake } from '../common/paths.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));

// Site name 'ricequant' is reused so the wizard shares the same session file
// (../.sessions/ricequant.json) with ricequant_strategy. Any wizard-specific
// paths land in `extras`.
const paths = createPaths(import.meta.url, 'ricequant', {
  pattern: 'minimal',
  extras: {
    ROOT_DIR: __dirname,
    DATA_DIR: path.join(__dirname, 'data'),
    SHARED_DIR: path.join(__dirname, 'shared'),
    EXAMPLES_DIR: path.join(__dirname, 'examples'),
    TEMPLATES_DIR: path.join(__dirname, 'templates'),
    FACTOR_CATALOG_FILE: path.join(__dirname, 'shared', 'factor-catalog.json'),
    RICEQUANT_STRATEGY_SESSION: path.join(__dirname, '..', '.sessions', 'ricequant.json'),
  },
});

export const ROOT_DIR = paths.ROOT_DIR;
export const DATA_DIR = paths.DATA_DIR;
export const SHARED_DIR = paths.SHARED_DIR;
export const EXAMPLES_DIR = paths.EXAMPLES_DIR;
export const TEMPLATES_DIR = paths.TEMPLATES_DIR;
export const SESSION_FILE = paths.sessionFile;
export const FACTOR_CATALOG_FILE = paths.FACTOR_CATALOG_FILE;
export const RICEQUANT_STRATEGY_SESSION = paths.RICEQUANT_STRATEGY_SESSION;

export function ensureDir(filePath) {
  const dir = path.dirname(filePath);
  if (!fs.existsSync(dir)) {
    fs.mkdirSync(dir, { recursive: true });
  }
}

// Canonical PATHS object (see node_api/SKILL_GUIDE.md §2). Flat exports above
// are kept for backwards compatibility with existing import sites.
export const PATHS = toScreamingSnake(paths);
