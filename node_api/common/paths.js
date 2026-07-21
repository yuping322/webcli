import { fileURLToPath } from 'url';
import { dirname, join, resolve } from 'path';

const metaDir = dirname(fileURLToPath(import.meta.url));

// Map of camelCase field names returned by createPaths() to the SCREAMING_SNAKE
// keys used by the legacy flat-export convention. Targets that adopt the
// canonical PATHS object should run createPaths() through toScreamingSnake()
// so `PATHS.SESSION_FILE === SESSION_FILE` holds for any field both produce.
const SNAKE_KEYS = {
  root: 'ROOT',
  skillRoot: 'SKILL_ROOT',
  browserRoot: 'BROWSER_ROOT',
  requestRoot: 'REQUEST_ROOT',
  dataRoot: 'DATA_ROOT',
  outputRoot: 'OUTPUT_ROOT',
  sessionFile: 'SESSION_FILE',
  contractFile: 'CONTRACT_FILE',
  rawCaptureFile: 'RAW_CAPTURE_FILE',
  data: 'DATA',
  browser: 'BROWSER',
  request: 'REQUEST',
  examples: 'EXAMPLES',
  conversationsFile: 'CONVERSATIONS_FILE',
  userDataDir: 'USER_DATA_DIR',
};

export function toScreamingSnake(paths) {
  return Object.fromEntries(
    Object.entries(paths).map(([k, v]) => [SNAKE_KEYS[k] ?? k, v]),
  );
}

export function createPaths(importMetaUrl, siteName, options = {}) {
  const currentDir = dirname(fileURLToPath(importMetaUrl));
  const { pattern, extras } = options;

  const paths = {
    root: currentDir,
    sessionFile: join(currentDir, '..', '.sessions', `${siteName}.json`),
  };

  if (pattern === 'minimal') {
    paths.outputRoot = join(currentDir, 'data');
    paths.data = paths.outputRoot;
    paths.contractFile = join(paths.outputRoot, 'notebook-contract.json');
    paths.rawCaptureFile = join(paths.outputRoot, 'raw-capture.json');
  } else if (pattern === 'expanded') {
    paths.skillRoot = currentDir;
    paths.browserRoot = resolve(currentDir, 'browser');
    paths.requestRoot = resolve(currentDir, 'request');
    paths.dataRoot = resolve(currentDir, 'data');
    paths.outputRoot = resolve(currentDir, 'data');
    paths.data = paths.dataRoot;
  } else if (pattern === 'object') {
    paths.data = join(currentDir, 'data');
    paths.browser = join(currentDir, 'browser');
    paths.request = join(currentDir, 'request');
    paths.examples = join(currentDir, 'examples');
    paths.conversationsFile = join(currentDir, 'data', 'conversations.json');
    paths.userDataDir = join(currentDir, 'data', 'browser-profile');
  }

  if (extras) {
    Object.assign(paths, extras);
  }

  return paths;
}

export {};
