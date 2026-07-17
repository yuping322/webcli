/**
 * Public surface for node_api/data_source.
 *
 *   import { callDataSource, listProviders } from 'node_api/data_source/index.js';
 */

export {
  registerProvider,
  listProviders,
  hasProvider,
  getProvider,
  autoRegister,
  _reset,
} from './registry.js';

/**
 * One-shot dispatch. Returns the `result.data` on success or `result` itself
 * when the provider returns a non-ok envelope.
 */
export async function callDataSource(site, functionName, kwargs = {}) {
  const { autoRegister, getProvider } = await import('./registry.js');
  await autoRegister();
  const provider = getProvider(site);
  const mod = await import(
    (await import('node:url')).pathToFileURL(
      (await import('node:path')).join(provider.executor ? '.' : '.', provider.site, provider.site + '_data_cli.js'),
    ).href
  );
  if (typeof mod.run !== 'function') {
    throw new Error(`[data_source] provider '${site}' has no run() export yet (Phase 2 migration pending)`);
  }
  return await mod.run({
    site,
    envVar: provider.envVar,
    notebookUrl: provider.notebookUrl,
    executor: provider.executor,
    sessionFile: null,
    functionName,
    kwargs,
  });
}
