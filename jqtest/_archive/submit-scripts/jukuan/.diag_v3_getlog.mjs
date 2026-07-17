import fs from 'node:fs';
import { ensureJoinQuantSession } from '/Users/fengzhi/Downloads/git/webcli/node_api/examples/joinquant_strategy/request/ensure-session.js';
import { JoinQuantStrategyClient } from '/Users/fengzhi/Downloads/git/webcli/node_api/examples/joinquant_strategy/request/joinquant-strategy-client.js';

const SUB = JSON.parse(fs.readFileSync('.diag_v3_submitted.json', 'utf8'));
await ensureJoinQuantSession({ headed: false, headless: true });
const client = new JoinQuantStrategyClient();
const out = {};
for (const r of SUB) {
  if (!r.backtestId) continue;
  try {
    const ctx = await client.getStrategyContext(r.algorithmId);
    const log = await client.getLog(r.backtestId, ctx);
    const logStr = typeof log === 'string' ? log : JSON.stringify(log);
    out[r.name] = { backtestId: r.backtestId, log: logStr.substring(0, 5000) };
    console.log(`\n=== ${r.name.substring(25)} ===`);
    console.log(logStr.substring(0, 4000));
  } catch (e) {
    out[r.name] = { backtestId: r.backtestId, error: String(e).substring(0,200) };
    console.log(`${r.name}: ERROR ${String(e).substring(0,100)}`);
  }
}
fs.writeFileSync('.diag_v3_logs.json', JSON.stringify(out, null, 2));
