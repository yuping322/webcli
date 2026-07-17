#!/usr/bin/env node
// Create algorithm ID for v4 winners fusion (combines 4 v1 PASS into regime-router)
// Usage: node _create_v4_winner.mjs
import fs from 'node:fs';
import path from 'node:path';
import { ensureJoinQuantSession } from '/Users/fengzhi/Downloads/git/webcli/node_api/examples/joinquant_strategy/request/ensure-session.js';
import { JoinQuantStrategyClient } from '/Users/fengzhi/Downloads/git/webcli/node_api/examples/joinquant_strategy/request/joinquant-strategy-client.js';
import { createNewStockStrategy, launchBrowserWithSession } from '/Users/fengzhi/Downloads/git/webcli/node_api/joinquant_strategy/utils/browser-session.js';

const ROOT = '/Users/fengzhi/Downloads/git/webcli/jqtest/jukuan4_fusion';

await ensureJoinQuantSession({ headed: false, headless: true });
const client = new JoinQuantStrategyClient();

const { browser, context, page } = await launchBrowserWithSession({
  browserArgs: ['--disable-blink-features=AutomationControlled'],
  contextOptions: {
    userAgent: 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/123.0.0.0 Safari/537.36',
    viewport: { width: 1280, height: 720 }
  }
});

try {
  const code = fs.readFileSync(path.join(ROOT, 'fusion_v4_winners.py'), 'utf8');
  process.stderr.write('[create] fusion_v4_winners ... ');
  const created = await createNewStockStrategy({ page, browserContext: context });
  const algorithmId = created.algorithmId;
  const ctx = await client.getStrategyContext(algorithmId);
  await client.saveStrategy(algorithmId, 'fusion_v4_winners', code, ctx);
  const existing = fs.existsSync(path.join(ROOT, '.algorithm_ids.json'))
    ? JSON.parse(fs.readFileSync(path.join(ROOT, '.algorithm_ids.json'), 'utf8')) : [];
  existing.push({ name: 'fusion_v4_winners', file: 'fusion_v4_winners.py', algorithmId });
  fs.writeFileSync(path.join(ROOT, '.algorithm_ids.json'), JSON.stringify(existing, null, 2));
  process.stderr.write(`OK ${algorithmId}\n`);
  console.log(JSON.stringify({ name: 'fusion_v4_winners', algorithmId }, null, 2));
} catch (e) {
  process.stderr.write(`FAIL ${e.message}\n`);
  console.error(e);
} finally {
  await browser.close().catch(() => {});
}
