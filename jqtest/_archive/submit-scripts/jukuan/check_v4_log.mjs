#!/usr/bin/env node
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'url';
import { ensureJoinQuantSession } from '../../node_api/examples/joinquant_strategy/request/ensure-session.js';
import { JoinQuantStrategyClient } from '../../node_api/examples/joinquant_strategy/request/joinquant-strategy-client.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ID_MAP = JSON.parse(fs.readFileSync(path.join(__dirname, '.algorithm_ids.json'), 'utf8'));

// Check v4 b_group backtest (6079ddbb83f5)
async function main() {
  await ensureJoinQuantSession({ headed: false, headless: true });
  const client = new JoinQuantStrategyClient();
  
  const checks = [
    { name: 'jukuan_b_group_fundamental', btId: '6079ddbb83f5506d532b898ed205d805' },
    { name: 'jukuan_csi1000_lowvol_stable', btId: '3b87f929f521890cdf9fb1665d1e4451' },
  ];
  
  for (const c of checks) {
    const algo = ID_MAP[c.name];
    const ctx = await client.getStrategyContext(algo.algorithmId);
    const r = await client.getLog(c.btId, ctx);
    const logs = r?.data?.logArr || [];
    console.log(`\n=== ${c.name} (${c.btId.substring(0,12)}) state=${r?.data?.state} logs=${logs.length} ===`);
    // Show unique log patterns
    const seen = new Set();
    for (const l of logs) {
      let s = String(l);
      s = s.replace(/\d{6}\.[A-Z]{4}/g, 'XXXXXX.XXXX');
      s = s.substring(0, 250);
      // Skip JQ internal warnings
      if (s.includes('jqcore') || s.includes('jqdata') || s.includes('jqboson')) continue;
      if (s.includes('positions 中不存在')) continue;
      // Get a unique signature
      const sig = s.split(' - ').slice(0, 3).join(' - ');
      if (seen.has(sig)) continue;
      seen.add(sig);
      console.log(' ', s);
    }
  }
}
main().catch(e => { console.error(e); process.exit(1); });
