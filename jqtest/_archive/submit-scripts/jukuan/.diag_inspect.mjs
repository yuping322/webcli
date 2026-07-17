import fs from 'node:fs';
import { ensureJoinQuantSession } from '/Users/fengzhi/Downloads/git/webcli/node_api/examples/joinquant_strategy/request/ensure-session.js';
import { JoinQuantStrategyClient } from '/Users/fengzhi/Downloads/git/webcli/node_api/examples/joinquant_strategy/request/joinquant-strategy-client.js';

const SUB = JSON.parse(fs.readFileSync('.diag_v2_submitted.json', 'utf8'));
await ensureJoinQuantSession({ headed: false, headless: true });
const client = new JoinQuantStrategyClient();
// Try moneyflow (was working before)
const r = SUB.find(x => x.name === 'jukuan_moneyflow_atr_davol_csi1000');
console.log('using:', r.name, r.backtestId);
const ctx = await client.getStrategyContext(r.algorithmId);
const x = await client.getBacktestResult(r.backtestId, ctx);
console.log('keys:', Object.keys(x?.data?.result || {}));
const rd = x.data.result;
for (const k of ['overallReturn','annualizedReturn','maxDD','sharpe','volatility','alpha','beta','winRate','maxDrawdown']) {
  const v = rd[k];
  if (v && Array.isArray(v.value)) {
    console.log(`${k}: type=${typeof v.value}, len=${v.value.length}, first=${JSON.stringify(v.value[0])}, last=${JSON.stringify(v.value.at(-1))}`);
  } else if (v) {
    console.log(`${k}: no .value field, raw=${JSON.stringify(v).substring(0,200)}`);
  } else {
    console.log(`${k}: missing`);
  }
}
