#!/usr/bin/env node
// Create algorithm IDs for 4 v3 hybrid (in jukuan_mix) + 3 fusion (in jukuan4_fusion)
// Usage: node _create_v3_fusion.mjs
import fs from 'node:fs';
import path from 'node:path';
import { ensureJoinQuantSession } from '/Users/fengzhi/Downloads/git/webcli/node_api/examples/joinquant_strategy/request/ensure-session.js';
import { JoinQuantStrategyClient } from '/Users/fengzhi/Downloads/git/webcli/node_api/examples/joinquant_strategy/request/joinquant-strategy-client.js';
import { createNewStockStrategy, launchBrowserWithSession } from '/Users/fengzhi/Downloads/git/webcli/node_api/joinquant_strategy/utils/browser-session.js';

const ROOT = '/Users/fengzhi/Downloads/git/webcli/jqtest';
const STRATEGIES = [
  // 4 v3 hybrid (in jukuan_mix)
  { name: 'v3_alpha_zoo_top3_csi1000',      file: '../jukuan_mix/alpha_zoo_top3_csi1000_v3.py' },
  { name: 'v3_moneyflow_atr_davol_csi1000', file: '../jukuan_mix/moneyflow_atr_davol_csi1000_v3.py' },
  { name: 'v3_final_alpha_v7_csi500',       file: '../jukuan_mix/final_alpha_v7_csi500_v3.py' },
  { name: 'v3_north_smart_money_hs300',     file: '../jukuan_mix/north_smart_money_hs300_v3.py' },
  // 3 fusion (in jukuan4_fusion)
  { name: 'fusion_regime_router',           file: 'fusion_regime_router.py' },
  { name: 'fusion_zoo_lhb_crossflow',       file: 'fusion_zoo_lhb_crossflow.py' },
  { name: 'fusion_event_v8_sw6',            file: 'fusion_event_v8_sw6.py' },
];

await ensureJoinQuantSession({ headed: false, headless: true });
const client = new JoinQuantStrategyClient();
const results = [];
const errors = [];

const { browser, context, page } = await launchBrowserWithSession({
  browserArgs: ['--disable-blink-features=AutomationControlled'],
  contextOptions: {
    userAgent: 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/123.0.0.0 Safari/537.36',
    viewport: { width: 1280, height: 720 }
  }
});

try {
  for (const strat of STRATEGIES) {
    process.stderr.write(`[create] ${strat.name} ... `);
    try {
      const code = fs.readFileSync(path.join(ROOT, 'jukuan4_fusion', strat.file), 'utf8');
      const created = await createNewStockStrategy({ page, browserContext: context });
      const algorithmId = created.algorithmId;
      const ctx = await client.getStrategyContext(algorithmId);
      await client.saveStrategy(algorithmId, strat.name, code, ctx);
      results.push({ name: strat.name, file: strat.file, algorithmId });
      process.stderr.write(`OK ${algorithmId}\n`);
    } catch (e) {
      errors.push({ name: strat.name, error: e.message });
      process.stderr.write(`FAIL ${e.message}\n`);
    }
    await new Promise(r => setTimeout(r, 8000));
  }
} finally {
  await browser.close().catch(() => {});
}

fs.writeFileSync(path.join(ROOT, 'jukuan4_fusion', '.algorithm_ids.json'),
  JSON.stringify(results, null, 2));
fs.writeFileSync(path.join(ROOT, 'jukuan4_fusion', '.create_errors.json'),
  JSON.stringify(errors, null, 2));
console.log(JSON.stringify({ created: results.length, errors: errors.length }, null, 2));
