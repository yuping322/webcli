#!/usr/bin/env node

/**
 * fetch_all_backtests.mjs
 *
 * Fetches ALL backtests from JoinQuant platform using the existing API client,
 * merges all data, and outputs a comprehensive table.
 *
 * Usage: node jqtest/fetch_all_backtests.mjs
 */

import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(__dirname, '..');

const { ensureAuth } = await import(
  path.join(ROOT, 'node_api/common_auth/auto-login.js')
);
const { JoinQuantStrategyClient } = await import(
  path.join(ROOT, 'node_api/tests/joinquant_strategy/request/joinquant-strategy-client.js')
);

function pct(v) {
  if (v == null || isNaN(v) || v === 'N/A' || v === '') return 'N/A';
  return `${(Number(v) * 100).toFixed(2)}%`;
}
function num(v, d = 2) {
  if (v == null || isNaN(v) || v === 'N/A' || v === '') return 'N/A';
  return Number(v).toFixed(d);
}

function computeScore(stats) {
  const ann = Number(stats.annualizedReturns || stats.annual_algo_return || 0);
  const sharpe = Number(stats.sharpe || 0);
  const dd = Math.abs(Number(stats.maxDrawdown || stats.max_drawdown || 0));
  const sharpeFactor = Math.min(Math.max(sharpe / 1.5, 0.5), 2.0);
  const ddFactor = Math.min(Math.max(1 - dd, 0.3), 1.0);
  return ann * sharpeFactor * ddFactor;
}

function normalizeBacktest(strategy, bt) {
  return {
    strategyId: strategy.id,
    strategyName: strategy.name,
    backtestId: bt.backtestId || bt.id,
    id: bt.backtestId || bt.id,
    backtestName: bt.backtestName || bt.name || '',
    name: bt.backtestName || bt.name || '',
    status: bt.status,
    startDate: bt.startDate || '',
    endDate: bt.endDate || '',
    createdAt: bt.createdAt || '',
  };
}

async function main() {
  const outDir = path.resolve(ROOT, 'jqtest/.api-harvest');
  fs.mkdirSync(outDir, { recursive: true });

  console.log('=== JoinQuant 全量回测采集 ===\n');

  // Step 1: Get session
  console.log('[1/4] 获取 JoinQuant 会话...');
  await ensureAuth('joinquant', { method: 'all' });
  const sessionData = JSON.parse(fs.readFileSync(
    path.resolve(ROOT, 'node_api/.sessions/joinquant.json'), 'utf8'
  ));
  const client = new JoinQuantStrategyClient({ sessionPayload: sessionData });
  const rpm = Number(process.env.JQ_FETCH_RPM || 60);
  if (client.secureClient?.rateLimiter && Number.isFinite(rpm) && rpm > 0) {
    client.secureClient.maxRequestsPerMinute = rpm;
    client.secureClient.rateLimiter.maxRequestsPerMinute = rpm;
    client.secureClient.rateLimiter.minInterval = 60000 / rpm;
    console.log(`  Fetch rate: ${rpm} req/min\n`);
  }
  console.log(`  Session 有效, ${sessionData.cookies.length} 个 Cookie\n`);

  let strategies;
  const allBacktests = [];
  const seenBacktestIds = new Set();
  const listPath = path.join(outDir, 'backtests_list.json');

  if (process.env.JQ_USE_BACKTEST_LIST_CACHE === '1' && fs.existsSync(listPath)) {
    console.log('[2/4] 读取回测列表缓存...');
    const cachedList = JSON.parse(fs.readFileSync(listPath, 'utf8'));
    strategies = cachedList.strategies || [];
    for (const bt of cachedList.allBacktests || []) {
      const id = bt.backtestId || bt.id;
      if (!id || seenBacktestIds.has(id)) continue;
      seenBacktestIds.add(id);
      allBacktests.push(bt);
    }
    console.log(`  策略: ${strategies.length} | 回测: ${allBacktests.length}`);
  } else {
    // Step 2: List all strategies
    console.log('[2/4] 拉取策略列表...');
    try {
      strategies = await client.listStrategies();
      console.log(`  共 ${strategies.length} 个策略`);
    } catch (err) {
      console.error(`  失败: ${err.message}`);
      process.exit(1);
    }

    for (const s of strategies) {
      console.log(`    ${s.id.slice(0,12)}  ${s.name.slice(0,50)}`);
    }

    // Step 3: List all backtests for each strategy
    console.log('\n[3/4] 拉取回测列表...');

    for (let i = 0; i < strategies.length; i++) {
      const s = strategies[i];
      process.stdout.write(`  [${i+1}/${strategies.length}] ${(s.name||'').slice(0,30).padEnd(32)} `);
      try {
        const bts = await client.getBacktests(s.id);
        let added = 0;
        for (const bt of bts) {
          if (seenBacktestIds.has(bt.id)) continue;
          seenBacktestIds.add(bt.id);
          allBacktests.push(normalizeBacktest(s, bt));
          added++;
        }
        process.stdout.write(`${bts.length} 条 (新增 ${added})\n`);
      } catch (err) {
        process.stdout.write(`失败: ${err.message}\n`);
      }
      await new Promise(r => setTimeout(r, 500));
    }

    console.log(`\n  总计: ${allBacktests.length} 条回测记录`);
    fs.writeFileSync(listPath, JSON.stringify({
      generatedAt: new Date().toISOString(),
      strategies: strategies.map(s => ({ id: s.id, name: s.name })),
      allBacktests,
    }, null, 2));
    console.log(`  回测列表缓存: ${listPath}`);
  }

  // Step 4: Fetch stats for completed (status=2)
  console.log('\n[4/4] 获取已完成回测数据...');
  const completed = [];
  const skipped = [];
  const partialPath = path.join(outDir, 'all_backtests.partial.json');
  const cachedById = new Map();
  for (const cachePath of [path.join(outDir, 'all_backtests.json'), partialPath]) {
    if (!fs.existsSync(cachePath)) continue;
    try {
      const cached = JSON.parse(fs.readFileSync(cachePath, 'utf8'));
      for (const row of cached.completed || []) {
        if (row.backtestId) cachedById.set(row.backtestId, row);
      }
    } catch {
      // Ignore broken partial files; the next successful checkpoint will replace them.
    }
  }

  const toFetch = allBacktests.filter(b => b.status === '2');
  const notDone = allBacktests.filter(b => b.status !== '2');
  console.log(`  已完成: ${toFetch.length} / 未完成: ${notDone.length}`);

  let summaryStats = { success: 0, error: 0, empty: 0 };

  for (let i = 0; i < toFetch.length; i++) {
    const bt = toFetch[i];
    const btName = bt.backtestName || bt.name || '';
    process.stdout.write(`  [${i+1}/${toFetch.length}] ${(btName||'?').slice(0,30).padEnd(32)} `);
    if (cachedById.has(bt.backtestId || bt.id)) {
      completed.push(cachedById.get(bt.backtestId || bt.id));
      summaryStats.success++;
      process.stdout.write(`cached\n`);
      continue;
    }
    try {
      const stats = await client.getBacktestStats(bt.backtestId || bt.id, {});
      if (stats && (stats.status == 0 || stats.status === '0') && stats.data && stats.data.annual_algo_return != null) {
        const d = stats.data;
        completed.push({
          strategyName: bt.strategyName,
          backtestName: btName,
          createdAt: bt.createdAt || '',
          backtestId: bt.backtestId || bt.id,
          url: `https://www.joinquant.com/algorithm/backtest?backtestId=${bt.backtestId || bt.id}`,
          startDate: bt.startDate || '',
          endDate: bt.endDate || '',
          totalReturns: d.algorithm_return,
          annualizedReturns: d.annual_algo_return,
          sharpe: d.sharpe,
          maxDrawdown: d.max_drawdown,
          alpha: d.alpha,
          beta: d.beta,
          winRate: d.win_ratio,
          tradingDays: d.trading_days,
          benchmarkReturn: d.benchmark_return,
          sortino: d.sortino,
          informationRatio: d.information_ratio,
          volatility: d.algorithm_volatility,
          score: computeScore(d),
        });
        summaryStats.success++;
        const annStr = d.annual_algo_return != null ? `${(d.annual_algo_return*100).toFixed(2)}%` : 'N/A';
        process.stdout.write(`✓ ${annStr}\n`);
      } else {
        summaryStats.empty++;
        process.stdout.write(`空\n`);
      }
    } catch (err) {
      summaryStats.error++;
      process.stdout.write(`✗ ${err.message.slice(0,40)}\n`);
    }
    if (i % 25 === 24 || i === toFetch.length - 1) {
      fs.writeFileSync(partialPath, JSON.stringify({
        generatedAt: new Date().toISOString(),
        stats: {
          totalStrategies: strategies.length,
          totalBacktests: allBacktests.length,
          completed: completed.length,
          skipped: skipped.length + notDone.length,
        },
        strategies: strategies.map(s => ({ id: s.id, name: s.name })),
        completed,
        skipped: [...notDone.map(b => ({ ...b, reason: 'status_' + b.status })), ...skipped],
      }, null, 2));
      console.log(`  checkpoint: ${completed.length} saved`);
    }
    await new Promise(r => setTimeout(r, 300));
  }

  // Sort
  completed.sort((a, b) => b.score - a.score);

  console.log(`\n  采集完成: ${summaryStats.success} 成功, ${summaryStats.empty} 空, ${summaryStats.error} 错误`);
  console.log(`  总计完成的回测: ${completed.length}`);

  // ===== OUTPUT: Full JSON =====
  const jsonPath = path.join(outDir, 'all_backtests.json');
  fs.writeFileSync(jsonPath, JSON.stringify({
    generatedAt: new Date().toISOString(),
    stats: {
      totalStrategies: strategies.length,
      totalBacktests: allBacktests.length,
      completed: completed.length,
      skipped: skipped.length + notDone.length,
    },
    strategies: strategies.map(s => ({ id: s.id, name: s.name })),
    completed,
    skipped: [...notDone.map(b => ({ ...b, reason: 'status_' + b.status })), ...skipped],
  }, null, 2));
  console.log(`\nJSON: ${jsonPath}`);

  // ===== OUTPUT: Merged Markdown =====
  const mdPath = path.join(outDir, 'merged_results.md');
  const lines = [];

  lines.push('# JoinQuant 全部回测数据汇总');
  lines.push('');
  lines.push(`> 生成时间: ${new Date().toISOString()}`);
  lines.push(`> 策略数: ${strategies.length} | 回测总数: ${allBacktests.length} | 已完成(有数据): ${completed.length} | 跳过/未完成: ${notDone.length + skipped.length}`);
  lines.push('');

  // ── Summary stats ──
  lines.push('## 概览');
  lines.push('');
  const posRet = completed.filter(r => r.annualizedReturns > 0).length;
  const zeroRet = completed.filter(r => r.annualizedReturns == 0).length;
  const negRet = completed.filter(r => r.annualizedReturns < 0).length;
  lines.push(`| 指标 | 数值 |`);
  lines.push(`|------|------|`);
  lines.push(`| 策略总数 | ${strategies.length} |`);
  lines.push(`| 回测记录总数 | ${allBacktests.length} |`);
  lines.push(`| 已完成(有数据) | ${completed.length} |`);
  lines.push(`| 正收益 | ${posRet} |`);
  lines.push(`| 零收益 | ${zeroRet} |`);
  lines.push(`| 负收益 | ${negRet} |`);
  lines.push(`| 跳过/未完成 | ${notDone.length + skipped.length} |`);
  lines.push('');

  // ── Big table ──
  lines.push('## 大表格 — 全部已完成回测');
  lines.push('');
  lines.push('| # | 策略 | 回测名 | 创建时间 | 运行周期 | 累计收益 | 年化收益 | Sharpe | 最大回撤 | Alpha | Beta | 胜率 | 波动率 | 交易天数 | 评分 |');
  lines.push('|---|------|--------|----------|----------|----------|----------|--------|----------|-------|------|------|--------|----------|------|');

  for (let i = 0; i < completed.length; i++) {
    const r = completed[i];
    lines.push(
      `| ${i+1} | ${(r.strategyName||'').replace(/\|/g, '/')} | ${(r.backtestName||'').replace(/\|/g, '/')} | ${r.createdAt||''} | ${r.startDate||''}~${r.endDate||''} | ${pct(r.totalReturns)} | ${pct(r.annualizedReturns)} | ${num(r.sharpe)} | ${pct(r.maxDrawdown)} | ${pct(r.alpha)} | ${num(r.beta)} | ${pct(r.winRate)} | ${pct(r.volatility)} | ${r.tradingDays||''} | ${num(r.score, 3)} |`
    );
  }

  // ── Top 20 by annual return ──
  lines.push('');
  lines.push('## 年化收益 Top 20');
  lines.push('');
  lines.push('| # | 策略 | 年化收益 | 累计收益 | Sharpe | 最大回撤 | 评分 |');
  lines.push('|---|------|----------|----------|--------|----------|------|');

  const byAnn = [...completed].filter(r => r.annualizedReturns != null).sort((a, b) => (b.annualizedReturns||0) - (a.annualizedReturns||0));
  for (let i = 0; i < Math.min(20, byAnn.length); i++) {
    const r = byAnn[i];
    lines.push(`| ${i+1} | ${(r.strategyName||'').replace(/\|/g, '/')} | ${pct(r.annualizedReturns)} | ${pct(r.totalReturns)} | ${num(r.sharpe)} | ${pct(r.maxDrawdown)} | ${num(r.score, 3)} |`);
  }

  // ── Multi-version ──
  lines.push('');
  lines.push('## 多版本策略对比');
  lines.push('');
  lines.push('| 策略 | 版本 | 年化收益 | 累计收益 | Sharpe | 最大回撤 | 交易天数 |');
  lines.push('|---|----|----------|----------|--------|----------|----------|');

  const byName = {};
  for (const r of completed) {
    if (!byName[r.strategyName]) byName[r.strategyName] = [];
    byName[r.strategyName].push(r);
  }
  for (const [name, res] of Object.entries(byName).sort()) {
    if (res.length >= 2) {
      for (const r of res) {
        const ver = r.backtestName.includes('v3') ? 'v3' : r.backtestName.includes('v2') ? 'v2' : r.backtestName.length > 20 ? r.backtestName.slice(0,20) : (r.backtestName || 'strategy');
        lines.push(`| ${name.replace(/\|/g, '/')} | ${ver} | ${pct(r.annualizedReturns)} | ${pct(r.totalReturns)} | ${num(r.sharpe)} | ${pct(r.maxDrawdown)} | ${r.tradingDays||''} |`);
      }
    }
  }

  // ── Strategy status ──
  lines.push('');
  lines.push('## 各策略状态');
  lines.push('');
  lines.push('| 策略 | 回测数 | 已完成 | 未完成 | 最佳年化 | 最差年化 |');
  lines.push('|---|--------|--------|--------|----------|----------|');

  const group = {};
  for (const bt of allBacktests) {
    if (!group[bt.strategyName]) group[bt.strategyName] = { total: 0, done: 0, pending: 0, anns: [] };
    group[bt.strategyName].total++;
    if (bt.status === '2') group[bt.strategyName].done++;
    else group[bt.strategyName].pending++;
  }
  for (const r of completed) {
    if (group[r.strategyName]) {
      if (r.annualizedReturns != null) group[r.strategyName].anns.push(r.annualizedReturns);
    }
  }

  const sortedGroup = Object.entries(group).sort((a, b) => b[1].total - a[1].total);
  for (const [name, info] of sortedGroup) {
    const best = info.anns.length > 0 ? Math.max(...info.anns) : '—';
    const worst = info.anns.length > 0 ? Math.min(...info.anns) : '—';
    lines.push(`| ${name.replace(/\|/g, '/')} | ${info.total} | ${info.done} | ${info.pending} | ${typeof best === 'number' ? pct(best) : best} | ${typeof worst === 'number' ? pct(worst) : worst} |`);
  }

  fs.writeFileSync(mdPath, lines.join('\n'));
  console.log(`MD:  ${mdPath}`);
  console.log('\n✅ 完成! 全部已合并。');
}

main().catch(err => {
  console.error('\n❌ 执行失败:', err.message);
  process.exit(1);
});
