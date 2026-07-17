#!/usr/bin/env node
import fs from 'node:fs';
import path from 'node:path';
import { ensureJoinQuantSession } from '/Users/fengzhi/Downloads/git/webcli/node_api/examples/joinquant_strategy/request/ensure-session.js';
import { JoinQuantStrategyClient } from '/Users/fengzhi/Downloads/git/webcli/node_api/examples/joinquant_strategy/request/joinquant-strategy-client.js';
import { createNewStockStrategy, launchBrowserWithSession } from '/Users/fengzhi/Downloads/git/webcli/node_api/joinquant_strategy/utils/browser-session.js';

const STRATEGIES = [
  { name: 'mix_best_v4_12factors',            file: 'best_v4_12factors.py' },
  { name: 'mix_crossflow_rzye_hsgt_csi1000',  file: 'crossflow_rzye_hsgt_csi1000.py' },
  { name: 'mix_regime_k_shape_csi500',        file: 'regime_k_shape_csi500.py' },
  { name: 'mix_fusion_event_v8_sw6',          file: 'fusion_event_v8_sw6.py' },
  { name: 'mix_north_smart_money_hs300',      file: 'north_smart_money_hs300.py' },
  { name: 'mix_high_sharpe_csi500',           file: 'high_sharpe_csi500.py' },
  { name: 'mix_sw6_vp_sector_strategy',       file: 'sw6_vp_sector_strategy.py' },
  { name: 'mix_month_end_effect',             file: 'month_end_effect.py' },
  { name: 'mix_quality_value_buffett_csi500', file: 'quality_value_buffett_csi500.py' },
  { name: 'mix_mom_lowvol_csi500',            file: 'mom_lowvol_csi500.py' },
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
      const code = fs.readFileSync(path.join('/Users/fengzhi/Downloads/git/webcli/jqtest/jukuan_mix', strat.file), 'utf8');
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

fs.writeFileSync('/Users/fengzhi/Downloads/git/webcli/jqtest/jukuan_mix/.algorithm_ids.json',
  JSON.stringify(results, null, 2));
fs.writeFileSync('/Users/fengzhi/Downloads/git/webcli/jqtest/jukuan_mix/.create_errors.json',
  JSON.stringify(errors, null, 2));
console.log(JSON.stringify({ created: results.length, errors: errors.length, results, errors }, null, 2));
