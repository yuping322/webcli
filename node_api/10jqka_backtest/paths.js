import { createPaths, toScreamingSnake } from '../common/paths.js';
import fs from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = dirname(fileURLToPath(import.meta.url));

const paths = createPaths(import.meta.url, '10jqka', {
  pattern: 'minimal',
  extras: {
    outputRoot: join(__dirname, 'output'),
    contractFile: join(__dirname, 'output', 'notebook-contract.json'),
    rawCaptureFile: join(__dirname, 'output', 'raw-capture.json'),
    SKILL_ROOT: __dirname,
    DATA_DIR: join(__dirname, 'data'),
  },
});

export const SKILL_ROOT = paths.SKILL_ROOT;
export const DATA_DIR = paths.DATA_DIR;
export const OUTPUT_ROOT = paths.outputRoot;
export const SESSION_FILE = paths.sessionFile;
export const CONTRACT_FILE = paths.contractFile;
export const RAW_CAPTURE_FILE = paths.rawCaptureFile;

// Canonical PATHS object (see node_api/SKILL_GUIDE.md §2). Flat exports above
// are kept for backwards compatibility with existing import sites.
export const PATHS = toScreamingSnake(paths);

if (!fs.existsSync(paths.DATA_DIR)) fs.mkdirSync(paths.DATA_DIR, { recursive: true });
if (!fs.existsSync(paths.outputRoot)) fs.mkdirSync(paths.outputRoot, { recursive: true });
