const fs = require('fs');
const { ensureJoinQuantSession } = require('./node_api/joinquant_strategy/request/ensure-session.js');
const { JoinQuantStrategyClient } = require('./node_api/joinquant_strategy/request/joinquant-strategy-client.js');

async function main() {
  await ensureJoinQuantSession({});
  const client = new JoinQuantStrategyClient();
  const statePath = 'jqtest/.batch-state.json';
  const resultsPath = 'jqtest/.batch-results.ndjson';
  const state = JSON.parse(fs.readFileSync(statePath, 'utf8'));
  const running = { ...(state.running || {}) };
  let changed = false;

  for (const [key, info] of Object.entries(running)) {
    if (!info.backtestId || !info.algorithmId) {
      console.log(`${key}: NO backtestId/algorithmId, removing`);
      delete state.running[key];
      changed = true;
      continue;
    }
    try {
      const ctx = await client.getStrategyContext(info.algorithmId);
      const result = await client.getBacktestResult(info.backtestId, ctx);
      const s = parseInt(result.data?.state);
      const count = parseInt(result.data?.result?.count ?? 0);

      if (s === 2 && count > 0) {
        // Done with trades — get stats
        const stats = await client.getBacktestStats(info.backtestId, ctx);
        const d = stats?.data || {};
        const metrics = {
          annual_return: d.annual_return,
          annual_algo_return: d.annual_algo_return,
          sharpe: d.sharpe,
          max_drawdown: d.max_drawdown,
          algorithm_return: d.algorithm_return,
          benchmark_return: d.benchmark_return,
          win_ratio: d.win_ratio,
          trading_days: d.trading_days,
        };
        const annReturn = metrics.annual_return ?? metrics.annual_algo_return ?? metrics.algorithm_return ?? null;
        console.log(`${key}: DONE state=2 trades=${count} annual=${annReturn!==null?(annReturn*100).toFixed(2)+"%":"?"} sharpe=${metrics.sharpe??"?"}`);
        state.completed[key] = { status: 'done', ...metrics, version: info.version, time: new Date().toISOString() };
        delete state.running[key];
        changed = true;
        fs.appendFileSync(resultsPath, JSON.stringify({ type: 'result', key, name: info.name, version: info.version, backtestId: info.backtestId, ...metrics, time: new Date().toISOString() }) + '\n');
      } else if (s === 2 && count === 0) {
        console.log(`${key}: NO_TRADES state=2 trades=0`);
        state.completed[key] = { status: 'no-trades', backtestId: info.backtestId, time: new Date().toISOString() };
        delete state.running[key];
        changed = true;
      } else if (s === 3) {
        console.log(`${key}: COMPLETED_WITH_ERROR state=3 trades=${count}`);
        state.completed[key] = { status: 'completed-error', backtestId: info.backtestId, state: s, trades: count, time: new Date().toISOString() };
        delete state.running[key];
        changed = true;
      } else if (s === -1) {
        console.log(`${key}: FAILED state=-1`);
        state.completed[key] = { status: 'failed', backtestId: info.backtestId, time: new Date().toISOString() };
        delete state.running[key];
        changed = true;
      } else if (s === 0) {
        console.log(`${key}: QUEUED state=0`);
        // Keep in running
      } else if (s === 1) {
        console.log(`${key}: RUNNING state=1`);
        // Keep in running
      } else {
        console.log(`${key}: UNKNOWN state=${s} trades=${count}`);
        // Keep in running, might still finish
      }
    } catch(e) {
      console.log(`${key}: ERROR ${e.message.slice(0,80)}`);
    }
    await new Promise(r => setTimeout(r, 2000));
  }

  if (changed) {
    fs.writeFileSync(statePath, JSON.stringify(state, null, 2));
    console.log('\nState file saved');
  }

  console.log(`\nFinal: ${Object.keys(state.completed).length} completed, ${Object.keys(state.running).length} running`);
}
main().catch(e => console.error(e.message));
