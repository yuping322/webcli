#!/usr/bin/env node
/**
 * Fast fetch of JQ#45671 backtest stats.
 * Uses native fetch() with session cookies to bypass rate limiter (~1 req/s).
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(__dirname, '..', '..');

const OUT_DIR = __dirname;
const RESULTS_FILE = path.join(OUT_DIR, 'jq45671_stats.json');
const PROGRESS_FILE = path.join(OUT_DIR, 'jq45671_progress.json');

delete process.env.HTTPS_PROXY; delete process.env.HTTP_PROXY;
delete process.env.https_proxy; delete process.env.http_proxy;
delete process.env.ALL_PROXY; delete process.env.all_proxy;

function sleep(ms) { return new Promise(r => setTimeout(r, ms)); }

// Build cookie string from session file
function buildCookieHeader() {
  const sessionFile = path.join(ROOT, 'node_api/.sessions/joinquant.json');
  const session = JSON.parse(fs.readFileSync(sessionFile, 'utf8'));
  const cookies = session.cookies || [];
  return cookies.map(c => `${c.name}=${c.value}`).join('; ');
}

// Fetch stats for a single backtest using native fetch
async function fetchStats(backtestId, cookieStr) {
  const url = `https://www.joinquant.com/algorithm/backtest/stats?backtestId=${backtestId}&ajax=1`;
  const body = new URLSearchParams();
  body.append('token', '');
  body.append('ajax', '1');

  const resp = await fetch(url, {
    method: 'POST',
    headers: {
      'User-Agent': 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/134.0.0.0 Safari/537.36',
      'Accept': 'application/json, text/javascript, */*; q=0.01',
      'Accept-Language': 'zh-CN,zh;q=0.9',
      'Content-Type': 'application/x-www-form-urlencoded; charset=UTF-8',
      'X-Requested-With': 'XMLHttpRequest',
      'Referer': `https://www.joinquant.com/algorithm/backtest/result?backtestId=${backtestId}`,
      'Cookie': cookieStr,
    },
    body: body.toString(),
  });
  return resp.json();
}

async function main() {
  console.log('===== Fast Fetch JQ#45671 Backtest Stats =====\n');

  // Load & filter backtests
  const backtestsList = JSON.parse(fs.readFileSync(
    path.join(ROOT, 'jqtest/.api-harvest/backtests_list.json'), 'utf8'
  ));
  const allBts = backtestsList.allBacktests.filter(
    b => b.strategyId === '058e2fb14a8fb22d19b0592c081d4653' && b.status === '2'
  );
  console.log(`Total completed backtests: ${allBts.length}`);

  // Load existing results
  let results = {};
  if (fs.existsSync(RESULTS_FILE)) {
    try {
      results = JSON.parse(fs.readFileSync(RESULTS_FILE, 'utf8'));
      console.log(`Loaded ${Object.keys(results).length} previously fetched results`);
    } catch (e) { /* ignore */ }
  }

  const completedIds = new Set(Object.keys(results));
  const toFetch = allBts.filter(bt => !completedIds.has(bt.id));
  console.log(`Already fetched: ${completedIds.size}, Remaining: ${toFetch.length}\n`);

  if (toFetch.length === 0) {
    console.log('All done!');
    return { results, allBts };
  }

  // Build cookie from session
  let cookieStr;
  try {
    cookieStr = buildCookieHeader();
  } catch (e) {
    // Need to auth first
    console.log('No valid session found. Running auth...');
    const { ensureAuth } = await import(path.join(ROOT, 'node_api/common_auth/auto-login.js'));
    await ensureAuth('joinquant', { method: 'all' });
    cookieStr = buildCookieHeader();
  }
  console.log(`Cookie: ${cookieStr.slice(0, 80)}...`);

  // Fetch with ~1s delay
  let success = 0;
  let fail = 0;
  let rateLimitHits = 0;
  const startTime = Date.now();

  for (let i = 0; i < toFetch.length; i++) {
    const bt = toFetch[i];
    const name = (bt.backtestName || bt.name || '').slice(0, 45).padEnd(47);
    const idx = completedIds.size + i + 1;
    const pct = (idx / allBts.length * 100).toFixed(1);

    process.stdout.write(`  [${pct}% ${idx}/${allBts.length}] ${name}`);

    try {
      const stats = await fetchStats(bt.id, cookieStr);
      await sleep(800); // ~1.25 req/s

      if (stats && (stats.status == 0 || stats.status === '0') && stats.data) {
        const d = stats.data;
        results[bt.id] = {
          id: bt.id,
          backtestName: bt.backtestName || bt.name || '',
          startDate: bt.startDate || '',
          endDate: bt.endDate || '',
          createdAt: bt.createdAt || '',
          annualAlgoReturn: d.annual_algo_return,
          algorithmReturn: d.algorithm_return,
          sharpe: d.sharpe,
          maxDrawdown: d.max_drawdown,
          alpha: d.alpha,
          beta: d.beta,
          winRatio: d.win_ratio,
          tradingDays: d.trading_days,
          sortino: d.sortino,
          benchmarkReturn: d.benchmark_return,
          algorithmVolatility: d.algorithm_volatility,
          profitLossRatio: d.profit_loss_ratio,
        };
        success++;
        process.stdout.write(` ✅ ${(d.annual_algo_return*100).toFixed(1)}%\n`);
      } else if (stats.code === 'rate_limit' || (stats.msg && stats.msg.includes('rate'))) {
        rateLimitHits++;
        process.stdout.write(` ⏳ rate-limit, retrying...\n`);
        // Wait longer and retry
        await sleep(5000);
        i--; // retry
        continue;
      } else {
        fail++;
        process.stdout.write(` ⚠️ status=${stats.status}, code=${stats.code}\n`);
      }
    } catch (err) {
      fail++;
      process.stdout.write(` ❌ ${err.message.slice(0, 70)}\n`);
    }

    // Save progress every 20 items
    if ((i + 1) % 20 === 0 || i === toFetch.length - 1 || (i + 1 + completedIds.size) % 20 === 0) {
      fs.writeFileSync(RESULTS_FILE, JSON.stringify(results, null, 2));
      fs.writeFileSync(PROGRESS_FILE, JSON.stringify({
        total: allBts.length,
        fetched: completedIds.size + i + 1,
        success, fail, rateLimitHits,
        elapsedMs: Date.now() - startTime,
      }, null, 2));
      // Also flush stdout
    }
  }

  const elapsed = ((Date.now() - startTime) / 1000).toFixed(0);
  console.log(`\n✅ Done: ${success} ok, ${fail} fail, ${rateLimitHits} rate-limit in ${elapsed}s`);
  console.log(`📄 Results: ${RESULTS_FILE}`);

  fs.writeFileSync(RESULTS_FILE, JSON.stringify(results, null, 2));
  return { results, allBts };
}

const { results } = await main();
const vals = Object.values(results);
const annRets = vals.map(v => v.annualAlgoReturn).filter(v => v != null);
const shrapes = vals.map(v => v.sharpe).filter(v => v != null);
const dds = vals.map(v => v.maxDrawdown).filter(v => v != null);

if (annRets.length > 0) {
  const avgAr = annRets.reduce((a,b)=>a+b,0)/annRets.length;
  const sortedAr = [...annRets].sort((a,b)=>a-b);
  const medAr = sortedAr[Math.floor(sortedAr.length/2)];
  const pos = annRets.filter(v=>v>0).length;
  const neg = annRets.filter(v=>v<0).length;
  console.log(`\n📊 Quick stats (${annRets.length} backtests):`);
  console.log(`  Annual return: avg=${(avgAr*100).toFixed(1)}% med=${(medAr*100).toFixed(1)}%`);
  console.log(`  Range: ${(sortedAr[0]*100).toFixed(1)}% ~ ${(sortedAr[sortedAr.length-1]*100).toFixed(1)}%`);
  console.log(`  Positive: ${pos} (${(pos/annRets.length*100).toFixed(1)}%)  Negative: ${neg} (${(neg/annRets.length*100).toFixed(1)}%)`);
  if (shrapes.length > 0) {
    const avgSh = shrapes.reduce((a,b)=>a+b,0)/shrapes.length;
    console.log(`  Sharpe: avg=${avgSh.toFixed(2)}  max=${Math.max(...shrapes).toFixed(2)}`);
  }
  if (dds.length > 0) {
    const avgDD = dds.reduce((a,b)=>a+b,0)/dds.length;
    console.log(`  Max DD: avg=${(avgDD*100).toFixed(1)}%  max=${(Math.max(...dds)*100).toFixed(1)}%`);
  }
}
process.exit(0);
