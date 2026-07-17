import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'url';
import { ensureJoinQuantSession } from '../../node_api/examples/joinquant_strategy/request/ensure-session.js';
import { JoinQuantStrategyClient } from '../../node_api/examples/joinquant_strategy/request/joinquant-strategy-client.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const V2 = JSON.parse(fs.readFileSync(path.join(__dirname, '.v2_submitted.json'), 'utf8'));
const OLD = JSON.parse(fs.readFileSync(path.join(__dirname, '.fixed_submitted.json'), 'utf8'));
const ID_MAP = JSON.parse(fs.readFileSync(path.join(__dirname, '.algorithm_ids.json'), 'utf8'));
const sleep = (ms) => new Promise(r => setTimeout(r, ms));

async function main() {
  await ensureJoinQuantSession({ headed: false, headless: true });
  const client = new JoinQuantStrategyClient();
  const items = [
    ...V2.filter(v => v.backtestId),
    ...OLD.filter(o => o.backtestId),
  ];
  const out = {};
  for (const item of items) {
    const algo = ID_MAP[item.name];
    if (!algo) continue;
    try {
      const ctx = await client.getStrategyContext(algo.algorithmId);
      const log = await client.getLog(item.backtestId, 0);
      const data = log?.data || {};
      const logArr = data.logArr || [];
      out[item.name] = {
        backtestId: item.backtestId,
        state: data.state,
        total: logArr.length,
        first3: logArr.slice(0, 3),
        last5: logArr.slice(-5),
      };
      console.log(`${item.name}: state=${data.state} total=${logArr.length}`);
      for (const l of logArr.slice(-3)) console.log(`  ${String(l).slice(0,200)}`);
    } catch (e) {
      console.log(`${item.name}: ERR ${e.message.slice(0,80)}`);
    }
    await sleep(500);
  }
  fs.writeFileSync(path.join(__dirname, '.v2_logs.json'), JSON.stringify(out, null, 2));
}
main().catch(e => { console.error(e); process.exit(1); });
