import fs from 'node:fs';
import { ensureJoinQuantSession } from '/Users/fengzhi/Downloads/git/webcli/node_api/examples/joinquant_strategy/request/ensure-session.js';
import { JoinQuantStrategyClient } from '/Users/fengzhi/Downloads/git/webcli/node_api/examples/joinquant_strategy/request/joinquant-strategy-client.js';

const BTS = [
  { name: 'alpha_zoo_top3', algo: 'a5a01bc2d49eb955f01e901123392aab', btId: '082165f2f1fe3a3b26b3b6e912f20a60' },
  { name: 'moneyflow_atr_davol', algo: '3021f7c80f03ef9b966d2cbbf7dc6768', btId: '9185e376876d437b2ab84942dc15641c' },
  { name: 'final_alpha_v7', algo: '663456cbbc4fd3059c4d6bdb9f84897a', btId: 'd399c272161fd3c1d41636504483bef4' },
  { name: 'north_smart_money', algo: '7a929c59b782d7daf48fcff08708d5ff', btId: '7d83772856df0a5dcda0fed989f61837' },
];

await ensureJoinQuantSession({ headed: false, headless: true });
const client = new JoinQuantStrategyClient();
const out = {};
for (const bt of BTS) {
  const ctx = await client.getStrategyContext(bt.algo);
  const x = await client.getBacktestResult(bt.btId, ctx);
  const state = String(x?.data?.state || '');
  const ov = x?.data?.result?.overallReturn?.value || [];
  const last = ov.length > 0 ? ov[ov.length-1] : 0;
  let peak = -Infinity, maxDD = 0;
  for (const v of ov) { peak = Math.max(peak, v); maxDD = Math.min(maxDD, v - peak); }
  let hasErr = false;
  try {
    const log = await client.getLog(bt.btId, ctx);
    hasErr = String(log).includes('ERROR');
  } catch {}
  out[bt.name] = { state, ovLast: last, maxDD, hasErr };
  console.log(`${bt.name}: st=${state} ov=${last}% dd=${maxDD}% err=${hasErr}`);
}
fs.writeFileSync('.diag_v3_results_final.json', JSON.stringify(out, null, 2));
