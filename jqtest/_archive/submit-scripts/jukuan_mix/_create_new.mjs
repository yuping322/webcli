#!/usr/bin/env node
// Create algorithm IDs for 13 new jukuan_mix strategies (batch 2)
// Append results to .algorithm_ids.json
import fs from 'node:fs';
import path from 'node:path';
import { ensureJoinQuantSession } from '/Users/fengzhi/Downloads/git/webcli/node_api/examples/joinquant_strategy/request/ensure-session.js';
import { JoinQuantStrategyClient } from '/Users/fengzhi/Downloads/git/webcli/node_api/examples/joinquant_strategy/request/joinquant-strategy-client.js';
import { createNewStockStrategy, launchBrowserWithSession } from '/Users/fengzhi/Downloads/git/webcli/node_api/joinquant_strategy/utils/browser-session.js';

const DIR = '/Users/fengzhi/Downloads/git/webcli/jqtest/jukuan_mix';
const STRATEGIES = [
  { name: 'mix_low_drawdown_defensive_hs300', file: 'low_drawdown_defensive_hs300.py' },
  { name: 'mix_contrarian_smallcap_csi1000',   file: 'contrarian_smallcap_csi1000.py' },
  { name: 'mix_high_return_csi1000',           file: 'high_return_csi1000.py' },
  { name: 'mix_high_win_rate_csi500',          file: 'high_win_rate_csi500.py' },
  { name: 'mix_final_alpha_v6_mpc_pe_csi500',  file: 'final_alpha_v6_mpc_pe_csi500.py' },
  { name: 'mix_final_alpha_v7_csi1000',        file: 'final_alpha_v7_csi1000.py' },
  { name: 'mix_lhb_buy_rzye_csi1000',          file: 'lhb_buy_rzye_csi1000.py' },
  { name: 'mix_jq_sector_rotation',            file: 'jq_sector_rotation.py' },
  { name: 'mix_jq_best9f_csi1000_k10',         file: 'jq_best9f_csi1000_k10.py' },
  { name: 'mix_jq_temporal_factor_backtest',   file: 'jq_temporal_factor_backtest.py' },
  { name: 'mix_jq_v9_hs300_backtest',          file: 'jq_v9_hs300_backtest.py' },
  { name: 'mix_jq_alt_factor_backtest',        file: 'jq_alt_factor_backtest.py' },
  { name: 'mix_money_flow_dominant_csi1000',   file: 'money_flow_dominant_csi1000.py' },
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
    process.stderr.write('[create] ' + strat.name + ' ... ');
    try {
      const code = fs.readFileSync(path.join(DIR, strat.file), 'utf8');
      const created = await createNewStockStrategy({ page, browserContext: context });
      const algorithmId = created.algorithmId;
      const ctx = await client.getStrategyContext(algorithmId);
      await client.saveStrategy(algorithmId, strat.name, code, ctx);
      results.push({ name: strat.name, file: strat.file, algorithmId });
      process.stderr.write('OK ' + algorithmId + '\n');
    } catch (e) {
      errors.push({ name: strat.name, error: e.message });
      process.stderr.write('FAIL ' + e.message + '\n');
    }
    await new Promise(r => setTimeout(r, 8000));
  }
} finally {
  await browser.close().catch(() => {});
}

// Append to .algorithm_ids.json
const existing = JSON.parse(fs.readFileSync(path.join(DIR, '.algorithm_ids.json'), 'utf8'));
const merged = [...existing, ...results];
fs.writeFileSync(path.join(DIR, '.algorithm_ids.json'), JSON.stringify(merged, null, 2));
fs.writeFileSync(path.join(DIR, '.create_new_errors.json'), JSON.stringify(errors, null, 2));
console.log(JSON.stringify({ created: results.length, errors: errors.length, results, errors }, null, 2));
