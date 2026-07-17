#!/usr/bin/env node
// A 组 4 策略 3 年窗口回测: 提交 + 轮询 + 提取策略/基准指标
// 代码从 jukuan_mix/ 读, algoId 从 jukuan/.algorithm_ids.json 读
// 默认窗口: 2023-06-29 → 2026-06-21 (≈ 最近 3 年)
import fs from 'node:fs';
import path from 'node:path';
import { ensureJoinQuantSession } from '/Users/fengzhi/Downloads/git/webcli/node_api/examples/joinquant_strategy/request/ensure-session.js';
import { JoinQuantStrategyClient } from '/Users/fengzhi/Downloads/git/webcli/node_api/examples/joinquant_strategy/request/joinquant-strategy-client.js';

const CODE_DIR = '/Users/fengzhi/Downloads/git/webcli/jqtest/jukuan_mix';
const ROOT = '/Users/fengzhi/Downloads/git/webcli/jqtest/jukuan';
const IDS_FILE = path.join(ROOT, '.algorithm_ids.json');
const OUT_SUB = path.join(ROOT, '.3y_submitted.json');
const OUT_RES = path.join(ROOT, '.3y_results.json');

const TARGETS = [
  { name: 'jukuan_north_smart_money_hs300',      file: 'north_smart_money_hs300.py',      pool: 'HS300',   bench: '000300.XSHG' },
  { name: 'jukuan_moneyflow_atr_davol_csi1000',  file: 'moneyflow_atr_davol_csi1000.py',  pool: 'CSI1000', bench: '000852.XSHG' },
  { name: 'jukuan_final_alpha_v7_csi500',        file: 'final_alpha_v7_csi500.py',        pool: 'CSI500',  bench: '000905.XSHG' },
  { name: 'jukuan_alpha_zoo_top3_csi1000',       file: 'alpha_zoo_top3_csi1000.py',       pool: 'CSI1000', bench: '000852.XSHG' },
];

const args = process.argv.slice(2);
const startTime = args.includes('--start') ? args[args.indexOf('--start') + 1] : '2023-06-29';
const endTime   = args.includes('--end')   ? args[args.indexOf('--end')   + 1] : '2026-06-21';
const capital   = args.includes('--capital') ? args[args.indexOf('--capital') + 1] : '1000000';
const maxMs     = Number(args.includes('--max-ms') ? args[args.indexOf('--max-ms') + 1] : 60 * 60 * 1000);
const skipSubmit = args.includes('--poll-only');

const sleep = (ms) => new Promise(r => setTimeout(r, ms));

function extractMetrics(name, r) {
  const state = r?.data?.state;
  const result = r?.data?.result || {};
  const ovCurve = result.overallReturn?.value || [];
  const bmCurve = result.benchmark?.value || [];
  const algoRet = ovCurve.length ? ovCurve[ovCurve.length - 1] : null;
  const benchRet = bmCurve.length ? bmCurve[bmCurve.length - 1] : null;
  // 最大回撤 (从 overallReturn 曲线算)
  let maxDD = null;
  if (ovCurve.length > 1) {
    let peak = ovCurve[0];
    let maxDrawdown = 0;
    for (const v of ovCurve) {
      if (v > peak) peak = v;
      const dd = v - peak;
      if (dd < maxDrawdown) maxDrawdown = dd;
    }
    maxDD = maxDrawdown;
  }
  return {
    name,
    state,
    algoReturnPct: algoRet != null ? +algoRet.toFixed(2) : null,
    benchmarkReturnPct: benchRet != null ? +benchRet.toFixed(2) : null,
    excessReturnPct: (algoRet != null && benchRet != null) ? +(algoRet - benchRet).toFixed(2) : null,
    maxDrawdownPct: maxDD != null ? +maxDD.toFixed(2) : null,
    tradeCount: result.count ?? null,
    curveDays: ovCurve.length,
  };
}

async function pollOne(client, name, btId, ctx, maxMs) {
  const start = Date.now();
  let lastLog = '';
  while (Date.now() - start < maxMs) {
    const r = await client.getBacktestResult(btId, ctx);
    const state = r?.data?.state;
    const ov = r?.data?.result?.overallReturn?.value || [];
    const last = ov[ov.length - 1];
    const elapsed = ((Date.now() - start) / 1000).toFixed(0);
    const log = `${name} state=${state} ret=${last != null ? last.toFixed(2) : '?'}% days=${ov.length} elapsed=${elapsed}s`;
    if (log !== lastLog) { console.log('  ' + log); lastLog = log; }
    if (String(state) === '2') {
      return { name, btId, status: 'done', metrics: extractMetrics(name, r), full: r?.data };
    }
    if (String(state) === '3') {
      return { name, btId, status: 'failed', error: r?.data?.error || r?.data, full: r?.data };
    }
    await sleep(15000);
  }
  return { name, btId, status: 'timeout' };
}

async function main() {
  const idMap = JSON.parse(fs.readFileSync(IDS_FILE, 'utf8'));
  await ensureJoinQuantSession({ headed: false, headless: true });
  const client = new JoinQuantStrategyClient();

  // 阶段 1: 提交 (跳过已存在 btId)
  let submitted = [];
  if (fs.existsSync(OUT_SUB)) {
    try { submitted = JSON.parse(fs.readFileSync(OUT_SUB, 'utf8')); } catch {}
  }
  if (!skipSubmit) {
    for (let i = 0; i < TARGETS.length; i += 1) {
      const t = TARGETS[i];
      const existing = submitted.find(r => r.name === t.name);
      if (existing?.backtestId) {
        console.log(`[skip-submit] ${t.name} -> btId=${existing.backtestId}`);
        continue;
      }
      const algo = idMap[t.name];
      if (!algo) throw new Error(`missing algoId for ${t.name}`);
      const code = fs.readFileSync(path.join(CODE_DIR, t.file), 'utf8');
      const rec = { name: t.name, file: t.file, pool: t.pool, algorithmId: algo.algorithmId,
                    startTime, endTime, capital, submittedAt: new Date().toISOString() };
      console.log(`\n[submit] ${t.name} (${t.file}) algo=${algo.algorithmId.substring(0,12)}...`);
      let build = null;
      for (let attempt = 0; attempt < 5; attempt++) {
        try {
          const ctx = await client.getStrategyContext(algo.algorithmId);
          await client.saveStrategy(algo.algorithmId, t.name, code, { ...ctx, name: t.name });
          build = await client.runBacktest(algo.algorithmId, code,
            { startTime, endTime, baseCapital: capital, frequency: 'day' },
            { ...ctx, name: t.name });
          rec.backtestId = build.backtestId;
          console.log(`  OK btId=${build.backtestId}`);
          break;
        } catch (e) {
          const msg = String(e);
          if (msg.includes('并行') || msg.includes('最多2个') || msg.includes('50000')) {
            console.log(`  RETRY[${attempt+1}/5] 并发名额满, 等 60s... (${msg.substring(0,80)})`);
            await sleep(60000);
            continue;
          }
          rec.error = msg.substring(0, 300);
          console.log(`  FAIL ${rec.error}`);
          break;
        }
      }
      submitted.push(rec);
      fs.writeFileSync(OUT_SUB, JSON.stringify(submitted, null, 2));
      if (i + 1 < TARGETS.length) {
        console.log(`  ...cooldown 35s...`);
        await sleep(35000);
      }
    }
  }

  // 阶段 2: 轮询
  console.log(`\n=== 轮询阶段 (max ${(maxMs/60000).toFixed(0)}min / strategy) ===`);
  const ctxCache = {};
  const results = [];
  for (const t of TARGETS) {
    const rec = submitted.find(r => r.name === t.name);
    if (!rec?.backtestId) {
      results.push({ name: t.name, status: 'submit_failed' });
      continue;
    }
    if (!ctxCache[rec.algorithmId]) {
      ctxCache[rec.algorithmId] = await client.getStrategyContext(rec.algorithmId);
    }
    console.log(`\n[poll] ${t.name} btId=${rec.backtestId}`);
    const final = await pollOne(client, t.name, rec.backtestId, ctxCache[rec.algorithmId], maxMs);
    results.push({ ...t, ...final });
    fs.writeFileSync(OUT_RES, JSON.stringify(results, null, 2));
    console.log(`  -> ${final.status}${final.metrics ? `  algo=${final.metrics.algoReturnPct}% bench=${final.metrics.benchmarkReturnPct}% maxDD=${final.metrics.maxDrawdownPct}%` : ''}`);
  }

  // 阶段 3: 输出对比表
  console.log('\n\n========== 3 年窗口回测对比 (' + startTime + ' -> ' + endTime + ') ==========');
  console.log('策略'.padEnd(38) + '状态'.padEnd(10) + '策略收益%'.padStart(10) + '基准收益%'.padStart(11) + '超额%'.padStart(8) + '最大回撤%'.padStart(11) + '交易数'.padStart(8));
  console.log('-'.repeat(96));
  for (const r of results) {
    const m = r.metrics;
    const status = r.status === 'done' ? 'OK' : r.status === 'failed' ? 'FAIL' : 'TMO';
    const algo = m?.algoReturnPct != null ? m.algoReturnPct.toFixed(2) : 'N/A';
    const bench = m?.benchmarkReturnPct != null ? m.benchmarkReturnPct.toFixed(2) : 'N/A';
    const ex = m?.excessReturnPct != null ? (m.excessReturnPct >= 0 ? '+' : '') + m.excessReturnPct.toFixed(2) : 'N/A';
    const dd = m?.maxDrawdownPct != null ? m.maxDrawdownPct.toFixed(2) : 'N/A';
    const cnt = m?.tradeCount ?? 'N/A';
    console.log(`${r.name.padEnd(38)}${status.padEnd(10)}${algo.padStart(10)}${bench.padStart(11)}${ex.padStart(8)}${dd.padStart(11)}${String(cnt).padStart(8)}`);
  }
  console.log('\n注: JQ 默认 benchmark = 000300.XSHG(沪深300). 严格对比应为:');
  console.log('  HS300  策略 -> 000300.XSHG (沪深300)   OK 与默认一致');
  console.log('  CSI500 策略 -> 000905.XSHG (中证500)   WARN 默认基准不对');
  console.log('  CSI1000 策略 -> 000852.XSHG (中证1000) WARN 默认基准不对');
  console.log(`\n结果已保存: ${OUT_RES}`);
}

main().catch(e => { console.error('FATAL:', e); process.exit(1); });
