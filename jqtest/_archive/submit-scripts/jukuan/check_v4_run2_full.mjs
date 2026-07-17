#!/usr/bin/env node
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'url';
import { ensureJoinQuantSession } from '../../node_api/examples/joinquant_strategy/request/ensure-session.js';
import { JoinQuantStrategyClient } from '../../node_api/examples/joinquant_strategy/request/joinquant-strategy-client.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ID_MAP = JSON.parse(fs.readFileSync(path.join(__dirname, '.algorithm_ids.json'), 'utf8'));
const V4_RUN2 = JSON.parse(fs.readFileSync(path.join(__dirname, '.v4_submitted.json'), 'utf8'));

async function main() {
  await ensureJoinQuantSession({ headed: false, headless: true });
  const client = new JoinQuantStrategyClient();
  for (const item of V4_RUN2) {
    const algo = ID_MAP[item.name];
    if (!algo) continue;
    try {
      const ctx = await client.getStrategyContext(algo.algorithmId);
      const r = await client.getLog(item.backtestId, ctx);
      const state = r?.data?.state;
      const logs = r?.data?.logArr || [];
      console.log(`\n=== ${item.name} state=${state} ===`);
      // Find Traceback blocks
      const errs = [];
      for (let i = 0; i < logs.length; i++) {
        const s = String(logs[i]);
        if (s.includes('Traceback (most recent call last)')) {
          // Get from this line until next non-indented
          let blk = [s];
          for (let j = i + 1; j < logs.length && j < i + 30; j++) {
            const s2 = String(logs[j]);
            if (s2.startsWith(' ') || s2.startsWith('\t') || s2.includes('Error:') || s2.includes('Exception')) {
              blk.push(s2);
              if (s2.includes('Error:') || s2.includes('Exception')) break;
            } else if (s2.trim() === '') {
              continue;
            } else {
              break;
            }
          }
          errs.push(blk.join('\n'));
        }
      }
      // Dedup
      const seen = new Set();
      for (const e of errs) {
        // Sig: first 200 chars
        const sig = e.substring(0, 200);
        if (seen.has(sig)) continue;
        seen.add(sig);
        console.log(`--- Traceback ---\n${e}\n`);
      }
      if (errs.length === 0 && state === '3') {
        // No traceback, show last 30 lines
        console.log('--- Last 20 lines ---');
        for (const l of logs.slice(-20)) console.log(String(l).substring(0, 400));
      }
    } catch (e) {
      console.log(`${item.name}: ERROR ${e.message}`);
    }
  }
}
main().catch(e => { console.error(e); process.exit(1); });
