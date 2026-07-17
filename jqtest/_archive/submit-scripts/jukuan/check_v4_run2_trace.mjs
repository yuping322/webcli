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
      console.log(`\n=== ${item.name} state=${state} btId=${item.backtestId.substring(0,12)} ===`);
      // Find any error / traceback / exception
      const errLines = [];
      let inTrace = false;
      for (let i = 0; i < logs.length; i++) {
        const s = String(logs[i]);
        if (s.includes('Traceback') || s.includes('Error:') || s.includes('TRACEBACK') ||
            s.includes('Exception') || s.includes('TypeError') || s.includes('ValueError') ||
            s.includes('AttributeError') || s.includes('KeyError') || s.includes('NameError') ||
            s.includes('IndentationError') || s.includes('SyntaxError')) {
          inTrace = true;
        }
        if (inTrace) {
          errLines.push(s);
          if (s.trim() === '' && errLines.length > 5) inTrace = false;
        }
      }
      // Also show ERROR / WARNING logs
      const errMsgs = logs.filter(l => {
        const s = String(l);
        return s.includes(' - ERROR - ') || s.includes(' - WARNING - ');
      });
      if (errLines.length > 0) {
        console.log(`  --- Traceback/Error (${errLines.length} lines) ---`);
        for (const l of errLines.slice(0, 40)) console.log(`  ${l.substring(0, 300)}`);
      } else if (errMsgs.length > 0) {
        console.log(`  --- Error/Warning (${errMsgs.length} lines) ---`);
        for (const l of errMsgs.slice(0, 20)) console.log(`  ${l.substring(0, 300)}`);
      } else {
        // Show last 5 logs
        console.log(`  --- Last 5 logs ---`);
        for (const l of logs.slice(-5)) console.log(`  ${String(l).substring(0, 250)}`);
      }
    } catch (e) {
      console.log(`${item.name}: ERROR ${e.message}`);
    }
  }
}
main().catch(e => { console.error(e); process.exit(1); });
