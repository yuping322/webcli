#!/usr/bin/env node
// Try getLog API to see strategy execution logs
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'url';
import { ensureJoinQuantSession } from '../../node_api/examples/joinquant_strategy/request/ensure-session.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ID_MAP = JSON.parse(fs.readFileSync(path.join(__dirname, '.algorithm_ids.json'), 'utf8'));
const V3 = JSON.parse(fs.readFileSync(path.join(__dirname, '.v3_submitted.json'), 'utf8'));

async function main() {
  const { joinquantSession } = await import('../../node_api/common_auth/joinquant-session.js').catch(() => ({}));
  const s = await ensureJoinQuantSession({ headed: false, headless: true });
  console.log('Session:', typeof s, Object.keys(s || {}));
  // Try the getBacktestLog method
  const { JoinQuantStrategyClient } = await import('../../node_api/examples/joinquant_strategy/request/joinquant-strategy-client.js');
  const client = new JoinQuantStrategyClient();
  console.log('Client methods:', Object.getOwnPropertyNames(Object.getPrototypeOf(client)));
  for (const item of V3.slice(0, 1)) {
    const algo = ID_MAP[item.name];
    const ctx = await client.getStrategyContext(algo.algorithmId);
    console.log('Context keys:', Object.keys(ctx || {}));
    // Try getLog
    try {
      const r = await client.getLog?.(item.backtestId, ctx) || 
                await client.getBacktestLog?.(item.backtestId, ctx);
      console.log('Log result:', JSON.stringify(r, null, 2).substring(0, 3000));
    } catch (e) {
      console.log('getLog err:', e.message);
    }
  }
}
main().catch(e => { console.error(e); process.exit(1); });
