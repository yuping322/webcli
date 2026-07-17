/**
 * Unified Data Source CLI
 *
 * One entry point for every provider under `node_api/data_source/<site>/`.
 *
 * Usage:
 *   node node_api/data_source/cli.js --list-sources
 *   node node_api/data_source/cli.js --source=<site> --list
 *   node node_api/data_source/cli.js --source=<site> --function=<name> [--params='<json>']
 *   node node_api/data_source/cli.js --source=<site> --test
 *   node node_api/data_source/cli.js --help
 *
 * The CLI:
 *   1. Auto-discovers providers via registry.autoRegister().
 *   2. Resolves the session file (resolver from data-source-cli.js).
 *   3. Routes to the matching provider. Each provider's own <site>_data_cli.js
 *      carries the executor dispatch and METHODS map.
 */

import { fileURLToPath, pathToFileURL } from 'node:url';
import path from 'node:path';
import { autoRegister, listProviders, getProvider } from './registry.js';
import {
  resolveSessionFile,
  ensureSession,
  outputResult,
  outputSuccess,
  testConnection,
  listInterfaces,
  parseFunctionParams,
} from '../common/data-source-cli.js';
import { exitError } from '../common/skill-cli.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

function printHelp() {
  console.log(`node_api/data_source/cli.js - unified data source CLI

USAGE
  node cli.js --list-sources
  node cli.js --source=<site> --list
  node cli.js --source=<site> --function=<name> [--params='<json>']
  node cli.js --source=<site> --test

OPTIONS
  --list-sources           List every registered provider site.
  --source=<site>          Target provider (ricequant / joinquant / bigquant / ...).
  --list                   List the provider's known functions.
  --function=<name>        Function to invoke (positional: get_stock_daily '{"...":...}').
  --params='<json>'        JSON kwargs for the function call.
  --test                   Print a connection/availability probe.
  --help | -h              Show this help.

EXAMPLES
  node cli.js --list-sources
  node cli.js --source=ricequant --list
  node cli.js --source=ricequant get_stock_daily '{"symbol":"000001.XSHE","count":30}'
  node cli.js --source=ricequant --function=get_stock_daily --params='{"symbol":"000001.XSHE","count":30}'
  node cli.js --source=ricequant --test
`);
}

function parseCli(argv) {
  const args = { source: '', listSources: false, list: false, test: false, help: false };
  const positional = [];
  for (let i = 0; i < argv.length; i++) {
    const a = argv[i];
    if (a === '--help' || a === '-h') args.help = true;
    else if (a === '--list-sources') args.listSources = true;
    else if (a === '--list') args.list = true;
    else if (a === '--test') args.test = true;
    else if (a.startsWith('--source=')) args.source = a.slice('--source='.length);
    else if (a.startsWith('--function=')) args.function = a.slice('--function='.length);
    else if (a.startsWith('--params=')) args.params = a.slice('--params='.length);
    else if (!a.startsWith('-')) positional.push(a);
  }
  if (!args.function && positional.length >= 1) args.function = positional[0];
  if (!args.params && positional.length >= 2) {
    try { args.params = JSON.parse(positional[1]); } catch {}
  }
  return args;
}

/**
 * Resolve the chosen provider's metadata.
 * Currently relies on the provider module's `callMethod` shape; until the per-site
 * migration lands we just print what the registry knows. Once <site>_data_cli.js
 * exports a `run` function we will dynamically import it here.
 */
async function resolveSite(site) {
  await autoRegister();
  if (!site) return null;
  return getProvider(site);
}

export async function run(argv = process.argv.slice(2)) {
  const args = parseCli(argv);

  if (args.help) {
    printHelp();
    return 0;
  }

  await autoRegister();

  if (args.listSources) {
    outputResult({ status: 'ok', sources: listProviders() });
    return 0;
  }

  if (!args.source) {
    exitError('missing --source=<site>. Try --list-sources first.');
    return 1;
  }

  let provider;
  try {
    provider = getProvider(args.source);
  } catch (err) {
    exitError(err.message);
    return 1;
  }

  const sessionFile = resolveSessionFile(
    provider.site,
    provider.envVar || `${args.source.toUpperCase()}_SESSION_FILE`,
  );
  const needsSession = !(args.list || args.test);

  if (args.test) {
    testConnection(provider.site);
    return 0;
  }

  if (args.list) {
    listInterfaces(provider.methodsShape || provider.METHODS || {}, provider.site);
    return 0;
  }

  if (!args.function) {
    exitError('missing --function=<name>');
    return 1;
  }

  const kwargs = {};
  if (args.params) {
    if (typeof args.params === 'string') {
      try { Object.assign(kwargs, JSON.parse(args.params)); }
      catch (e) { exitError(`--params is not valid JSON: ${e.message}`); return 1; }
    } else if (typeof args.params === 'object') {
      Object.assign(kwargs, args.params);
    }
  } else {
    const { functionName, kwargs: parsed } = parseFunctionParams([args.function]);
    if (functionName && functionName === args.function) Object.assign(kwargs, parsed);
  }

  if (needsSession) {
    try {
      await ensureSession(provider.site, sessionFile, provider.notebookUrl || '');
    } catch (err) {
      // Don't reuse outputError() here: that helper is hard-coded to the
      // NOT_SUPPORTED envelope, which would lie about the cause. Emit a
      // straight SESSION_ERROR envelope instead.
      outputResult({
        status: 'error',
        code: 'SESSION_ERROR',
        source: provider.site,
        function: args.function,
        message: `could not obtain a valid session for ${provider.site}`,
        detail: err.message,
      });
      return 2;
    }
  }

  const candidatePath = path.join(__dirname, provider.site, `${provider.site}_data_cli.js`);
  let mod;
  try {
    ({ mod } = { mod: await import(pathToFileURL(candidatePath).href) });
  } catch (err) {
    // Same reasoning as the session-error branch above: NOT_SUPPORTED would
    // misrepresent an import failure as a missing function. Emit a neutral
    // PROVIDER_LOAD_ERROR envelope.
    outputResult({
      status: 'error',
      code: 'PROVIDER_LOAD_ERROR',
      source: provider.site,
      function: args.function,
      message: `could not load provider module for ${provider.site}`,
      detail: err.message,
    });
    return 1;
  }

  if (typeof mod.run === 'function') {
    const result = await mod.run({
      site: provider.site,
      envVar: provider.envVar,
      notebookUrl: provider.notebookUrl,
      executor: provider.executor,
      sessionFile,
      functionName: args.function,
      kwargs,
    });
    if (result && typeof result === 'object' && result.status === 'ok') {
      outputSuccess(args.function, provider.site, result.data);
    } else {
      outputResult(result);
    }
    return 0;
  }

  // Provider not migrated yet: emit a structured placeholder so the test path
  // is observable end-to-end without making a remote call.
  outputSuccess(args.function, provider.site, {
    routed: true,
    provider: provider.site,
    function: args.function,
    kwargs,
    sessionFile: sessionFile || null,
    note: 'provider module has no run() export yet; per-site migration pending (Phase 2)',
  });
  return 0;
}

const invokedDirectly =
  process.argv[1] && path.resolve(process.argv[1]) === path.resolve(__filename);
if (invokedDirectly) {
  run().then(
    (code) => { if (typeof code === 'number') process.exit(code); },
    (err) => { console.error(err); process.exit(1); },
  );
}

export default run;
