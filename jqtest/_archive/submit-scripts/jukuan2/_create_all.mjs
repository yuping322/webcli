#!/usr/bin/env node
import fs from 'node:fs';
import path from 'node:path';
import { ensureJoinQuantSession } from '/Users/fengzhi/Downloads/git/webcli/node_api/examples/joinquant_strategy/request/ensure-session.js';
import { JoinQuantStrategyClient } from '/Users/fengzhi/Downloads/git/webcli/node_api/examples/joinquant_strategy/request/joinquant-strategy-client.js';
import { createNewStockStrategy, launchBrowserWithSession } from '/Users/fengzhi/Downloads/git/webcli/node_api/joinquant_strategy/utils/browser-session.js';

const STRATEGIES = [
  { name: 'jukuan2_f7_f15_resonance',  file: 'f7_f15_resonance.py' },
  { name: 'jukuan2_rolling_ic_fusion_v4', file: 'rolling_ic_fusion_v4.py' },
  { name: 'jukuan2_fusion_s5_v8_lhb', file: 'fusion_s5_v8_lhb.py' },
  { name: 'jukuan2_s5_lowvol_momentum', file: 's5_lowvol_momentum.py' },
  { name: 'jukuan2_s4_ohlcv',          file: 's4_ohlcv.py' },
  { name: 'jukuan2_f15_moneyflow',     file: 'f15_moneyflow.py' },
  { name: 'jukuan2_f7_52w_high',       file: 'f7_52w_high.py' },
  { name: 'jukuan2_m6_positive_alpha', file: 'm6_positive_alpha.py' },
  { name: 'jukuan2_v8_s2_multi_alpha', file: 'v8_s2_multi_alpha.py' },
  { name: 'jukuan2_v20_alpha_system',  file: 'v20_alpha_system.py' },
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
      const code = fs.readFileSync(path.join('/Users/fengzhi/Downloads/git/webcli/jqtest/jukuan2', strat.file), 'utf8');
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

fs.writeFileSync('/Users/fengzhi/Downloads/git/webcli/jqtest/jukuan2/.algorithm_ids.json',
  JSON.stringify(results, null, 2));
fs.writeFileSync('/Users/fengzhi/Downloads/git/webcli/jqtest/jukuan2/.create_errors.json',
  JSON.stringify(errors, null, 2));
console.log(JSON.stringify({ created: results.length, errors: errors.length, results, errors }, null, 2));
