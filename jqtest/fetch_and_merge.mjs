#!/usr/bin/env node

import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(__dirname, '..');

const { ensureAuth } = await import(path.join(ROOT, 'node_api/common_auth/auto-login.js'));
const { JoinQuantStrategyClient } = await import(
  path.join(ROOT, 'node_api/tests/joinquant_strategy/request/joinquant-strategy-client.js')
);

// Disable proxy
delete process.env.HTTPS_PROXY; delete process.env.HTTP_PROXY;
delete process.env.https_proxy; delete process.env.http_proxy;
delete process.env.ALL_PROXY; delete process.env.all_proxy;

function pct(v) {
  if (v == null || isNaN(v) || v === 'N/A' || v === '—') return '—';
  return `${(Number(v) * 100).toFixed(2)}%`;
}
function num(v, d = 2) {
  if (v == null || isNaN(v) || v === 'N/A' || v === '—') return '—';
  return Number(v).toFixed(d);
}

// Safe JSON parse (handles -Infinity)
function safeJson(path) {
  let raw = fs.readFileSync(path, 'utf8');
  raw = raw.replace(/:\s*-Infinity/g, ':null').replace(/:\s*Infinity/g, ':null');
  return JSON.parse(raw);
}

async function main() {
  const outDir = path.resolve(ROOT, 'jqtest/.api-harvest');
  fs.mkdirSync(outDir, { recursive: true });

  console.log('===== JoinQuant 全量数据采集与合并 =====\n');

  // ── Step 1: Load all existing data ──
  const batchState = safeJson(path.join(ROOT, 'jqtest/.batch-state.json'));
  const batchResults = [];
  for (const [key, val] of Object.entries(batchState.completed || {})) {
    const idx = key.lastIndexOf('__');
    const name = idx >= 0 ? key.slice(0, idx) : key;
    const ver = idx >= 0 ? key.slice(idx + 2) : '';
    const r = val.algorithm_return || 0;
    const d = val.trading_days || 252;
    const ar = d > 0 ? (1+r)**(252/d) - 1 : 0;
    batchResults.push({
      source: 'batch', strategyName: name, version: ver,
      backtestName: key, totalReturns: r, annualizedReturns: ar,
      sharpe: val.sharpe, maxDrawdown: val.max_drawdown,
      winRate: val.win_ratio, tradingDays: val.trading_days,
      benchmarkReturn: val.benchmark_return, createdAt: val.time,
    });
  }
  console.log(`[加载] batch-state.json: ${batchResults.length} 条`);

  // ── Autoresearch ──
  const autoResults = [];
  const autoBase = path.join(ROOT, 'autoresearch/autoresearch_joinquant');
  if (fs.existsSync(autoBase)) {
    for (const dir of fs.readdirSync(autoBase).filter(d => d.startsWith('strategy_autoresearch_jq_'))) {
      const sp = path.join(autoBase, dir, 'state.json');
      if (!fs.existsSync(sp)) continue;
      try {
        const state = safeJson(sp);
        const m = state.champion_metrics;
        if (m && typeof m === 'object' && m.annual_return !== undefined && m.annual_return > 0) {
          const label = dir.replace(/^strategy_autoresearch_jq_/, '').slice(0, 40);
          autoResults.push({
            source: 'autoresearch', strategyName: label,
            version: state.champion_iter || '?',
            backtestName: label, totalReturns: m.annual_return,
            annualizedReturns: m.annual_return, sharpe: m.sharpe,
            maxDrawdown: m.max_drawdown, sortino: m.sortino,
            informationRatio: m.information_ratio,
          });
        }
      } catch (e) { /* skip broken */ }
    }
  }
  console.log(`[加载] autoresearch: ${autoResults.length} 条`);

  // ── Output files ──
  const outputResults = [];
  const outDir2 = path.join(ROOT, 'output');
  if (fs.existsSync(outDir2)) {
    for (const f of fs.readdirSync(outDir2).filter(f => f.endsWith('.json'))) {
      try {
        const data = safeJson(path.join(outDir2, f));
        const s = data.summary;
        if (s && s.algorithm_return !== undefined) {
          const r = s.algorithm_return || 0;
          const td = s.trading_days || 252;
          const ar = td > 0 ? (1+r)**(252/td) - 1 : 0;
          outputResults.push({
            source: 'output', strategyName: f.slice(0, 40), version: '',
            backtestName: f, totalReturns: r, annualizedReturns: s.annual_algo_return ?? ar,
            sharpe: s.sharpe, maxDrawdown: s.max_drawdown,
            sortino: s.sortino, informationRatio: s.information_ratio,
            tradingDays: td, benchmarkReturn: s.benchmark_return,
            alpha: s.alpha, beta: s.beta,
          });
        }
      } catch (e) { /* skip */ }
    }
  }
  console.log(`[加载] output/: ${outputResults.length} 条`);

  // ── Step 2: Fetch from API ──
  console.log('\n[API] 获取 JoinQuant 会话...');
  await ensureAuth('joinquant', { method: 'all' });
  const sessionData = JSON.parse(fs.readFileSync(
    path.resolve(ROOT, 'node_api/.sessions/joinquant.json'), 'utf8'
  ));
  const client = new JoinQuantStrategyClient({ sessionPayload: sessionData });

  console.log('[API] 拉取策略列表...');
  const strategies = await client.listStrategies();
  console.log(`  ${strategies.length} 个策略\n`);

  // Existing names for dedup
  const existingNames = new Set([
    ...batchResults.map(r => r.strategyName.toLowerCase()),
    ...autoResults.map(r => r.strategyName.toLowerCase()),
  ]);

  console.log('[API] 拉取各策略回测列表...');
  const allBacktests = [];
  const seenBtIds = new Set();

  for (let i = 0; i < strategies.length; i++) {
    const s = strategies[i];
    const short = (s.name || '').slice(0, 35).padEnd(37);
    process.stdout.write(`  [${i+1}/${strategies.length}] ${short}`);
    try {
      const bts = await client.getBacktests(s.id);
      let added = 0;
      for (const bt of bts) {
        if (seenBtIds.has(bt.id)) continue;
        seenBtIds.add(bt.id);
        allBacktests.push({
          strategyId: s.id, strategyName: s.name,
          backtestId: bt.id, backtestName: bt.name || '',
          status: bt.status, startDate: bt.startDate || '',
          endDate: bt.endDate || '', createdAt: bt.createdAt || '',
        });
        added++;
      }
      process.stdout.write(`${bts.length}条(+${added})\n`);
    } catch (err) {
      process.stdout.write(`ERR\n`);
    }
    await new Promise(r => setTimeout(r, 300));
  }

  const completed = allBacktests.filter(b => b.status === '2');
  const notDone = allBacktests.filter(b => b.status !== '2');
  console.log(`\n  API 总计: ${allBacktests.length} 条 (已完成: ${completed.length})`);

  // ── Step 3: Fetch stats for NEW strategies ──
  console.log('\n[API] 获取新策略回测数据 (仅在 batch-state/autoresearch 中未找到的)...');

  // Group completed by strategy, find new ones
  const apiByStrat = {};
  for (const bt of completed) {
    if (!apiByStrat[bt.strategyName]) apiByStrat[bt.strategyName] = [];
    apiByStrat[bt.strategyName].push(bt);
  }

  const newStratNames = Object.keys(apiByStrat).filter(n => {
    const nLower = n.toLowerCase();
    return ![...existingNames].some(ex => nLower.includes(ex) || ex.includes(nLower));
  });

  let fetchedCount = 0;
  let totalApiNew = 0;
  for (const name of newStratNames.sort()) {
    const bts = apiByStrat[name];
    process.stdout.write(`  ${name.slice(0, 42).padEnd(44)} `);
    // Fetch stats for up to 3 backtests from each new strategy
    let ok = 0;
    for (const bt of bts.slice(0, 3)) {
      try {
        const stats = await client.getBacktestStats(bt.id, {});
        if (stats && (stats.status == 0 || stats.status === '0') && stats.data && stats.data.annual_algo_return != null) {
          const d = stats.data;
          const r = d.algorithm_return || 0;
          const td = d.trading_days || 252;
          const ar = td > 0 ? (1+r)**(252/td) - 1 : 0;
          fetchedCount++;
          totalApiNew++;
          process.stdout.write(ok > 0 ? ',' : '');
          const pctVal = d.annual_algo_return * 100;
          process.stdout.write(`${pctVal.toFixed(1)}%`);
          ok++;
        }
      } catch (e) { /* ignore */ }
      await new Promise(r => setTimeout(r, 200));
    }
    process.stdout.write(` (${ok}/${Math.min(3, bts.length)})\n`);
  }
  console.log(`\n  新获取: ${totalApiNew} 条回测数据`);

  // ── Step 4: Merge & Report ──
  const allMerged = [...batchResults, ...autoResults, ...outputResults];

  const mdPath = path.join(outDir, 'merged_master_table.md');
  const L = [];

  L.push('# JoinQuant 全部回测 — 大表格');
  L.push('');
  L.push(`> 生成时间: ${new Date().toISOString()}`);
  L.push(`> API 策略总数: ${strategies.length} | API 回测总数: ${allBacktests.length} (已完成: ${completed.length})`);
  L.push(`> 有收益数据的回测: ${allMerged.length} (batch:${batchResults.length}, autoresearch:${autoResults.length}, output:${outputResults.length})`);
  L.push('');

  // ── Overview stats ──
  const pos = allMerged.filter(r => r.annualizedReturns > 0).length;
  const zer = allMerged.filter(r => r.annualizedReturns == 0).length;
  const neg = allMerged.filter(r => r.annualizedReturns < 0).length;
  L.push('## 概览');
  L.push('');
  L.push('| 指标 | 数值 |');
  L.push('|---|---|');
  L.push(`| API 平台策略数 | ${strategies.length} |`);
  L.push(`| API 平台回测总数 | ${allBacktests.length} |`);
  L.push(`| 已完成回测 | ${completed.length} |`);
  L.push(`| 有收益数据的策略 | ${allMerged.length} |`);
  L.push(`| 正收益 | ${pos} |`);
  L.push(`| 零收益 | ${zer} |`);
  L.push(`| 负收益 | ${neg} |`);
  L.push(`| 未运行策略 | ${strategies.length - Object.keys(apiByStrat).length} |`);
  L.push(`| API 新发现策略(不在已有数据中) | ${newStratNames.length} |`);
  L.push('');

  // ── BIG MASTER TABLE ──
  L.push('## 大表格 — 全部回测');
  L.push('');
  L.push('| # | 来源 | 策略 | 版本 | 年化收益 | 累计收益 | Sharpe | 最大回撤 | Alpha | Beta | 胜率 | 交易天数 |');
  L.push('|---|------|------|------|----------|----------|--------|----------|-------|------|------|----------|');

  const sorted = [...allMerged].sort((a, b) => (b.annualizedReturns || 0) - (a.annualizedReturns || 0));
  for (let i = 0; i < sorted.length; i++) {
    const r = sorted[i];
    L.push(`| ${i+1} | ${r.source} | ${(r.strategyName||'').replace(/\|/g, '/').slice(0,45)} | ${(r.version||'').replace(/\|/g, '/').slice(0,15)} | ${pct(r.annualizedReturns)} | ${pct(r.totalReturns)} | ${num(r.sharpe)} | ${pct(r.maxDrawdown)} | ${pct(r.alpha)} | ${num(r.beta)} | ${pct(r.winRate)} | ${r.tradingDays || ''} |`);
  }

  // ── Top 20 ──
  L.push('');
  L.push('## 年化收益 Top 20');
  L.push('');
  L.push('| # | 来源 | 策略 | 年化收益 | 累计收益 | Sharpe | 最大回撤 | 综合评分 |');
  L.push('|---|------|------|----------|----------|--------|----------|----------|');
  let topIdx = 0;
  for (const r of sorted) {
    if (r.annualizedReturns <= 0) continue;
    topIdx++;
    if (topIdx > 20) break;
    const score = Number(r.annualizedReturns) * Math.min(Math.max((r.sharpe||0)/1.5, 0.5), 2) * Math.min(Math.max(1-Math.abs(r.maxDrawdown||0), 0.3), 1);
    L.push(`| ${topIdx} | ${r.source} | ${(r.strategyName||'').replace(/\|/g, '/').slice(0,40)} | ${pct(r.annualizedReturns)} | ${pct(r.totalReturns)} | ${num(r.sharpe)} | ${pct(r.maxDrawdown)} | ${num(score, 3)} |`);
  }

  // ── Multi-version from batch ──
  L.push('');
  L.push('## 多版本策略对比 (从 batch-state)');
  L.push('');
  L.push('| 策略 | 版本 | 年化收益 | 累计收益 | Sharpe | 最大回撤 | 胜率 |');
  L.push('|---|----|----------|----------|--------|----------|------|');
  const multi = {};
  for (const r of batchResults) {
    if (!multi[r.strategyName]) multi[r.strategyName] = [];
    multi[r.strategyName].push(r);
  }
  for (const [name, vers] of Object.entries(multi).sort()) {
    if (vers.length > 1) {
      for (const r of vers) {
        L.push(`| ${name.replace(/\|/g, '/')} | ${r.version} | ${pct(r.annualizedReturns)} | ${pct(r.totalReturns)} | ${num(r.sharpe)} | ${pct(r.maxDrawdown)} | ${pct(r.winRate)} |`);
      }
    }
  }

  // ── API new strategies ──
  L.push('');
  L.push('## API 新发现策略 (不在 batch-state / autoresearch 中)');
  L.push('');
  L.push('| 策略名 | 回测数 | 已完成 | 未完成 |');
  L.push('|---|--------|--------|--------|');
  for (const name of newStratNames.sort()) {
    const bts = apiByStrat[name];
    const d = bts.filter(b => b.status === '2').length;
    const p = bts.filter(b => b.status !== '2').length;
    L.push(`| ${name.replace(/\|/g, '/')} | ${bts.length} | ${d} | ${p} |`);
  }

  // ── All strategies status ──
  L.push('');
  L.push('## 所有策略状态');
  L.push('');
  L.push('| 策略名 | API 回测数 | 已完成 | 未完成 | 有收益数据 |');
  L.push('|---|--------|--------|--------|----------|');
  const hasData = new Set(allMerged.map(r => r.strategyName.toLowerCase()));
  for (const [name, bts] of Object.entries(apiByStrat).sort((a, b) => b[1].length - a[1].length)) {
    const done = bts.filter(b => b.status === '2').length;
    const pend = bts.filter(b => b.status !== '2').length;
    const has = [...hasData].some(h => name.toLowerCase().includes(h) || h.includes(name.toLowerCase()));
    L.push(`| ${name.replace(/\|/g, '/')} | ${bts.length} | ${done} | ${pend} | ${has ? '✅' : '—'} |`);
  }

  fs.writeFileSync(mdPath, L.join('\n'));
  console.log(`\n📄 MD: ${mdPath}`);
  console.log('✅ 完成!');
}

main().catch(err => { console.error('\n❌:', err.message); process.exit(1); });
