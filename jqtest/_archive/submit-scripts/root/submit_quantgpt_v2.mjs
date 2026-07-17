import fs from 'node:fs';
import path from 'node:path';
import { ensureJoinQuantSession } from '/Users/fengzhi/Downloads/git/webcli/node_api/examples/joinquant_strategy/request/ensure-session.js';
import { JoinQuantStrategyClient } from '/Users/fengzhi/Downloads/git/webcli/node_api/examples/joinquant_strategy/request/joinquant-strategy-client.js';
import { createNewStockStrategy, launchBrowserWithSession } from '/Users/fengzhi/Downloads/git/webcli/node_api/joinquant_strategy/utils/browser-session.js';

const ROOT = '/Users/fengzhi/Downloads/git/webcli/jqtest';
const DIR_MIX = path.join(ROOT, 'jukuan_mix');
const sleep = (ms) => new Promise(r => setTimeout(r, ms));

const STRATEGIES = [
  { name: 'quantgpt_v2_real_csi1000', file: 'quantgpt_v2_real_csi1000.py', dir: DIR_MIX },
  { name: 'quantgpt_v2_real_hs300',   file: 'quantgpt_v2_real_hs300.py',   dir: DIR_MIX },
];

// 1 年回测
const YEAR_CONFIG = {
  startTime: '2025-07-01',
  endTime: '2026-06-30',
  baseCapital: 1000000,
  frequency: 'day',
};

await ensureJoinQuantSession({ headed: false, headless: true });
const client = new JoinQuantStrategyClient();

// 检查是否已存在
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

const results = [];
const errors = [];

try {
  for (const strat of STRATEGIES) {
    console.log(`\n--- ${strat.name} ---`);
    const code = fs.readFileSync(path.join(strat.dir, strat.file), 'utf8');
    let algoId = existingMap[strat.name];

    if (algoId) {
      console.log(`  已存在 algoId=${algoId}, 更新代码...`);
      const ctx = await client.getStrategyContext(algoId);
      await client.saveStrategy(algoId, strat.name, code, ctx);
      console.log(`  代码更新成功`);
    } else {
      console.log(`  不存在, 创建新策略...`);
      const created = await createNewStockStrategy({ page, browserContext: context });
      algoId = created.algorithmId;
      console.log(`  创建成功 algoId=${algoId}`);
      const ctx = await client.getStrategyContext(algoId);
      await client.saveStrategy(algoId, strat.name, code, ctx);
      console.log(`  代码保存成功`);
    }

    await sleep(5000);

    const ctx = await client.getStrategyContext(algoId);
    const r = await client.runBacktest(algoId, code, YEAR_CONFIG, ctx);
    const btId = r?.backtestId || r?.data?.backtestId || r?.data?.id || r?.id;
    console.log(`  SUBMITTED btId=${btId}`);
    results.push({ name: strat.name, algorithmId: algoId, btId });
    await sleep(10000);
  }
} finally {
  await browser.close().catch(() => {});
}

fs.writeFileSync(path.join(ROOT, '.submitted_quantgpt_v2.json'), JSON.stringify(results, null, 2));
console.log('\nDone. Submitted:', results.length);
