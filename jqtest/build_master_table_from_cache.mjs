#!/usr/bin/env node

import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(__dirname, '..');
const HARVEST = path.join(ROOT, 'jqtest/.api-harvest');

function safeJson(filePath) {
  let raw = fs.readFileSync(filePath, 'utf8');
  raw = raw.replace(/:\s*-Infinity/g, ':null').replace(/:\s*Infinity/g, ':null');
  return JSON.parse(raw);
}

function pct(v) {
  if (v == null || !Number.isFinite(Number(v))) return '—';
  return `${(Number(v) * 100).toFixed(2)}%`;
}

function num(v, d = 2) {
  if (v == null || !Number.isFinite(Number(v))) return '—';
  return Number(v).toFixed(d);
}

function md(s, max = Infinity) {
  const text = String(s ?? '').replace(/\|/g, '/').replace(/\s+/g, ' ').trim();
  return text.length > max ? `${text.slice(0, max - 1)}…` : text;
}

function percentile(sorted, q) {
  if (!sorted.length) return null;
  const idx = Math.min(sorted.length - 1, Math.max(0, Math.floor((sorted.length - 1) * q)));
  return sorted[idx];
}

function summarize(rows) {
  const values = rows.map(r => Number(r.annualizedReturns)).filter(Number.isFinite).sort((a, b) => a - b);
  const drawdowns = rows.map(r => Math.abs(Number(r.maxDrawdown))).filter(Number.isFinite).sort((a, b) => a - b);
  const sharpes = rows.map(r => Number(r.sharpe)).filter(Number.isFinite).sort((a, b) => a - b);
  const pos = values.filter(v => v > 0).length;
  const zero = values.filter(v => v === 0).length;
  const neg = values.filter(v => v < 0).length;
  return {
    n: rows.length,
    pos,
    zero,
    neg,
    posRate: values.length ? pos / values.length : null,
    min: percentile(values, 0),
    p25: percentile(values, 0.25),
    median: percentile(values, 0.5),
    p75: percentile(values, 0.75),
    max: percentile(values, 1),
    medianDrawdown: percentile(drawdowns, 0.5),
    maxDrawdown: percentile(drawdowns, 1),
    medianSharpe: percentile(sharpes, 0.5),
  };
}

function robustScore(s) {
  const median = Math.max(Number(s.median ?? 0), -1);
  const posRate = Number(s.posRate ?? 0);
  const ddPenalty = Math.max(0.2, 1 - Math.min(Math.abs(Number(s.medianDrawdown ?? 0)), 0.8));
  const breadth = Math.min(1, Math.log10(Math.max(s.n, 1) + 1) / 2);
  return median * posRate * ddPenalty * (0.5 + breadth);
}

function riskLabel(name, s) {
  if (name.includes('#45671')) return '混合策略库，不能按单策略看';
  if (name.includes('RFScore7+PB10 等权')) return '参数扫描/短窗极值';
  if (name.includes('卖出规则深度研究')) return '退出规则扫描';
  if (name.includes('autoresearch') || name.includes('#47562')) return 'autoresearch 优化，需 OOS';
  if (s.max != null && s.median != null && s.max - s.median > 1.0) return '极值偏离大';
  if (s.n < 3) return '样本少';
  return '相对可复核';
}

function uniqueRows(rows) {
  const seen = new Set();
  const out = [];
  for (const r of rows) {
    const key = [
      r.strategyName,
      r.backtestName,
      r.startDate,
      r.endDate,
      Number(r.annualizedReturns).toFixed(8),
      Number(r.maxDrawdown).toFixed(8),
    ].join('|');
    if (seen.has(key)) continue;
    seen.add(key);
    out.push(r);
  }
  return out;
}

function loadBatchRows() {
  const p = path.join(ROOT, 'jqtest/.batch-state.json');
  if (!fs.existsSync(p)) return [];
  const state = safeJson(p);
  const rows = [];
  for (const [key, val] of Object.entries(state.completed || {})) {
    const idx = key.lastIndexOf('__');
    const name = idx >= 0 ? key.slice(0, idx) : key;
    const ver = idx >= 0 ? key.slice(idx + 2) : '';
    const totalReturns = Number(val.algorithm_return || 0);
    const days = Number(val.trading_days || 252);
    const annualizedReturns = days > 0 ? (1 + totalReturns) ** (252 / days) - 1 : 0;
    rows.push({
      source: 'batch',
      strategyName: name,
      backtestName: `${name}__${ver}`,
      version: ver,
      totalReturns,
      annualizedReturns,
      sharpe: val.sharpe,
      maxDrawdown: val.max_drawdown,
      winRate: val.win_ratio,
      tradingDays: val.trading_days,
    });
  }
  return rows;
}

const allPath = path.join(HARVEST, 'all_backtests.json');
if (!fs.existsSync(allPath)) {
  console.error(`Missing ${allPath}. Run jqtest/fetch_all_backtests.mjs first.`);
  process.exit(1);
}

const data = safeJson(allPath);
const apiRows = data.completed || [];
const apiUnique = uniqueRows(apiRows);
const batchRows = loadBatchRows();

const byStrategy = new Map();
for (const r of apiRows) {
  if (!byStrategy.has(r.strategyName)) byStrategy.set(r.strategyName, []);
  byStrategy.get(r.strategyName).push(r);
}

const groups = [...byStrategy.entries()].map(([name, rows]) => {
  const s = summarize(rows);
  return { name, rows, summary: s, score: robustScore(s), risk: riskLabel(name, s) };
}).sort((a, b) => b.score - a.score);

const q45671 = apiRows.filter(r => r.strategyName.includes('#45671'));
const q45671Summary = summarize(q45671);
const q45671Unique = uniqueRows(q45671).sort((a, b) => Number(b.annualizedReturns) - Number(a.annualizedReturns));
const topUnique = apiUnique
  .filter(r => Number.isFinite(Number(r.annualizedReturns)))
  .sort((a, b) => Number(b.annualizedReturns) - Number(a.annualizedReturns));

const L = [];
L.push('# JoinQuant 全部回测 — 大表格');
L.push('');
L.push(`> 生成时间: ${new Date().toISOString()}`);
L.push(`> API 策略总数: ${data.stats?.totalStrategies ?? '—'} | API 回测总数: ${data.stats?.totalBacktests ?? '—'} | 已完成且有收益数据: ${apiRows.length} | 未完成/跳过: ${data.stats?.skipped ?? '—'}`);
L.push(`> 数据源: jqtest/.api-harvest/all_backtests.json；#45671 已按回测名拆分，不再压成单行。`);
L.push('');

L.push('## 快速结论');
L.push('');
L.push('- 不能只看最高年化。当前最高收益榜混有短窗、参数扫描、重复回测和不同策略集合，尤其 #45671 不是一个策略，而是 384 个不同回测名的社区策略库。');
L.push('- autoresearch/参数优化结果大概率过拟合；它们适合作为候选生成器，不适合直接按 champion 指标上线。');
L.push('- 相对更值得优先复核的是“多次回测分布稳定”的组：#43083 ETF 轮动、#38141 小盘择时、#34314 RSRS/ETF、#47562 小市值再优化。#47562 收益很高，但因 autoresearch 和小市值暴露，必须做 OOS/滑窗/成本容量复核。');
L.push('- #45671 值得当研究素材库：中位年化 18.79%，但分布从 -94.41% 到 409.92%，同一平台策略名下实际跑的是不同策略。只能拆开研究，不能汇总成“小市值实盘版靠谱”。');
L.push('');

const pos = apiRows.filter(r => r.annualizedReturns > 0).length;
const zero = apiRows.filter(r => r.annualizedReturns === 0).length;
const neg = apiRows.filter(r => r.annualizedReturns < 0).length;
L.push('## 概览');
L.push('');
L.push('| 指标 | 数值 |');
L.push('|---|---|');
L.push(`| API 平台策略数 | ${data.stats?.totalStrategies ?? '—'} |`);
L.push(`| API 平台回测总数 | ${data.stats?.totalBacktests ?? '—'} |`);
L.push(`| 已完成且有收益数据 | ${apiRows.length} |`);
L.push(`| 去重后回测数 | ${apiUnique.length} |`);
L.push(`| 正收益 / 零收益 / 负收益 | ${pos} / ${zero} / ${neg} |`);
L.push(`| 本地 batch-state 参考回测 | ${batchRows.length} |`);
L.push(`| #45671 已完成回测 | ${q45671.length} 条，${new Set(q45671.map(r => r.backtestName)).size} 个不同回测名 |`);
L.push('');

L.push('## 策略组分布');
L.push('');
L.push('| # | 策略组 | 回测数 | 正收益占比 | 年化 min/p25/中位/p75/max | 中位回撤 | 中位Sharpe | 稳健评分 | 风险备注 |');
L.push('|---|---|---:|---:|---|---:|---:|---:|---|');
groups.forEach((g, i) => {
  const s = g.summary;
  L.push(`| ${i + 1} | ${md(g.name, 42)} | ${s.n} | ${pct(s.posRate)} | ${pct(s.min)} / ${pct(s.p25)} / ${pct(s.median)} / ${pct(s.p75)} / ${pct(s.max)} | ${pct(s.medianDrawdown)} | ${num(s.medianSharpe)} | ${num(g.score, 3)} | ${g.risk} |`);
});
L.push('');

L.push('## #45671 拆解');
L.push('');
L.push(`Q社区#45671 现在是 ${q45671.length} 条已完成回测，且回测名全不同。分布：min ${pct(q45671Summary.min)}，p25 ${pct(q45671Summary.p25)}，中位 ${pct(q45671Summary.median)}，p75 ${pct(q45671Summary.p75)}，max ${pct(q45671Summary.max)}；正/零/负 = ${q45671Summary.pos}/${q45671Summary.zero}/${q45671Summary.neg}。`);
L.push('');
L.push('| # | 回测名 | 年化 | 累计 | Sharpe | 最大回撤 | Alpha | Beta | 胜率 | 周期 | 判断 |');
L.push('|---|---|---:|---:|---:|---:|---:|---:|---:|---|---|');
q45671Unique.slice(0, 60).forEach((r, i) => {
  const ann = Number(r.annualizedReturns);
  const dd = Math.abs(Number(r.maxDrawdown ?? 0));
  const note = ann > 1.5 || dd > 0.35 ? '极值/需先查代码与成交' : ann > 0.5 ? '候选，需 OOS' : '可归类研究';
  L.push(`| ${i + 1} | ${md(r.backtestName, 58)} | ${pct(r.annualizedReturns)} | ${pct(r.totalReturns)} | ${num(r.sharpe)} | ${pct(r.maxDrawdown)} | ${pct(r.alpha)} | ${num(r.beta)} | ${pct(r.winRate)} | ${r.startDate || ''}~${r.endDate || ''} | ${note} |`);
});
L.push('');

L.push('## 收益 Top 60（去重候选，不当结论）');
L.push('');
L.push('| # | 策略组 | 回测名 | 年化 | 累计 | Sharpe | 最大回撤 | 交易天数 | 风险备注 |');
L.push('|---|---|---|---:|---:|---:|---:|---:|---|');
topUnique.slice(0, 60).forEach((r, i) => {
  const g = groups.find(x => x.name === r.strategyName);
  const days = Number(r.tradingDays || 0);
  const ann = Number(r.annualizedReturns || 0);
  const risk = days && days < 120 ? '短窗年化放大' : ann > 1.5 ? '极端收益，先验风险高' : (g?.risk || '');
  L.push(`| ${i + 1} | ${md(r.strategyName, 34)} | ${md(r.backtestName, 48)} | ${pct(r.annualizedReturns)} | ${pct(r.totalReturns)} | ${num(r.sharpe)} | ${pct(r.maxDrawdown)} | ${r.tradingDays || ''} | ${risk} |`);
});
L.push('');

L.push('## 本地 batch-state 参考 Top 20');
L.push('');
L.push('| # | 策略 | 版本 | 年化 | 累计 | Sharpe | 最大回撤 | 胜率 | 交易天数 |');
L.push('|---|---|---|---:|---:|---:|---:|---:|---:|');
batchRows
  .sort((a, b) => Number(b.annualizedReturns) - Number(a.annualizedReturns))
  .slice(0, 20)
  .forEach((r, i) => {
    L.push(`| ${i + 1} | ${md(r.strategyName, 42)} | ${md(r.version, 14)} | ${pct(r.annualizedReturns)} | ${pct(r.totalReturns)} | ${num(r.sharpe)} | ${pct(r.maxDrawdown)} | ${pct(r.winRate)} | ${r.tradingDays || ''} |`);
  });
L.push('');

L.push('## 过拟合风险判断');
L.push('');
L.push('| 对象 | 证据 | 处理建议 |');
L.push('|---|---|---|');
L.push(`| autoresearch champion | 多个组只展示最优迭代会高估；API 全量里同族回测收益分散，例如 #38141 有 -8.88% 到 41.84%，#47562 有 60.92% 到 92.97%。 | 用训练期/验证期/最终盲测三段重跑；只接受 OOS 排名也靠前的机制。 |`);
L.push(`| #45671 | ${q45671.length} 个不同回测名被放在同一策略容器；top 从 409.92% 到大量 0/负收益。 | 按回测名前缀聚类，逐个拉代码，先剔除短窗、不可交易、疑似未来函数/容量不现实的策略。 |`);
L.push('| RFScore7+PB10 A0 | 114 条中位年化只有 0.46%，但 max 240.08%，且最高项只有 8 个交易日。 | 不看 max；按统一 2021-2026、2024-2026、2025-2026 重跑。 |');
L.push('| 退出规则深度研究 | 中位年化 0%，但 max 117.38%，典型规则扫描形态。 | 用固定入场信号做 walk-forward 选择退出规则，禁止用全样本挑规则。 |');
L.push('');

L.push('## 值得探索');
L.push('');
L.push('| 优先级 | 方向 | 为什么值得 | 第一批实验 |');
L.push('|---|---|---|---|');
L.push('| A | #43083 ETF 轮动/止盈止损 | 55/55 正收益，年化分布 19.52%~49.06%，中位 38.67%，比单点高收益更像稳定机制。 | 统一成本滑点；拆动量、止盈、止损贡献；2021-2023/2024/2025-2026 分段。 |');
L.push('| A | #47562 小市值再优化 | 26/26 正收益，中位 89.35%，但明显是优化后强结果。 | 查是否未来函数；加涨跌停/停牌/容量约束；做 2024-2026 真 OOS 和月度滚动参数。 |');
L.push('| A- | #38141 小盘股 + HS300 MA20 择时 | 49 条里 47 正，年化中位 33.74%，有少数负样本。 | 拆小盘暴露和择时贡献；和中证1000/微盘指数对冲比较。 |');
L.push('| B+ | #34314 RSRS/ETF | 42/42 正，收益不炸裂但稳定，可能更适合当风控/择时模块。 | 单独测试 RSRS 对 ETF 池、宽基、小盘策略的叠加效果。 |');
L.push('| B | #45671 策略库 | 不是单策略，但包含 ETF、小市值、机器学习、首板/龙回头、红利低波等素材。 | 聚类后每类取 3 个代表，先做代码审计和统一回测口径。 |');
L.push('| C | RFScore/红利质量 | 本地和 API 里收益中等，机制更可解释。 | 作为低频底仓或小市值策略的质量过滤器，而不是单独追求高年化。 |');
L.push('');

L.push('## 所有 API 策略状态');
L.push('');
L.push('| 策略名 | 回测数 | 正/零/负 | 中位年化 | 最大年化 | 风险备注 |');
L.push('|---|---:|---:|---:|---:|---|');
for (const g of groups.slice().sort((a, b) => b.summary.n - a.summary.n)) {
  const s = g.summary;
  L.push(`| ${md(g.name, 60)} | ${s.n} | ${s.pos}/${s.zero}/${s.neg} | ${pct(s.median)} | ${pct(s.max)} | ${g.risk} |`);
}
L.push('');

fs.writeFileSync(path.join(HARVEST, 'merged_master_table.md'), `${L.join('\n')}\n`);
console.log(`Wrote ${path.join(HARVEST, 'merged_master_table.md')}`);
