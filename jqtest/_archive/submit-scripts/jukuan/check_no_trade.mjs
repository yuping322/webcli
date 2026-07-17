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
  // best_v4: 8114ee4bdee58a51d19d3b35e2c78408, wq6: 61f5d16a3b5d81e1bc886234852bccb1
  const targets = [
    { name: 'jukuan_best_v4_12factors', btId: '8114ee4bdee58a51d19d3b35e2c78408' },
    { name: 'jukuan_wq6_csi2000_k30', btId: '61f5d16a3b5d81e1bc886234852bccb1' },
  ];
  for (const t of targets) {
    const algo = ID_MAP[t.name];
    const ctx = await client.getStrategyContext(algo.algorithmId);
    const r = await client.getLog(t.btId, ctx);
    const logs = r?.data?.logArr || [];
    console.log(`\n=== ${t.name} (${t.btId.substring(0,12)}) state=${r?.data?.state} logs=${logs.length} ===`);
    // Show unique log patterns (skip jqcore, positions warning, rules)
    const seen = new Set();
    let shown = 0;
    for (const l of logs) {
      let s = String(l);
      if (s.includes('jqcore') || s.includes('jqdata') || s.includes('jqboson')) continue;
      if (s.includes('positions 中不存在')) continue;
      if (s.startsWith('GET ') || s.startsWith('◇') || s.startsWith('🔍') || s.startsWith('✅') || s.startsWith('🔌')) continue;
      if (s.includes('User Agreement')) continue;
      if (s.includes('Rule:') || s.includes('RuleHint')) continue;
      if (s.includes('Error') || s.includes('error') || s.includes('失败') || s.includes('Traceback') || s.includes('Trace') || s.includes('Exception') || s.includes('选股') || s.includes('空') || s.includes('filter') || s.includes(' 0 ') || s.includes('买入') || s.includes('卖出')) {
        if (shown < 30) {
          console.log('  ' + s.substring(0, 400));
          shown++;
        }
      }
    }
    if (shown === 0) {
      // No interesting logs - show last 20
      console.log('--- Last 20 logs ---');
      const filtered = logs.filter(l => {
        const s = String(l);
        return !s.includes('jqcore') && !s.includes('jqdata') && !s.includes('jqboson') &&
               !s.startsWith('GET ') && !s.includes('positions 中不存在') && !s.includes('Rule') &&
               !s.startsWith('◇') && !s.startsWith('🔍') && !s.startsWith('✅') && !s.startsWith('🔌');
      });
      for (const l of filtered.slice(-20)) console.log('  ' + String(l).substring(0, 400));
    }
  }
}
main().catch(e => { console.error(e); process.exit(1); });
