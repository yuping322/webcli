import fs from 'node:fs';
import path from 'node:path';
import { ensureJoinQuantSession } from '/Users/fengzhi/Downloads/git/webcli/node_api/examples/joinquant_strategy/request/ensure-session.js';
import { JoinQuantStrategyClient } from '/Users/fengzhi/Downloads/git/webcli/node_api/examples/joinquant_strategy/request/joinquant-strategy-client.js';

const ROOT = '/Users/fengzhi/Downloads/git/webcli/jqtest';
const sleep = (ms) => new Promise(r => setTimeout(r, ms));

const submitted = JSON.parse(fs.readFileSync(path.join(ROOT, '.submitted_all_final.json'), 'utf8')).filter(x => x.backtestId);
console.log(`Polling ${submitted.length} backtests (correct format, no /100 divisor)...`);

await ensureJoinQuantSession({ headed: false, headless: true });
const client = new JoinQuantStrategyClient();

const allResults = [];
const codeCache = {};

for (const item of submitted) {
  process.stderr.write(`[poll] ${item.name} (${item.backtestId})... `);
  try {
    if (!codeCache[item.algorithmId]) {
      codeCache[item.algorithmId] = await client.getStrategyContext(item.algorithmId);
    }
    const ctx = codeCache[item.algorithmId];
    const r = await client.getBacktestResult(item.backtestId, ctx);
    const data = r?.data ?? r;
    const state = String(data?.state ?? '?');
    const result = data?.result ?? {};
    const overallRet = result?.overallReturn?.value ?? [];
    const trades = result?.count ?? 0;
    
    // CORRECT: JQ returns % as-is (e.g. 15.0 = 15%), no /100 division
    const pct = overallRet.length > 0 ? overallRet[overallRet.length - 1].toFixed(2) + '%' : null;
    
    // Also get benchmark return for comparison
    const bmRet = result?.benchmarkReturn?.value ?? [];
    const bmPct = bmRet.length > 0 ? bmRet[bmRet.length - 1].toFixed(2) + '%' : null;
    
    const record = {
      name: item.name,
      algorithmId: item.algorithmId,
      backtestId: item.backtestId,
      state: state,
      algoReturnPct: pct,
      benchmarkReturnPct: bmPct,
      tradeCount: trades,
    };
    allResults.push(record);
    process.stderr.write(`state=${state} ret=${pct} bm=${bmPct} trades=${trades}\n`);
  } catch (e) {
    process.stderr.write(`ERR ${e.message.substring(0,80)}\n`);
    allResults.push({ name: item.name, backtestId: item.backtestId, error: e.message.substring(0,80) });
  }
  await sleep(1500);
}

fs.writeFileSync(path.join(ROOT, '.poll_all_final_results.json'), JSON.stringify(allResults, null, 2));
console.log(`\nDone. Saved ${allResults.length} results to .poll_all_final_results.json`);
