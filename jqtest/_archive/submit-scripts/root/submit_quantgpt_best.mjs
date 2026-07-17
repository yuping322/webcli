import fs from 'node:fs';
import path from 'node:path';
import { ensureJoinQuantSession } from '/Users/fengzhi/Downloads/git/webcli/node_api/examples/joinquant_strategy/request/ensure-session.js';
import { JoinQuantStrategyClient } from '/Users/fengzhi/Downloads/git/webcli/node_api/examples/joinquant_strategy/request/joinquant-strategy-client.js';
import { createNewStockStrategy, launchBrowserWithSession } from '/Users/fengzhi/Downloads/git/webcli/node_api/joinquant_strategy/utils/browser-session.js';

const ROOT = '/Users/fengzhi/Downloads/git/webcli/jqtest';
const DIR_MIX = path.join(ROOT, 'jukuan_mix');
const sleep = (ms) => new Promise(r => setTimeout(r, ms));

// 两个新策略
const STRATEGIES = [
  { name: 'quantgpt_best_v1_csi1000', file: 'quantgpt_best_v1_csi1000.py', dir: DIR_MIX, pool: 'csi1000' },
  { name: 'quantgpt_best_v1_hs300',   file: 'quantgpt_best_v1_hs300.py',   dir: DIR_MIX, pool: 'hs300'   },
];

await ensureJoinQuantSession({ headed: false, headless: true });
const client = new JoinQuantStrategyClient();

// ─── 第0步：检查是否已存在 ───
const existing = await client.listStrategies();
const existingMap = {};
for (const s of existing) {
  const name = s.algorithmName || s.name || '';
  const id = s.algorithmId || s.id || '';
  existingMap[name] = id;
}
console.log(`Found ${existing.length} existing strategies.`);

const { browser, context, page } = await launchBrowserWithSession({
  browserArgs: ['--disable-blink-features=AutomationControlled'],
  contextOptions: {
    userAgent: 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36',
    viewport: { width: 1280, height: 720 }
  }
});

const createdIds = [];
const errors = [];

try {
  for (const strat of STRATEGIES) {
    const existingId = existingMap[strat.name];
    let algoId;

    if (existingId) {
      console.log(`\n[${strat.name}] 已存在 algoId=${existingId}, 直接更新代码...`);
      algoId = existingId;
      
      const code = fs.readFileSync(path.join(strat.dir, strat.file), 'utf8');
      const ctx = await client.getStrategyContext(algoId);
      await client.saveStrategy(algoId, strat.name, code, ctx);
      console.log(`[${strat.name}] 代码更新成功`);
    } else {
      console.log(`\n[${strat.name}] 不存在, 创建新策略...`);
      const code = fs.readFileSync(path.join(strat.dir, strat.file), 'utf8');
      const created = await createNewStockStrategy({ page, browserContext: context });
      algoId = created.algorithmId;
      console.log(`[${strat.name}] 创建成功 algoId=${algoId}`);

      const ctx = await client.getStrategyContext(algoId);
      await client.saveStrategy(algoId, strat.name, code, ctx);
      console.log(`[${strat.name}] 代码保存成功`);
    }

    createdIds.push({ name: strat.name, algorithmId: algoId, pool: strat.pool });
    
    // 创建/保存后等一会再提交回测
    await sleep(5000);
  }
} finally {
  await browser.close().catch(() => {});
}

// ─── 第2步：提交短周期回测 ───
console.log('\n' + '='.repeat(60));
console.log('提交短周期回测 (2026-04-01 ~ 2026-06-21)');
console.log('='.repeat(60));

// 短周期 (短) — 快速评估
const SHORT_CONFIG = {
  startTime: '2026-04-01',
  endTime: '2026-06-21',
  baseCapital: 1000000,
  frequency: 'day',
};

// 一年回测 — 与 jqtest 最佳策略对齐
const YEAR_CONFIG = {
  startTime: '2025-06-30',
  endTime: '2026-06-29',
  baseCapital: 1000000,
  frequency: 'day',
};

const results = [];

for (const s of createdIds) {
  console.log(`\n--- ${s.name} ---`);
  try {
    const code = fs.readFileSync(
      path.join(STRATEGIES.find(x => x.name === s.name).dir, 
                STRATEGIES.find(x => x.name === s.name).file), 'utf8');

    const ctx = await client.getStrategyContext(s.algorithmId);
    const r = await client.runBacktest(s.algorithmId, code, SHORT_CONFIG, ctx);
    const btId = r?.backtestId || r?.data?.backtestId || r?.data?.id || r?.id;
    console.log(`  SUBMITTED btId=${btId}`);
    results.push({ name: s.name, algorithmId: s.algorithmId, backtestId: btId, submittedAt: new Date().toISOString() });
  } catch (e) {
    console.log(`  FAIL: ${e.message.substring(0, 200)}`);
    errors.push({ name: s.name, error: e.message.substring(0, 200) });
  }
  await sleep(10000);
}

fs.writeFileSync(path.join(ROOT, '.submitted_quantgpt_best.json'), JSON.stringify(results, null, 2));
if (errors.length) {
  fs.writeFileSync(path.join(ROOT, '.submit_errors.json'), JSON.stringify(errors, null, 2));
}


// ─── 第3步：提交1年长周期回测 → 单独跑 ───
// 短周期已提交 btIds: short results saved to .submitted_quantgpt_best.json
// 这里只提交1年长周期, 结果追加到同一个文件

import { readFileSync, writeFileSync } from 'node:fs';

const ROOT_DIR = '/Users/fengzhi/Downloads/git/webcli/jqtest';
const existingResults = JSON.parse(readFileSync(path.join(ROOT_DIR, '.submitted_quantgpt_best.json'), 'utf8'));

console.log('\n' + '='.repeat(60));
console.log('提交1年长周期回测 (2025-06-30 ~ 2026-06-29)');
console.log('='.repeat(60));

for (const s of createdIds) {
  console.log(`\n--- ${s.name} (1年) ---`);
  try {
    const code = fs.readFileSync(
      path.join(STRATEGIES.find(x => x.name === s.name).dir, 
                STRATEGIES.find(x => x.name === s.name).file), 'utf8');

    const ctx = await client.getStrategyContext(s.algorithmId);
    const r = await client.runBacktest(s.algorithmId, code, YEAR_CONFIG, ctx);
    const btId = r?.backtestId || r?.data?.backtestId || r?.data?.id || r?.id;
    console.log(`  SUBMITTED btId=${btId}`);
    // append year btId to existing result
    const existing = existingResults.find(x => x.algorithmId === s.algorithmId);
    if (existing) existing.yearBtId = btId;
  } catch (e) {
    console.log(`  YEAR FAIL: ${e.message.substring(0, 200)}`);
  }
  await sleep(10000);
}

writeFileSync(path.join(ROOT_DIR, '.submitted_quantgpt_best.json'), JSON.stringify(existingResults, null, 2));
console.log('\n长周期提交完毕。');
console.log(`\nDone. Submitted ${results.length}/${createdIds.length}.`);
if (errors.length) console.log(`Errors: ${errors.length}`, errors.map(e => e.name));
