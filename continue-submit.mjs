/**
 * Continue submitting remaining backtests.
 * Handles JQ 2-slot limit: submit sequentially, wait when slots full.
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { ensureJoinQuantSession } from './node_api/joinquant_strategy/request/ensure-session.js';
import { JoinQuantStrategyClient } from './node_api/joinquant_strategy/request/joinquant-strategy-client.js';
import { sleep } from './node_api/joinquant_strategy/utils/cli.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));

async function main() {
  const cfgPath = path.join(__dirname, 'jqtest/batch-config.json');
  const stateFile = path.join(__dirname, 'jqtest/.batch-state.json');
  const resultsFile = path.join(__dirname, 'jqtest/.batch-results.ndjson');

  const cfg = JSON.parse(fs.readFileSync(cfgPath, 'utf8'));
  const def = cfg.defaults || {};
  const start = def.start || '2023-01-01';
  const end = def.end || '2025-12-31';
  const defaultCapital = def.capital || '1000000';
  const frequency = def.freq || 'day';
  const runDir = cfg.run_dir;

  let state = JSON.parse(fs.readFileSync(stateFile, 'utf8'));

  // Build pending list
  const pending = [];
  for (const s of cfg.strategies) {
    if (!s.algorithmId) continue;
    for (const ver of s.versions) {
      const key = `${s.name}__${ver}`;
      if (state.completed[key] || state.running[key]) continue;
      const fileMap = { strategy: 'strategy.py', v2: 'v2.py', v3: 'v3.py' };
      const fileName = fileMap[ver] || `${ver}.py`;
      const filePath = path.join(runDir, s.name, fileName);
      if (!fs.existsSync(filePath)) continue;
      pending.push({ key, name: s.name, version: ver, file: filePath, algorithmId: s.algorithmId, capital: s.capital || defaultCapital });
    }
  }

  console.log(`Pending: ${pending.length}`);
  if (pending.length === 0) { console.log('Nothing to submit'); return; }

  await ensureJoinQuantSession({});
  const client = new JoinQuantStrategyClient();

  // Check how many running backtests on JQ currently
  let concurrencyOk = true;
  const checkRunning = async () => {
    const newState = JSON.parse(fs.readFileSync(stateFile, 'utf8'));
    return Object.keys(newState.running || {}).length;
  };

  const submitOne = async (t) => {
    // Wait until concurrency slot available
    let waitCount = 0;
    while (true) {
      const running = await checkRunning();
      if (running < 2) break;
      waitCount++;
      if (waitCount === 1) process.stdout.write('  (waiting for JQ slot...)');
      await sleep(30000);
    }
    if (waitCount > 0) console.log('');

    const code = fs.readFileSync(t.file, 'utf8');
    const ctx = await client.getStrategyContext(t.algorithmId);
    await client.saveStrategy(t.algorithmId, `${t.name}_${t.version}`, code, ctx);
    return client.runBacktest(t.algorithmId, code, { startTime: start, endTime: end, baseCapital: t.capital, frequency }, ctx);
  };

  let done = 0, failed = 0;
  for (let i = 0; i < pending.length; i++) {
    const t = pending[i];
    process.stdout.write(`[${i+1}/${pending.length}] ${t.name} ${t.version}... `);

    let success = false;
    for (let retry = 0; retry < 5; retry++) {
      try {
        const buildResult = await submitOne(t);
        const backtestId = buildResult.backtestId;
        state.running[t.key] = { ...t, backtestId, submittedAt: Date.now() };
        fs.writeFileSync(stateFile, JSON.stringify(state, null, 2));
        fs.appendFileSync(resultsFile, JSON.stringify({ type: 'submit', key: t.key, name: t.name, version: t.version, algorithmId: t.algorithmId, backtestId, time: new Date().toISOString() }) + '\n');
        console.log(`✓ bt=${backtestId.slice(0,12)}`);
        done++;
        success = true;
        break;
      } catch (err) {
        const msg = err.message || '';
        if (msg.includes('50001') || msg.includes('并行')) {
          const wait = Math.min(60, 15 * (retry + 1));
          console.log(`(retry ${retry+1}/5: ${msg.slice(0,35)} wait ${wait}s)`);
          await sleep(wait * 1000);
        } else {
          console.log(`✗ ${msg.slice(0,50)}`);
          state.completed[t.key] = { status: 'submit-error', error: msg, time: new Date().toISOString() };
          fs.writeFileSync(stateFile, JSON.stringify(state, null, 2));
          failed++;
          success = true;
          break;
        }
      }
    }
    if (!success) {
      console.log(`✗ FAILED after retries`);
      state.completed[t.key] = { status: 'submit-error', error: 'Max retries', time: new Date().toISOString() };
      fs.writeFileSync(stateFile, JSON.stringify(state, null, 2));
      failed++;
    }

    await sleep(8000); // delay between submits
  }

  const final = JSON.parse(fs.readFileSync(stateFile, 'utf8'));
  console.log(`\nDone: ${done}, Failed: ${failed}, Running: ${Object.keys(final.running).length}`);
}
main().catch(e => { console.error(e.message); process.exit(1); });
