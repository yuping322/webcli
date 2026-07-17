#!/usr/bin/env node
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'url';
import { ensureJoinQuantSession } from '../../node_api/examples/joinquant_strategy/request/ensure-session.js';
import { JoinQuantStrategyClient } from '../../node_api/examples/joinquant_strategy/request/joinquant-strategy-client.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ID_MAP = JSON.parse(fs.readFileSync(path.join(__dirname, '.algorithm_ids.json'), 'utf8'));

const algo = ID_MAP['jukuan_wq6_csi2000_k30'];
const filepath = path.join(__dirname, algo.file);
const code = fs.readFileSync(filepath, 'utf8');
await ensureJoinQuantSession({ headed: false, headless: true });
const client = new JoinQuantStrategyClient();
const ctx = await client.getStrategyContext(algo.algorithmId);
const r = await client.runBacktest(algo.algorithmId, code, {
  startTime: '2026-03-20',
  endTime: '2026-06-21',
  baseCapital: '1000000',
  frequency: 'day',
}, ctx);
const backtestId = r?.backtestId || r?.data?.backtestId || r?.data?.id || r?.id;
console.log(`jukuan_wq6_csi2000_k30: SUBMITTED backtestId=${backtestId}`);
// Append to v4_submitted.json
const out = path.join(__dirname, '.v4_submitted.json');
const arr = JSON.parse(fs.readFileSync(out, 'utf8'));
const idx = arr.findIndex(x => x.name === 'jukuan_wq6_csi2000_k30');
const entry = { name: 'jukuan_wq6_csi2000_k30', file: algo.file, algorithmId: algo.algorithmId, backtestId, submittedAt: new Date().toISOString(), startTime: '2026-03-20', endTime: '2026-06-21', capital: '1000000' };
if (idx >= 0) arr[idx] = entry; else arr.push(entry);
fs.writeFileSync(out, JSON.stringify(arr, null, 2));
