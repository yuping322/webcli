import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'url';
import { ensureJoinQuantSession } from '../../node_api/examples/joinquant_strategy/request/ensure-session.js';
import { JoinQuantStrategyClient } from '../../node_api/examples/joinquant_strategy/request/joinquant-strategy-client.js';
const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ID_MAP = JSON.parse(fs.readFileSync(path.join(__dirname, '.algorithm_ids.json'), 'utf8'));
const sleep = (ms) => new Promise(r => setTimeout(r, ms));
const algo = ID_MAP['jukuan_best_v4_12factors'];
const code = fs.readFileSync(path.join(__dirname, algo.file), 'utf8');
await ensureJoinQuantSession({ headed: false, headless: true });
const client = new JoinQuantStrategyClient();
const ctx = await client.getStrategyContext(algo.algorithmId);
const r = await client.runBacktest(algo.algorithmId, code, {
  startTime: '2026-03-20', endTime: '2026-06-21', baseCapital: '1000000', frequency: 'day',
}, ctx);
const btId = r?.backtestId || r?.data?.backtestId || r?.data?.id || r?.id;
console.log(`SUBMITTED btId=${btId}`);
const out = path.join(__dirname, '.best_v4_v3_submitted.json');
fs.writeFileSync(out, JSON.stringify([{ name: 'jukuan_best_v4_12factors', file: algo.file, algorithmId: algo.algorithmId, backtestId: btId, submittedAt: new Date().toISOString() }], null, 2));
console.log(`Saved to ${out}`);
