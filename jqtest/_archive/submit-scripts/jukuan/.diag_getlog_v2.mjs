#!/usr/bin/env node
import fs from 'node:fs';
import path from 'node:path';
import { ensureJoinQuantSession } from '/Users/fengzhi/Downloads/git/webcli/node_api/examples/joinquant_strategy/request/ensure-session.js';
import { JoinQuantStrategyClient } from '/Users/fengzhi/Downloads/git/webcli/node_api/examples/joinquant_strategy/request/joinquant-strategy-client.js';

const ROOT = '/Users/fengzhi/Downloads/git/webcli/jqtest/jukuan';
const SUB = JSON.parse(fs.readFileSync(path.join(ROOT, '.diag_v2_submitted.json'), 'utf8'));

await ensureJoinQuantSession({ headed: false, headless: true });
const client = new JoinQuantStrategyClient();
const out = {};
for (const r of SUB) {
  if (!r.backtestId) continue;
  try {
    const ctx = await client.getStrategyContext(r.algorithmId);
    const log = await client.getLog(r.backtestId, ctx);
    out[r.name] = { backtestId: r.backtestId, log: typeof log === 'string' ? log : JSON.stringify(log).substring(0,3000) };
    console.log(`\n========== ${r.name} (${r.backtestId.substring(0,12)}) ==========`);
    const logStr = typeof log === 'string' ? log : JSON.stringify(log);
    console.log(logStr.substring(0, 2500));
  } catch (e) {
    out[r.name] = { backtestId: r.backtestId, error: String(e).substring(0,200) };
    console.log(`${r.name}: ERROR ${String(e).substring(0,100)}`);
  }
}
fs.writeFileSync(path.join(ROOT, '.diag_v2_logs.json'), JSON.stringify(out, null, 2));
console.log('\nSaved .diag_v2_logs.json');
