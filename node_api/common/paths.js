import { fileURLToPath } from 'url';
import { dirname, join, resolve } from 'path';

const metaDir = dirname(fileURLToPath(import.meta.url));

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
