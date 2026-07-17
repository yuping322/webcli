import fs from 'node:fs';
import { ensureJoinQuantSession } from '/Users/fengzhi/Downloads/git/webcli/node_api/examples/joinquant_strategy/request/ensure-session.js';
import { JoinQuantStrategyClient } from '/Users/fengzhi/Downloads/git/webcli/node_api/examples/joinquant_strategy/request/joinquant-strategy-client.js';

const SUB = JSON.parse(fs.readFileSync('.diag_v2_submitted_clean.json', 'utf8'));
await ensureJoinQuantSession({ headed: false, headless: true });
const client = new JoinQuantStrategyClient();
const out = {};
for (const r of SUB) {
  if (!r.backtestId) continue;
  const ctx = await client.getStrategyContext(r.algorithmId);
  const x = await client.getBacktestResult(r.backtestId, ctx);
  const d = x?.data?.result || {};
  const stats = {
    backtestId: r.backtestId,
    state: String(x?.data?.state || ''),
    overallReturn: d.overallReturn?.value || [],
    annualizedReturn: d.annualizedReturn?.value || [],
    maxDD: d.maxDD?.value || [],
    sharpe: d.sharpe?.value || [],
    volatility: d.volatility?.value || [],
    alpha: d.alpha?.value || [],
    beta: d.beta?.value || [],
    winRate: d.winRate?.value || [],
    buyCount: d.orders?.buy?.value?.length || 0,
    sellCount: d.orders?.sell?.value?.length || 0,
  };
  out[r.name] = stats;
  console.log(`\n${r.name}`);
  console.log(`  ov last: ${stats.overallReturn.at(-1)}`);
  console.log(`  ar last: ${stats.annualizedReturn.at(-1)}`);
  console.log(`  maxDD min: ${Math.min(...stats.maxDD)}`);
  console.log(`  sharpe last: ${stats.sharpe.at(-1)}`);
  console.log(`  vol last: ${stats.volatility.at(-1)}`);
  console.log(`  buy/sell: ${stats.buyCount}/${stats.sellCount}`);
}
fs.writeFileSync('.diag_v2_full_stats.json', JSON.stringify(out, null, 2));
console.log('\nSaved .diag_v2_full_stats.json');
