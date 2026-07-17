/**
 * Aggressive submit: keep trying to submit any pending task.
 * When JQ slots are full, poll until one frees up, then immediately submit.
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { ensureJoinQuantSession } from './node_api/joinquant_strategy/request/ensure-session.js';
import { JoinQuantStrategyClient } from './node_api/joinquant_strategy/request/joinquant-strategy-client.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const stateFile = path.join(__dirname, 'jqtest/.batch-state.json');
const resultsFile = path.join(__dirname, 'jqtest/.batch-results.ndjson');
const cfgPath = path.join(__dirname, 'jqtest/batch-config.json');

async function main() {
  const cfg = JSON.parse(fs.readFileSync(cfgPath, 'utf8'));
  const def = cfg.defaults || {};
  const start = def.start || '2023-01-01';
  const end = def.end || '2025-12-31';
  const defaultCapital = def.capital || '1000000';
  const frequency = def.freq || 'day';

  await ensureJoinQuantSession({});
  const client = new JoinQuantStrategyClient();
  let state = JSON.parse(fs.readFileSync(stateFile, 'utf8'));

  // Rebuild pending list fresh each time based on state
  const getPending = () => {
    const fresh = JSON.parse(fs.readFileSync(stateFile, 'utf8'));
    const pending = [];
    for (const s of cfg.strategies) {
      if (!s.algorithmId) continue;
      for (const ver of s.versions) {
        const key = `${s.name}__${ver}`;
        if (fresh.completed[key] || fresh.running[key]) continue;
        const fileMap = { strategy: 'strategy.py', v2: 'v2.py', v3: 'v3.py' };
        const fileName = fileMap[ver] || `${ver}.py`;
        const filePath = path.join(cfg.run_dir, s.name, fileName);
        if (!fs.existsSync(filePath)) continue;
        pending.push({ key, name: s.name, version: ver, file: filePath, algorithmId: s.algorithmId, capital: s.capital || defaultCapital });
      }
    }
    return pending;
  };

  let remaining = getPending();
  console.log(`Total pending: ${remaining.length}`);
  
  let submitted = 0;
  let cycleCount = 0;

  while (remaining.length > 0) {
    cycleCount++;
    state = JSON.parse(fs.readFileSync(stateFile, 'utf8'));
    const runningCount = Object.keys(state.running || {}).length;
    
    // Poll running tasks to check completion
    if (runningCount >= 2) {
      if (cycleCount % 3 === 0) {
        process.stdout.write(`\n[${new Date().toISOString().slice(11,19)}] ${runningCount} running, checking for completion... `);
        for (const [key, info] of Object.entries(state.running || {})) {
          try {
            const ctx = await client.getStrategyContext(info.algorithmId);
            const result = await client.getBacktestResult(info.backtestId, ctx);
            const s = parseInt(result.data?.state);
            if (s === 2 || s === 3 || s === -1) {
              const count = result.data?.result?.count ?? 0;
              console.log(`\n  ${key}: state=${s} trades=${count} `);
              if (s === 2 && count > 0) {
                const stats = await client.getBacktestStats(info.backtestId, ctx);
                const d = stats?.data || {};
                state.completed[key] = { status: 'done', annual_return: d.annual_return, annual_algo_return: d.annual_algo_return, sharpe: d.sharpe, max_drawdown: d.max_drawdown, version: info.version, time: new Date().toISOString() };
                console.log(`  -> DONE annual=${(d.annual_return??d.annual_algo_return??0)*100}%`);
              } else {
                state.completed[key] = { status: s === 3 ? 'completed-error' : 'failed', backtestId: info.backtestId, time: new Date().toISOString() };
              }
              delete state.running[key];
              fs.writeFileSync(stateFile, JSON.stringify(state, null, 2));
            }
          } catch {}
          await new Promise(r => setTimeout(r, 2000));
        }
      }
      await new Promise(r => setTimeout(r, 15000));
      remaining = getPending();
      continue;
    }

    // Try to submit next pending
    const t = remaining[0];
    process.stdout.write(`[${submitted+1}/?] ${t.name} ${t.version}... `);

    try {
      const code = fs.readFileSync(t.file, 'utf8');
      const ctx = await client.getStrategyContext(t.algorithmId);
      await client.saveStrategy(t.algorithmId, `${t.name}_${t.version}`, code, ctx);
      const buildResult = await client.runBacktest(t.algorithmId, code, { startTime: start, endTime: end, baseCapital: t.capital, frequency }, ctx);
      const backtestId = buildResult.backtestId;
      
      state.running[t.key] = { ...t, backtestId, submittedAt: Date.now() };
      fs.writeFileSync(stateFile, JSON.stringify(state, null, 2));
      fs.appendFileSync(resultsFile, JSON.stringify({ type: 'submit', key: t.key, name: t.name, version: t.version, algorithmId: t.algorithmId, backtestId, time: new Date().toISOString() }) + '\n');
      console.log(`✓ bt=${backtestId.slice(0,10)}`);
      submitted++;
      await new Promise(r => setTimeout(r, 10000));
    } catch (err) {
      const msg = err.message || '';
      if (msg.includes('50001') || msg.includes('并行')) {
        console.log(`(wait: ${msg.slice(0,30)})`);
        await new Promise(r => setTimeout(r, 30000));
      } else {
        console.log(`✗ ${msg.slice(0,50)}`);
        state.completed[t.key] = { status: 'submit-error', error: msg, time: new Date().toISOString() };
        fs.writeFileSync(stateFile, JSON.stringify(state, null, 2));
      }
    }

    remaining = getPending();
    if (remaining.length === 0) break;
  }

  console.log(`\nDone! Submitted: ${submitted}, Final running: ${Object.keys(JSON.parse(fs.readFileSync(stateFile,'utf8')).running||{}).length}`);
}
main().catch(e => console.error(e.message));
