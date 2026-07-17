#!/usr/bin/env node
/**
 * Fetch detailed stats for all 384 completed JQ#45671 backtests.
 * Saves results incrementally so we can resume if interrupted.
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(__dirname, '..', '..');

const { ensureAuth } = await import(path.join(ROOT, 'node_api/common_auth/auto-login.js'));
const { JoinQuantStrategyClient } = await import(
  path.join(ROOT, 'node_api/tests/joinquant_strategy/request/joinquant-strategy-client.js')
);

const OUT_DIR = __dirname;
const RESULTS_FILE = path.join(OUT_DIR, 'jq45671_stats.json');
const PROGRESS_FILE = path.join(OUT_DIR, 'jq45671_progress.json');

delete process.env.HTTPS_PROXY; delete process.env.HTTP_PROXY;
delete process.env.https_proxy; delete process.env.http_proxy;
delete process.env.ALL_PROXY; delete process.env.all_proxy;

function sleep(ms) { return new Promise(r => setTimeout(r, ms)); }

async function main() {
  console.log('===== Fetch JQ#45671 Backtest Stats =====\n');

  // Load backtests list
  const backtestsList = JSON.parse(fs.readFileSync(
    path.join(ROOT, 'jqtest/.api-harvest/backtests_list.json'), 'utf8'
  ));
  const allBts = backtestsList.allBacktests.filter(
    b => b.strategyId === '058e2fb14a8fb22d19b0592c081d4653' && b.status === '2'
  );
  console.log(`Total completed backtests: ${allBts.length}`);

  // Resume previous progress if available
  let results = {};
  let completedIds = new Set();
  if (fs.existsSync(RESULTS_FILE)) {
    try {
      results = JSON.parse(fs.readFileSync(RESULTS_FILE, 'utf8'));
      completedIds = new Set(Object.keys(results));
      console.log(`Loaded ${completedIds.size} previously fetched results`);
    } catch (e) {
      console.log('Error loading previous results, starting fresh');
      results = {};
    }
  }

  // Filter to those not yet fetched
  const toFetch = allBts.filter(bt => !completedIds.has(bt.id));
  console.log(`Remaining to fetch: ${toFetch.length}\n`);

  if (toFetch.length === 0) {
    console.log('All backtests already fetched!');
    return results;
  }

  // Auth
  await ensureAuth('joinquant', { method: 'all' });
  const sessionData = JSON.parse(fs.readFileSync(
    path.join(ROOT, 'node_api/.sessions/joinquant.json'), 'utf8'
  ));
  const client = new JoinQuantStrategyClient({ sessionPayload: sessionData });

  // Fetch with progress saving
  let success = 0;
  let fail = 0;
  const startTime = Date.now();

  for (let i = 0; i < toFetch.length; i++) {
    const bt = toFetch[i];
    const name = (bt.backtestName || bt.name || '').slice(0, 45).padEnd(47);
    const pct = ((completedIds.size + i) / allBts.length * 100).toFixed(1);

    process.stdout.write(`  [${pct}% ${i+1}/${toFetch.length}] ${name}`);

    try {
      const stats = await client.getBacktestStats(bt.id, {});
      if (stats && (stats.status == 0 || stats.status === '0') && stats.data) {
        results[bt.id] = {
          id: bt.id,
          backtestName: bt.backtestName || bt.name || '',
          startDate: bt.startDate || '',
          endDate: bt.endDate || '',
          createdAt: bt.createdAt || '',
          annualAlgoReturn: stats.data.annual_algo_return,
          algorithmReturn: stats.data.algorithm_return,
          sharpe: stats.data.sharpe,
          maxDrawdown: stats.data.max_drawdown,
          alpha: stats.data.alpha,
          beta: stats.data.beta,
          winRatio: stats.data.win_ratio,
          tradingDays: stats.data.trading_days,
          sortino: stats.data.sortino,
          benchmarkReturn: stats.data.benchmark_return,
          algorithmVolatility: stats.data.algorithm_volatility,
          profitLossRatio: stats.data.profit_loss_ratio,
        };
        success++;

        const ar = (stats.data.annual_algo_return * 100).toFixed(1);
        process.stdout.write(` ✅ ${ar}%\n`);
      } else {
        fail++;
        process.stdout.write(` ⚠️ status=${stats.status}\n`);
      }
    } catch (err) {
      fail++;
      process.stdout.write(` ❌ ${err.message.slice(0, 60)}\n`);
    }

    // Save progress every 10 items
    if ((i + 1) % 10 === 0 || i === toFetch.length - 1) {
      fs.writeFileSync(RESULTS_FILE, JSON.stringify(results, null, 2));
      fs.writeFileSync(PROGRESS_FILE, JSON.stringify({
        total: allBts.length,
        fetched: completedIds.size + i + 1,
        success,
        fail,
        elapsedMs: Date.now() - startTime,
      }, null, 2));
    }

    // Rate limit: 200ms delay (SecureHttpClient handles 10 req/min internally)
    await sleep(200);
  }

  const elapsed = ((Date.now() - startTime) / 1000 / 60).toFixed(1);
  console.log(`\n✅ Done: ${success} success, ${fail} failed in ${elapsed} min`);
  console.log(`📄 Results: ${RESULTS_FILE}`);

  fs.writeFileSync(RESULTS_FILE, JSON.stringify(results, null, 2));
  return results;
}

const r = await main();
if (r && Object.keys(r).length > 0) {
  // Quick summary
  const vals = Object.values(r);
  const annRets = vals.map(v => v.annualAlgoReturn).filter(v => v != null);
  const shrapes = vals.map(v => v.sharpe).filter(v => v != null);
  const dds = vals.map(v => v.maxDrawdown).filter(v => v != null);

  if (annRets.length > 0) {
    const avgAr = annRets.reduce((a, b) => a + b, 0) / annRets.length;
    const medAr = annRets.sort((a, b) => a - b)[Math.floor(annRets.length / 2)];
    const pos = annRets.filter(v => v > 0).length;
    const neg = annRets.filter(v => v < 0).length;
    const maxAr = Math.max(...annRets);
    const minAr = Math.min(...annRets);
    console.log(`\n📊 Quick stats (${annRets.length} backtests):`);
    console.log(`  Annual return: avg=${(avgAr*100).toFixed(1)}%  med=${(medAr*100).toFixed(1)}%`);
    console.log(`  Range: ${(minAr*100).toFixed(1)}% ~ ${(maxAr*100).toFixed(1)}%`);
    console.log(`  Positive: ${pos} (${(pos/annRets.length*100).toFixed(1)}%)  Negative: ${neg}`);
    if (shrapes.length > 0) {
      const avgSh = shrapes.reduce((a, b) => a + b, 0) / shrapes.length;
      const maxSh = Math.max(...shrapes);
      console.log(`  Sharpe: avg=${avgSh.toFixed(2)}  max=${maxSh.toFixed(2)}`);
    }
    if (dds.length > 0) {
      const avgDD = dds.reduce((a, b) => a + b, 0) / dds.length;
      const maxDD = Math.max(...dds);
      console.log(`  Max Drawdown: avg=${(avgDD*100).toFixed(1)}%  max=${(maxDD*100).toFixed(1)}%`);
    }
  }
  process.exit(0);
} else {
  console.log('No results to report');
  process.exit(1);
}
