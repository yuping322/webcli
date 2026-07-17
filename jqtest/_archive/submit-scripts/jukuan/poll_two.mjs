import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'url';
import { ensureJoinQuantSession } from '../../node_api/examples/joinquant_strategy/request/ensure-session.js';
import { JoinQuantStrategyClient } from '../../node_api/examples/joinquant_strategy/request/joinquant-strategy-client.js';
const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ID_MAP = JSON.parse(fs.readFileSync(path.join(__dirname, '.algorithm_ids.json'), 'utf8'));
const submitted = JSON.parse(fs.readFileSync(path.join(__dirname, '.v4_2_submitted.json'), 'utf8'));
const client = new JoinQuantStrategyClient();
await ensureJoinQuantSession({ headed: false, headless: true });
for (const item of submitted) {
  const algo = ID_MAP[item.name];
  const ctx = await client.getStrategyContext(algo.algorithmId);
  const r = await client.getBacktestResult(item.backtestId, ctx);
  const state = String(r?.data?.state || '');
  const rd = r?.data?.result || {};
  const ov = rd.overallReturn?.value || [];
  const nz = ov.filter(v => v !== 0).length;
  const last = ov[ov.length-1] || 0;
  const buyCount = rd.orders?.buy?.value?.length || 0;
  const sellCount = rd.orders?.sell?.value?.length || 0;
  console.log(`${item.name}: state=${state} count=${ov.length} ovNonZero=${nz} ovLast=${last.toFixed(2)}% trades=${buyCount}/${sellCount} btId=${item.backtestId.substring(0,12)}`);
}
