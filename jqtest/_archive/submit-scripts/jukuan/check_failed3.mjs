#!/usr/bin/env node
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'url';
import { ensureJoinQuantSession } from '../../node_api/examples/joinquant_strategy/request/ensure-session.js';
import { JoinQuantStrategyClient } from '../../node_api/examples/joinquant_strategy/request/joinquant-strategy-client.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ID_MAP = JSON.parse(fs.readFileSync(path.join(__dirname, '.algorithm_ids.json'), 'utf8'));
const targets = [
  { name: 'jukuan_sw6_vp_sector', btId: 'a941a73f388932e30a48f11ab9b69a9b' },
  { name: 'jukuan_best_v4_12factors', btId: 'fbaaaeda6a4b50ddf00348b7ac49ba88' },
];
const client = new JoinQuantStrategyClient();
await ensureJoinQuantSession({ headed: false, headless: true });
for (const t of targets) {
  const algo = ID_MAP[t.name];
  const ctx = await client.getStrategyContext(algo.algorithmId);
  const r = await client.getLog(t.btId, ctx);
  const state = r?.data?.state;
  const logs = r?.data?.logArr || [];
  console.log(`\n=== ${t.name} state=${state} logs=${logs.length} ===`);
  // Find any error/traceback
  const errs = [];
  for (let i = 0; i < logs.length; i++) {
    const s = String(logs[i]);
    if (s.includes('Traceback (most recent call last)')) {
      let blk = [s];
      for (let j = i + 1; j < logs.length && j < i + 25; j++) {
        const s2 = String(logs[j]);
        if (s2.startsWith(' ') || s2.includes('Error:') || s2.includes('Exception')) {
          blk.push(s2);
          if (s2.includes('Error:') || s2.includes('Exception')) break;
        } else if (s2.trim() === '') continue;
        else break;
      }
      errs.push(blk.join('\n'));
    }
  }
  const seen = new Set();
  for (const e of errs) {
    const sig = e.substring(0, 200);
    if (seen.has(sig)) continue;
    seen.add(sig);
    console.log('--- Traceback ---\n' + e + '\n');
  }
  if (errs.length === 0) {
    // Show first 5 interesting lines + last 10
    const interesting = logs.filter(l => {
      const s = String(l);
      return !s.includes('jqcore') && !s.includes('jqdata') && !s.includes('jqboson') &&
             !s.includes('Loading') && !s.startsWith('GET ') &&
             !s.includes('positions 中不存在');
    });
    console.log('--- First 5 interesting ---');
    for (const l of interesting.slice(0, 5)) console.log('  ' + String(l).substring(0, 350));
    console.log('--- Last 10 ---');
    for (const l of interesting.slice(-10)) console.log('  ' + String(l).substring(0, 350));
  }
}
