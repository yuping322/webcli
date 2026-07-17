/**
 * Data Source Registry
 *
 * Single dispatcher for every provider under `node_api/data_source/<site>/`.
 * Each provider module exports a `register(registerFn)` that pushes its metadata
 * into `providers`. The unified CLI in `cli.js` reads from this map.
 *
 * Provider contract (modules under <site>/<site>_data_cli.js):
 *
 *   import { register } from '../registry.js';
 *   register({
 *     site: 'ricequant',
 *     envVar: 'RICEQUANT_SESSION_FILE',
 *     notebookUrl: 'https://www.ricequant.com/research/...',
 *     executor: path.join(import.meta.dirname, 'ricequant_data_executor.py'),
 *     METHODS,                                 // function name -> { desc, params }
 *   });
 *
 *   // When invoked as a CLI script, hand off to the standard runner:
 *   if (process.argv[1] === fileURLToPath(import.meta.url)) {
 *     const { run } = await import('../cli.js');
 *     await run({ site: 'ricequant' });
 *   }
 *
 * The registry is also reachable from inside strategy runners, e.g.
 *   import { callDataSource, listProviders } from 'node_api/data_source/registry.js';
 *   await callDataSource('ricequant', 'get_stock_daily', { symbol: '000001.XSHE', count: 30 });
 */

import { readdirSync, existsSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const SOURCES_DIR = __dirname;

const providers = new Map();

/**
 * Register a provider. `meta` must include:
 *   - site (string, lowercase): the canonical site id used in `--source=<site>`.
 *   - METHODS (object): function name -> { desc, params }.
 * Optional:
 *   - envVar (string): session override env var (default: <SITE>_SESSION_FILE).
 *   - executor (string): absolute path to the Python executor file.
 *   - notebookUrl (string): default notebook URL for ensureSession.
 *   - call (async fn): custom per-call implementation; default falls back to the
 *     standard `runFromArv(executor, fn, kwargs)` execution pipeline.
 */
export function registerProvider(meta) {
  if (!meta || typeof meta.site !== 'string') {
    throw new Error('[data_source/registry] registerProvider requires { site: string, ... }');
  }
  if (!meta.METHODS || typeof meta.METHODS !== 'object' || Array.isArray(meta.METHODS)) {
    throw new Error('[data_source/registry] registerProvider requires METHODS object (function name -> { desc, params })');
  }
  if (providers.has(meta.site)) {
    throw new Error(`[data_source/registry] duplicate site: ${meta.site}`);
  }
  const merged = {
    envVar: `${meta.site.toUpperCase()}_SESSION_FILE`,
    ...meta,
  };
  providers.set(meta.site, merged);
  return meta.site;
}

export function listProviders() {
  return [...providers.keys()].sort();
}

export function hasProvider(site) {
  return providers.has(site);
}

export function getProvider(site) {
  const p = providers.get(site);
  if (!p) {
    throw new Error(
      `[data_source/registry] unknown site: '${site}'. Known: ${listProviders().join(', ') || '(none registered)'}`,
    );
  }
  return p;
}

/**
 * Dynamic discovery: scans `node_api/data_source/<dir>/` for `<dir>_data_cli.js`.
 * Each candidate is dynamic-imported; if it exports a `register` function the
 * registry is told to add it.
 *
 * Returns the list of currently-registered sites (sorted). Idempotent: already
 * registered sites are skipped.
 */
export async function autoRegister({
  dir = SOURCES_DIR,
  siteFilter = null,
} = {}) {
  const already = new Set(providers.keys());

  const entries = readdirSync(dir, { withFileTypes: true })
    .filter((d) => d.isDirectory() && !d.name.startsWith('.') && !['node_modules','__tests__','test'].includes(d.name));

  const discovered = [];
  for (const ent of entries) {
    if (siteFilter && !siteFilter.includes(ent.name)) continue;
    if (already.has(ent.name)) continue;

    const candidate = path.join(dir, ent.name, `${ent.name}_data_cli.js`);
    if (!existsSync(candidate)) continue;

    const url = pathToFileURL(candidate).href;
    const mod = await import(url);
    if (typeof mod.register === 'function') {
      mod.register(registerProvider);
      discovered.push(ent.name);
    }
  }

  if (discovered.length) {
    process.stderr.write(`[data_source/registry] auto-discovered: ${discovered.join(', ')}\n`);
  }
  return listProviders();
}

/**
 * Test helper: clear the registry.
 */
export function _reset() {
  providers.clear();
}
