#!/usr/bin/env node
// Fetch logs for all 6 fixed backtests
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'url';
import { ensureJoinQuantSession } from '../../node_api/examples/joinquant_strategy/request/ensure-session.js';
import { JoinQuantStrategyClient } from '../../node_api/examples/joinquant_strategy/request/joinquant-strategy-client.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = __dirname;
const ID_MAP = JSON.parse(fs.readFileSync(path.join(ROOT, '.algorithm_ids.json'), 'utf8'));
const SUBMITTED = JSON.parse(fs.readFileSync(path.join(ROOT, '.fixed_submitted.json'), 'utf8'));
const sleep = (ms) => new Promise(r => setTimeout(r, ms));

async function main() {
  await ensureJoinQuantSession({ headed: false, headless: true });
  const client = new JoinQuantStrategyClient();
  const allLogs = {};
  for (const item of SUBMITTED) {
    if (item.error) continue;
    const algo = ID_MAP[item.name];
    if (!algo) continue;
    try {
      const ctx = await client.getStrategyContext(algo.algorithmId);
      const log = await client.getLog(item.backtestId, 0);
      const arr = log?.data?.logArr || [];
      allLogs[item.name] = { backtestId: item.backtestId, state: log?.data?.state, total: arr.length, arr };
      console.log(`${item.name}: state=${log?.data?.state} lines=${arr.length}`);
      await sleep(1500);
    } catch (e) {
      console.log(`${item.name}: log err ${e.message.slice(0,80)}`);
    }
  }
  fs.writeFileSync(path.join(ROOT, '.fixed_logs.json'), JSON.stringify(allLogs, null, 2));
  console.log('Saved .fixed_logs.json');
  // Print issues for each
  for (const [name, data] of Object.entries(allLogs)) {
    const issues = data.arr.filter(l =>
      l.includes('ERROR') || l.includes('Traceback') || l.includes('选股为空') ||
      l.includes('composite scores: 0/') || l.includes('持仓 0') ||
      l.includes('有效股票不足') || l.includes('过滤后不足') || l.includes('0 stocks scored') ||
      l.includes('stocks scored') || l.includes('sector_map'));
    console.log(`\n--- ${name} (${data.total} lines, ${issues.length} issues) ---`);
    const seen = new Set();
    for (const l of issues.slice(0, 12)) {
      const k = l.slice(0, 250);
      if (seen.has(k)) continue;
      seen.add(k);
      console.log('  >>> ' + l.slice(0, 300));
    }
  }
}
main().catch(e => { console.error(e); process.exit(1); });
