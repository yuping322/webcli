// 汇总所有历史 poll + 提交数据,生成总表(包含 v3)
import fs from 'node:fs';
import path from 'node:path';

const ROOT = '/Users/fengzhi/Downloads/git/webcli/jqtest';

// 收集所有 poll/submitted 文件
const allFiles = fs.readdirSync(ROOT).filter(f => f.startsWith('.') && f.endsWith('.json') && (f.includes('poll') || f.includes('submitted') || f.includes('results') || f.includes('v2_results') || f.includes('v3_results')));
console.log('找到的 JSON 文件:', allFiles.length, '个');

// 平台名映射(从 JQ 已知的策略名)
const POOL_MAP = {
  'csi1000': 'CSI1000 (000852.XSHG)',
  'hs300': 'HS300 (000300.XSHG)',
  'csi500': 'CSI500 (000905.XSHG)',
  'sw6': 'SW6 (申万6行业)',
};

// 策略池推断
function inferPool(name) {
  const n = name.toLowerCase();
  if (n.includes('csi1000') || n.includes('csi1000')) return POOL_MAP.csi1000;
  if (n.includes('hs300') || n.includes('hsgt')) return POOL_MAP.hs300;
  if (n.includes('csi500')) return POOL_MAP.csi500;
  if (n.includes('sw6')) return POOL_MAP.sw6;
  return 'multi/其他';
}

// 合并所有结果
const merged = {};

for (const f of allFiles) {
  try {
    const arr = JSON.parse(fs.readFileSync(path.join(ROOT, f), 'utf8'));
    if (!Array.isArray(arr)) continue;
    for (const x of arr) {
      const name = x.name || x.strategy;
      if (!name) continue;
      const state = x.result?.state ?? x.state;
      const ov = x.result?.ovLast ?? x.algoReturnPct ?? null;
      const ovNum = ov !== null ? parseFloat(String(ov).replace(/[^-\d.]/g, '')) : null;
      // 过滤: 没有 state=2 的跳过(但保留 -1 timeout 以便参考)
      if (state !== '2' && state !== 2) continue;
      if (ovNum === null) continue;
      // 同一策略名可能有多个 btId(短周期 vs 1年),优先取 ovLast 更接近基准的(取最大的正值或最完整的)
      const key = name;
      if (!merged[key] || Math.abs(ovNum) > Math.abs(parseFloat(String(merged[key].ovLast).replace(/[^-\d.]/g, '')) || 0)) {
        merged[key] = {
          name,
          pool: inferPool(name),
          algorithmId: x.algorithmId || '',
          backtestId: x.btId || x.backtestId || x.yearBtId || '',
          ovLast: ov,
          bm: x.result?.bm ?? x.benchmarkReturnPct ?? null,
          trades: x.result?.buys ?? x.tradeCount ?? null,
          state,
          source: f,
        };
      }
    }
  } catch (e) {
    // skip
  }
}

// 标记 1 年结果(v3 / quantgpt_best / v2)
const ONE_YEAR_SET = new Set([
  'quantgpt_v3_real_csi1000', 'quantgpt_v3_real_hs300',
  'quantgpt_v2_real_csi1000', 'quantgpt_v2_real_hs300',
  'quantgpt_best_v1_csi1000', 'quantgpt_best_v1_hs300',
]);
for (const k of Object.keys(merged)) {
  merged[k].period = ONE_YEAR_SET.has(k) ? '1年' : '2.5月';
}

// 排序: 按 ovLast 数值降序
const sorted = Object.values(merged).sort((a, b) => {
  const av = parseFloat(String(a.ovLast).replace(/[^-\d.]/g, '')) || -999;
  const bv = parseFloat(String(b.ovLast).replace(/[^-\d.]/g, '')) || -999;
  return bv - av;
});

console.log('\n=== 全部有效策略 (state=2) ===');
console.log('排名 | 策略 | 池 | algoId | btId | ovLast | 基准 | trades | 周期 | 来源');
console.log('-'.repeat(140));
for (let i = 0; i < sorted.length; i++) {
  const x = sorted[i];
  const ov = String(x.ovLast).padEnd(8);
  const algo = x.algorithmId || '-';
  const bt = x.backtestId || '-';
  const bm = x.bm || '-';
  const tr = x.trades || '-';
  console.log(`${i+1}. ${x.name} | ${x.pool} | ${algo} | ${bt} | ${ov} | ${bm} | ${tr} | ${x.period} | ${x.source}`);
}

fs.writeFileSync(path.join(ROOT, '.ALL_STRATEGIES_TABLE.json'), JSON.stringify(sorted, null, 2));
console.log(`\n共 ${sorted.length} 条已保存到 .ALL_STRATEGIES_TABLE.json`);
