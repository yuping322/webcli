#!/usr/bin/env node
import fs from 'node:fs';
import path from 'node:path';
import { ensureJoinQuantSession } from './joinquant_strategy/request/ensure-session.js';
import { JoinQuantStrategyClient } from './joinquant_strategy/request/joinquant-strategy-client.js';
import { sleep } from './joinquant_strategy/utils/cli.js';
import { SESSION_FILE } from './joinquant_strategy/paths.js';

const STRATEGY_DIR = '/Users/fengzhi/Downloads/git/webcli/jqtest/jukuan';
const MAPPING_FILE = path.join(STRATEGY_DIR, '.algorithm_ids.json');
const RESULT_FILE = path.join(STRATEGY_DIR, '.sequential_results.json');

async function submitAndPoll(name, file, algorithmId) {
  const code = fs.readFileSync(path.join(STRATEGY_DIR, file), 'utf8');
  const session = JSON.parse(fs.readFileSync(SESSION_FILE, 'utf8'));
  const cookies = (session.cookies || []).map(c => `${c.name}=${c.value}`).join('; ');

  // Use native fetch directly (no proxy)
  const editRes = await fetch(`https://www.joinquant.com/algorithm/index/edit?algorithmId=${algorithmId}`, {
    headers: { 'Cookie': cookies }
  });
  const html = await editRes.text();
  const token = html.match(/window\.tokenData\s*=\s*{[\s\S]*?value:\s*['"]([^'"]+)['"]/)?.[1] ||
                html.match(/var\s+token\s*=\s*['"]([^'"]+)['"]/)?.[1] || '';
  const internalId = html.match(/name="algorithm\[algorithmId\]"\s+value="([^"]+)"/)?.[1] || algorithmId;
  const userId = html.match(/name="algorithm\[userId\]"\s+value="([^"]+)"/)?.[1] || '';
  const nameFromPage = html.match(/id="title-box".*?value="([^"]+)"/)?.[1] || name;

  console.log(`[${name}] Submitting via native fetch`);

  const body = new URLSearchParams();
  body.append('algorithm[algorithmId]', internalId);
  body.append('algorithm[userId]', userId);
  body.append('algorithm[name]', name);
  body.append('algorithm[code]', code);
  body.append('backtest[startTime]', '2026-03-20 00:00:00');
  body.append('backtest[endTime]', '2026-06-21 00:00:00');
  body.append('backtest[baseCapital]', '1000000');
  body.append('backtest[frequency]', 'day');
  body.append('backtest[pyVersion]', '3');
  body.append('backtest[type]', '1');
  body.append('ajax', '1');
  body.append('token', token);

  const buildRes = await fetch('https://www.joinquant.com/algorithm/index/build?ajax=1', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/x-www-form-urlencoded; charset=UTF-8',
      'Cookie': cookies,
      'User-Agent': 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36',
      'X-Requested-With': 'XMLHttpRequest',
    },
    body: body.toString()
  });

  const buildResult = JSON.parse(await buildRes.text());
  console.log(`[${name}] Response:`, JSON.stringify(buildResult).slice(0, 200));

  if (buildResult.status !== '0' && buildResult.status !== 0) {
    throw new Error(`Failed: ${JSON.stringify(buildResult)}`);
  }

  const data = buildResult.data;
  if (!data || (Array.isArray(data) && data.length === 0) || !data.backtestId) {
    // data might be [] initially, wait a bit and check the list
    console.log(`[${name}] data was ${JSON.stringify(data).slice(0, 100)}, checking list...`);
    await sleep(10000);
    // try listing backtests
    const listRes = await fetch(`https://www.joinquant.com/algorithm/backtest/list?algorithmId=${algorithmId}`, {
      headers: { 'Cookie': cookies }
    });
    const listHtml = await listRes.text();
    const ids = [...listHtml.matchAll(/_backtestId="([^"]+)"/g)].map(m => m[1]);
    console.log(`[${name}] Backtest IDs on list:`, ids);
    if (ids.length > 0) {
      // Use the most recent one
      const btId = ids[ids.length - 1];
      console.log(`[${name}] Using backtestId=${btId}`);
      return await pollBacktest(name, btId, cookies, token, null);
    }
    throw new Error(`No backtestId found in response: ${JSON.stringify(buildResult)}`);
  }

  const backtestId = Array.isArray(data) ? data[0]?.backtestId : data.backtestId;
  return await pollBacktest(name, backtestId, cookies, token, algorithmId);
}

async function pollBacktest(name, backtestId, cookies, token, algorithmId) {
  console.log(`[${name}] Polling backtestId=${backtestId}...`);
  const start = Date.now();
  const timeout = 900000;
  const pollInterval = 15000;

  while (Date.now() - start < timeout) {
    await sleep(pollInterval);
    const elapsed = Math.floor((Date.now() - start) / 1000);
    process.stdout.write(`[${elapsed}s] `);

    const body = new URLSearchParams();
    body.append('token', token);
    body.append('ajax', '1');
    const resultRes = await fetch(`https://www.joinquant.com/algorithm/backtest/result?backtestId=${backtestId}&offset=0&userRecordOffset=0&ajax=1`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/x-www-form-urlencoded; charset=UTF-8',
        'Cookie': cookies,
      },
      body: body.toString()
    });
    const result = JSON.parse(await resultRes.text());
    const state = result?.data?.state;
    process.stdout.write(`state=${state} `);

    if (state === '3') {
      process.stdout.write('\n');
      const summary = result?.data?.result?.summary || {};
      console.log(`[${name}] DONE! total_returns=${summary.total_returns}, sharpe=${summary.sharpe}`);
      return { name, status: 'done', summary };
    }
    if (state === '4') {
      process.stdout.write('\n');
      console.log(`[${name}] FAILED`);
      return { name, status: 'error', reason: 'state=4' };
    }
  }
  console.log(`\n[${name}] TIMEOUT`);
  return { name, status: 'timeout' };
}

async function main() {
  await ensureJoinQuantSession({ headed: false });
  const mapping = JSON.parse(fs.readFileSync(MAPPING_FILE, 'utf8'));
  const results = (() => { try { return JSON.parse(fs.readFileSync(RESULT_FILE, 'utf8')); } catch { return []; } })();
  const done = new Set(results.map(r => r.name));

  for (const [name, entry] of Object.entries(mapping)) {
    if (done.has(name)) continue;
    console.log(`\n${'='.repeat(60)}`);
    console.log(`[${name}] (${entry.file})`);
    console.log(`${'='.repeat(60)}`);
    try {
      const result = await submitAndPoll(name, entry.file, entry.algorithmId);
      results.push(result);
    } catch (e) {
      console.log(`[${name}] ERROR: ${e.message.slice(0, 200)}`);
      results.push({ name, status: 'error', reason: e.message.slice(0, 100) });
    }
    fs.writeFileSync(RESULT_FILE, JSON.stringify(results, null, 2));
  }

  console.log('\n\n=== FINAL RESULTS ===');
  for (const r of results) {
    console.log(`  ${r.name.padEnd(35)} ${r.status}`);
  }
}

main().catch(e => { console.error('Fatal:', e.message); process.exit(1); });
