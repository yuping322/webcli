// 汇总所有历史 poll + 提交数据,生成总表
import fs from 'node:fs';
import path from 'node:path';

const ROOT = '/Users/fengzhi/Downloads/git/webcli/jqtest';
const files = [
  '.poll_mega_results.json',
  '.poll_all_final_results.json',
  '.poll_retry3_results.json',
  '.poll_top9_1year_results.json',
  '.v3_results.json',
  '.v2_results.json',
];

// 合并所有 poll 结果: 策略名 -> 最新结果
const all = {};
for (const f of files) {
  const p = path.join(ROOT, f);
  if (!fs.existsSync(p)) continue;
  const arr = JSON.parse(fs.readFileSync(p, 'utf8'));
  for (const x of arr) {
    const name = x.name || x.strategy;
    if (!name) continue;
    if (!all[name] || (x.result && x.result.state === 2)) {
      all[name] = {
        name,
        algorithmId: x.algorithmId || '',
        backtestId: x.btId || x.backtestId || x.yearBtId || '',
        state: x.result?.state ?? x.state ?? null,
        ovLast: x.result?.ovLast ?? x.algoReturnPct ?? null,
        bm: x.result?.bm ?? x.benchmarkReturnPct ?? null,
        trades: x.result?.buys ?? x.tradeCount ?? null,
        source: f,
      };
    }
  }
}

// 按 ovLast 排序
const sorted = Object.values(all)
  .filter(x => x.ovLast !== null && x.state == 2)
  .sort((a, b) => {
    const av = parseFloat(String(a.ovLast).replace(/[^-\d.]/g, '')) || 0;
    const bv = parseFloat(String(b.ovLast).replace(/[^-\d.]/g, '')) || 0;
    return bv - av;
  });

console.log('=== 全部有效策略 (state=2, ovLast 降序) ===');
console.log('策略名 | algoId | btId | ovLast | trades | source');
for (const x of sorted) {
  console.log(`${x.name} | ${x.algorithmId} | ${x.backtestId} | ${x.ovLast} | ${x.trades} | ${x.source}`);
}
fs.writeFileSync(path.join(ROOT, '.all_strategies_merged.json'), JSON.stringify(sorted, null, 2));
console.log(`\n共 ${sorted.length} 条`);
