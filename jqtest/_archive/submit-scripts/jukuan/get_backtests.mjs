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
  for (const [name, info] of Object.entries(ID_MAP)) {
    try {
      const ctx = await client.getStrategyContext(info.algorithmId);
      const list = await client.getBacktests(info.algorithmId, ctx);
      // Find recent backtests (last 5)
      const bt = list?.data || list || [];
      if (Array.isArray(bt)) {
        const recent = bt.slice(-5).map(b => ({ id: b.id || b.backtestId, start: b.startTime, end: b.endTime, state: b.state }));
        console.log(`${name}:`, JSON.stringify(recent));
      } else {
        console.log(`${name}: response type`, typeof bt, Object.keys(bt || {}));
      }
    } catch (e) {
      console.log(`${name}: ERROR ${e.message}`);
    }
  }
}
main().catch(e => { console.error(e); process.exit(1); });
