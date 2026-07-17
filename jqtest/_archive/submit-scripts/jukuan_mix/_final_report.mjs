import fs from 'node:fs';

const DIR = '/Users/fengzhi/Downloads/git/webcli/jqtest/jukuan_mix';
const FUSION_DIR = '/Users/fengzhi/Downloads/git/webcli/jqtest/jukuan4_fusion';

// Collect all results
// 1. poll_new_all_results.json: 14 results from first poll (10 mix_pass + 4 state=3)
const r1 = JSON.parse(fs.readFileSync(DIR + '/.poll_new_all_results.json', 'utf8'));
// 2. poll_failed5_results.json: the final poll results for all retries
const r2_text = fs.readFileSync(DIR + '/.poll_failed4_results.json', 'utf8');
const r2 = JSON.parse(r2_text);
// 3. Manual last poll results
const r3 = [
  { name: 'mix_jq_best9f_csi1000_k10', state: '2', algoReturnPct: '0.00%', tradeCount: 61 },
  { name: 'mix_jq_v9_hs300_backtest', state: '2', algoReturnPct: '-0.09%', tradeCount: 61 },
];

// Merge: take the latest poll result for each name
const merged = new Map();
for (const r of [...r1, ...r2, ...r3]) {
  if (r.name) merged.set(r.name, r);
}

// Print results
const results = Array.from(merged.entries())
  .filter(([_, v]) => v.backtestId || v.algoReturnPct !== null)
  .sort((a, b) => {
    const ra = parseFloat(a[1].algoReturnPct || '0');
    const rb = parseFloat(b[1].algoReturnPct || '0');
    return rb - ra;
  });

console.log('=== 最终结果: 18 个新策略总表 ===\n');
console.log('策略名'.padEnd(48) + '| 状态 | 收益     | 交易数     |');
console.log('-'.repeat(90));
for (const [name, data] of results) {
  const state = data.state || '?';
  const ret = (data.algoReturnPct || 'N/A').padEnd(8);
  const trades = String(data.tradeCount != null ? data.tradeCount : 0).padStart(5);
  console.log(name.padEnd(48) + '| ' + state.padEnd(4) + ' | ' + ret + ' | ' + trades);
}

console.log('\n=== 成功率: ' + results.filter(([_,v]) => v.state === '2').length + '/' + results.length + ' ===\n');

// Also include the original 10 jukuan_mix for comparison
console.log('\n=== 新增 18 个策略详细结果 ===');
for (const [name, data] of results) {
  console.log('  ' + name + ': ' + (data.algoReturnPct || 'N/A') + ' (state=' + data.state + ', trades=' + data.tradeCount + ')');
}

// Summary for the user: positive returns
console.log('\n=== 正收益策略 ===');
for (const [name, data] of results.filter(([_,v]) => {
  const r = parseFloat(v.algoReturnPct);
  return !isNaN(r) && r > 0 && v.state === '2';
})) {
  console.log('  ✅ ' + name + ': ' + data.algoReturnPct);
}

console.log('\n=== 运行成功(state=2) ===');
for (const [name, data] of results.filter(([_,v]) => v.state === '2')) {
  console.log('  ✓ ' + name + ': ' + (data.algoReturnPct || 'N/A'));
}
