import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'url';
import { ensureJoinQuantSession } from '../../node_api/examples/joinquant_strategy/request/ensure-session.js';
import { JoinQuantStrategyClient } from '../../node_api/examples/joinquant_strategy/request/joinquant-strategy-client.js';
const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ID_MAP = JSON.parse(fs.readFileSync(path.join(__dirname, '.algorithm_ids.json'), 'utf8'));
const algo = ID_MAP['jukuan_best_v4_12factors'];
const btId = '5b38e61d123eda93f212cd69fc26fe14';
const client = new JoinQuantStrategyClient();
await ensureJoinQuantSession({ headed: false, headless: true });
const ctx = await client.getStrategyContext(algo.algorithmId);
const r = await client.getLog(btId, ctx);
const arr = r?.data?.logArr || [];
console.log(`log lines: ${arr.length}`);
fs.writeFileSync(path.join(__dirname, '.best_v4_v5_log.json'), JSON.stringify(arr, null, 2));
for (const l of arr) {
  if (l.includes('过滤') || l.includes('调仓') || l.includes('ERROR') || l.includes('错误') || l.includes('完成') || l.includes('失败') || l.includes('买') || l.includes('卖') || l.includes('持仓') || l.includes('选股')) {
    console.log(l);
  }
}
