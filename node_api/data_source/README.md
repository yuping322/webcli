# Data Source Registry

Single, provider-pluggable entry point for every data fetching API in this repo.
Replaces the per-site `data_source/<site>/*_data_cli.js` scripts with a unified
dispatcher living alongside the rest of the Node API tooling.

## Layout

```
node_api/data_source/
+- registry.js        # Provider registry (registerProvider / autoRegister / listProviders)
+- cli.js             # Unified CLI entry --list-sources / --source=<site> ...
+- __tests__/         # node:test regression suite (Phase 1)
+- README.md          # this file
+- <site>/            # Per-provider module (Phase 2+)
   +- <site>_data_cli.js
   +- <site>_data_executor.py
   +- test_<site>_data.py
   +- README.md
```

## Why

`data_source/<site>/*_data_cli.js` and `node_api/*_strategy/data_source/` had
divergent ways of:
- locating the session file (`RICEQUANT_SESSION_FILE` vs `data/session.json`)
- deciding when to re-login
- formatting JSON output
- parsing `--function / --params`

This module consolidates everything behind one provider contract, so strategy
modules can do `await callDataSource('ricequant', 'get_stock_daily', kwargs)`
instead of hardcoding the per-platform notebook invocation.

## Provider Contract

Every provider module under `<site>/` exports:

```js
export const register = (registerFn) => registerFn({
  site: 'ricequant',                              // required, lowercase
  envVar: 'RICEQUANT_SESSION_FILE',               // optional, default <SITE>_SESSION_FILE
  notebookUrl: 'https://www.ricequant.com/...',   // optional, used by ensureSession
  executor: '/abs/path/to/ricequant_data_executor.py',
  METHODS: {                                      // required
    get_stock_daily: { desc: '...', params: { symbol: '...' } },
  },
});

export async function run({ site, envVar, notebookUrl, executor, sessionFile, functionName, kwargs }) {
  // Perform the actual call. Should return one of:
  //   { status: 'ok',    data: <result> }
  //   { status: 'error', message: '...' }
  // The cli.js wrapper handles output formatting.
}
```

## CLI

```bash
node node_api/data_source/cli.js --list-sources
node node_api/data_source/cli.js --source=ricequant --list
node node_api/data_source/cli.js --source=ricequant get_stock_daily '{"symbol":"000001.XSHE","count":30}'
node node_api/data_source/cli.js --source=ricequant --function=get_stock_daily --params='{"symbol":"000001.XSHE","count":30}'
node node_api/data_source/cli.js --source=ricequant --test
```

All output conforms to the contract documented in
`node_api/common/data-source-cli.js` (i.e. `{ status, source, function, data | message }`).

## Programmatic API

```js
import { callDataSource, listProviders } from 'node_api/data_source/index.js';

// One-shot dispatch:
const result = await callDataSource('ricequant', 'get_stock_daily', { symbol: '000001.XSHE', count: 30 });

// Discovery:
console.log(listProviders()); // ['bigquant', 'joinquant', 'ricequant', ...]
```

## Migration Status

- Phase 1 (registry + unified CLI): DONE, this commit.
- Phase 2 (per-site migration: bigquant -> ricequant -> joinquant): pending.
