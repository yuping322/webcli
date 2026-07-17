/**
 * Regression suite for node_api/data_source/registry.js + cli.js
 *
 * Run with:  node --test node_api/data_source/__tests__/registry.test.mjs
 */

import test from 'node:test';
import assert from 'node:assert/strict';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { mkdtempSync, mkdirSync, writeFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { execFileSync } from 'node:child_process';

const here = path.dirname(fileURLToPath(import.meta.url));
const dataSourceDir = path.resolve(here, '..');
const repoNodeApiDir = path.resolve(dataSourceDir, '..');

const registryUrl = pathToFileURL(path.join(dataSourceDir, 'registry.js')).href;
const cliPath = path.join(dataSourceDir, 'cli.js');

test('registerProvider rejects bad shape', async () => {
  const reg = await import(registryUrl + '?v=shape');
  reg._reset();
  assert.throws(() => reg.registerProvider(null), /registerProvider requires/);
  assert.throws(() => reg.registerProvider({}), /registerProvider requires/);
  assert.throws(() => reg.registerProvider({ site: 'x' }), /METHODS/);
});

test('registerProvider + listProviders', async () => {
  const reg = await import(registryUrl + '?v=list');
  reg._reset();
  reg.registerProvider({
    site: 'ricequant',
    METHODS: { get_stock_daily: { desc: 'd', params: {} } },
  });
  assert.deepEqual(reg.listProviders(), ['ricequant']);
  assert.equal(reg.hasProvider('ricequant'), true);
  assert.equal(reg.hasProvider('nope'), false);
});

test('registerProvider rejects duplicate site', async () => {
  const reg = await import(registryUrl + '?v=dup');
  reg._reset();
  reg.registerProvider({ site: 'ricequant', METHODS: {} });
  assert.throws(
    () => reg.registerProvider({ site: 'ricequant', METHODS: {} }),
    /duplicate site/,
  );
});

test('autoRegister scans dir and registers any module exporting register()', async () => {
  const reg = await import(registryUrl + '?v=auto');
  reg._reset();
  const dir = mkdtempSync(path.join(tmpdir(), 'ds-test-'));
  const siteDir = path.join(dir, 'mockquant');
  mkdirSync(siteDir, { recursive: true });
  writeFileSync(
    path.join(siteDir, 'mockquant_data_cli.js'),
    `export const register = (fn) => fn({ site: 'mockquant', METHODS: { hello: { desc: 'hi', params: {} } } });`,
  );
  try {
    const list = await reg.autoRegister({ dir });
    assert.ok(list.includes('mockquant'), `expected auto-discovery, got ${JSON.stringify(list)}`);
    const p = reg.getProvider('mockquant');
    assert.equal(p.site, 'mockquant');
    assert.ok(p.METHODS.hello);
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});

test('autoRegister skips directories without a matching *_data_cli.js', async () => {
  const reg = await import(registryUrl + '?v=skip');
  reg._reset();
  const dir = mkdtempSync(path.join(tmpdir(), 'ds-test-skip-'));
  mkdirSync(path.join(dir, 'noentry'), { recursive: true });
  try {
    const list = await reg.autoRegister({ dir });
    assert.deepEqual(list, [], `expected empty, got ${JSON.stringify(list)}`);
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});

test('CLI --help exits 0 and prints usage', () => {
  const out = execFileSync('node', [cliPath, '--help'], {
    cwd: repoNodeApiDir,
    encoding: 'utf8',
  });
  assert.ok(out.includes('unified data source CLI'), out);
  assert.ok(out.includes('--list-sources'));
});

test('CLI --list-sources returns JSON sources array', () => {
  const out = execFileSync('node', [cliPath, '--list-sources'], {
    cwd: repoNodeApiDir,
    encoding: 'utf8',
  });
  const obj = JSON.parse(out);
  assert.equal(obj.status, 'ok');
  assert.ok(Array.isArray(obj.sources));
});

test('CLI --source=<missing> exits non-zero with a clear error', () => {
  let stderr = '';
  let code = 0;
  try {
    execFileSync('node', [cliPath, '--source=does-not-exist', '--test'], {
      cwd: repoNodeApiDir,
      encoding: 'utf8',
      stdio: ['ignore', 'pipe', 'pipe'],
    });
  } catch (err) {
    stderr = err.stderr ? err.stderr.toString() : '';
    code = err.status;
  }
  assert.notEqual(code, 0, 'expected non-zero exit');
  assert.ok(stderr.includes('unknown site'), `expected 'unknown site' in stderr, got: ${stderr}`);
});
