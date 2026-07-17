#!/usr/bin/env node
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'url';
import { ensureJoinQuantSession } from '/Users/fengzhi/Downloads/git/webcli/node_api/examples/joinquant_strategy/request/ensure-session.js';
import { JoinQuantStrategyClient } from '/Users/fengzhi/Downloads/git/webcli/node_api/examples/joinquant_strategy/request/joinquant-strategy-client.js';
import { createNewStockStrategy, launchBrowserWithSession } from '/Users/fengzhi/Downloads/git/webcli/node_api/joinquant_strategy/utils/browser-session.js';

const DIR = '/Users/fengzhi/Downloads/git/webcli/jqtest/jukuan_mix';
const STRATEGIES = [
  { name: 'v4_dividend_lowvol_hs300', file: 'dividend_lowvol_hs300.py' },
  { name: 'v4_low_drawdown_defensive_hs300', file: 'low_drawdown_defensive_hs300.py' },
  { name: 'v4_s5_lowvol_momentum', file: 's5_lowvol_momentum.py' },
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
      const code = fs.readFileSync(path.join(DIR, strat.file), 'utf8');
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
    await new Promise(r => setTimeout(r, 10000));
  }
} finally {
  await browser.close().catch(() => {});
}

const resultFile = path.join(DIR, '.algorithm_ids_new.json');
if (results.length > 0) {
  fs.writeFileSync(resultFile, JSON.stringify(results, null, 2));
  console.log(`Created ${results.length} algos → saved to ${resultFile}`);
} else {
  console.log('No algos created');
}
