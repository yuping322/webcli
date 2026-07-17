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
  const r = await client.getLog(item.backtestId, ctx);
  const state = r?.data?.state;
  const logs = r?.data?.logArr || [];
  console.log(`\n=== ${item.name} state=${state} logs=${logs.length} ===`);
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
    const sig = e.substring(0, 250);
    if (seen.has(sig)) continue;
    seen.add(sig);
    console.log('--- Traceback ---\n' + e + '\n');
  }
  if (errs.length === 0) {
    const interesting = logs.filter(l => {
      const s = String(l);
      return !s.includes('jqcore') && !s.includes('jqdata') && !s.includes('jqboson') &&
             !s.includes('Loading') && !s.startsWith('GET ') &&
             !s.includes('positions 中不存在');
    });
    console.log('--- First 8 interesting ---');
    for (const l of interesting.slice(0, 8)) console.log('  ' + String(l).substring(0, 350));
    console.log('--- Last 8 ---');
    for (const l of interesting.slice(-8)) console.log('  ' + String(l).substring(0, 350));
  }
}
