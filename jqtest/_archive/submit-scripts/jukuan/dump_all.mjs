#!/usr/bin/env node
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'url';
import { ensureJoinQuantSession } from '../../node_api/examples/joinquant_strategy/request/ensure-session.js';
import { JoinQuantStrategyClient } from '../../node_api/examples/joinquant_strategy/request/joinquant-strategy-client.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ID_MAP = JSON.parse(fs.readFileSync(path.join(__dirname, '.algorithm_ids.json'), 'utf8'));

async function main() {
  await ensureJoinQuantSession({ headed: false, headless: true });
  const client = new JoinQuantStrategyClient();
  const targets = [
    { name: 'jukuan_best_v4_12factors', btId: '8114ee4bdee58a51d19d3b35e2c78408' },
    { name: 'jukuan_wq6_csi2000_k30', btId: '61f5d16a3b5d81e1bc886234852bccb1' },
  ];
  for (const t of targets) {
    const algo = ID_MAP[t.name];
    const ctx = await client.getStrategyContext(algo.algorithmId);
    const r = await client.getLog(t.btId, ctx);
    const logs = r?.data?.logArr || [];
    console.log(`\n=== ${t.name} state=${r?.data?.state} logs=${logs.length} ===`);
    for (const l of logs) {
      const s = String(l);
      if (s.includes('jqcore') || s.includes('jqdata') || s.includes('jqboson')) continue;
      if (s.startsWith('GET ') || s.startsWith('◇') || s.startsWith('🔍') || s.startsWith('✅') || s.startsWith('🔌')) continue;
      console.log(s.substring(0, 400));
    }
  }
}
main().catch(e => { console.error(e); process.exit(1); });
