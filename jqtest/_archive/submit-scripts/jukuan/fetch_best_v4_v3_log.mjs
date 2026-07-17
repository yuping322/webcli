import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'url';
import { ensureJoinQuantSession } from '../../node_api/examples/joinquant_strategy/request/ensure-session.js';
import { JoinQuantStrategyClient } from '../../node_api/examples/joinquant_strategy/request/joinquant-strategy-client.js';
const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ID_MAP = JSON.parse(fs.readFileSync(path.join(__dirname, '.algorithm_ids.json'), 'utf8'));
const algo = ID_MAP['jukuan_best_v4_12factors'];
const btId = '5da8b3566c1822c8cb143c1a323b9054';
const client = new JoinQuantStrategyClient();
await ensureJoinQuantSession({ headed: false, headless: true });
const ctx = await client.getStrategyContext(algo.algorithmId);
const r = await client.getLog(btId, ctx);
const arr = r?.data?.logArr || [];
console.log(`log lines: ${arr.length}`);
fs.writeFileSync(path.join(__dirname, '.best_v4_v3_log.json'), JSON.stringify(arr, null, 2));
const types = {};
for (const l of arr) {
  const m = l.match(/ (\w+) +- /);
  if (m) types[m[1]] = (types[m[1]]||0) + 1;
}
console.log('level counts:', types);
// Show all unique log messages (deduped by content)
const seen = new Set();
for (const l of arr) {
  // extract message after level
  const mm = l.match(/- \w+ +- (.+)$/);
  if (mm) {
    const msg = mm[1].substring(0, 80);
    if (!seen.has(msg)) {
      seen.add(msg);
      console.log('UNIQ:', l.substring(0, 200));
    }
  }
}
