#!/usr/bin/env node
import fs from 'node:fs';
import path from 'node:path';
import { ensureJoinQuantSession } from '/Users/fengzhi/Downloads/git/webcli/node_api/examples/joinquant_strategy/request/ensure-session.js';
import { JoinQuantStrategyClient } from '/Users/fengzhi/Downloads/git/webcli/node_api/examples/joinquant_strategy/request/joinquant-strategy-client.js';

const ROOT = '/Users/fengzhi/Downloads/git/webcli/jqtest/jukuan';
const IDS = JSON.parse(fs.readFileSync(path.join(ROOT,'.algorithm_ids.json'),'utf8'));
const TARGETS = ['jukuan_alpha_zoo_top3_csi1000', 'jukuan_moneyflow_atr_davol_csi1000', 'jukuan_final_alpha_v7_csi500', 'jukuan_north_smart_money_hs300'];

await ensureJoinQuantSession({ headed: false, headless: true });
const client = new JoinQuantStrategyClient();
for (const name of TARGETS) {
  const algo = IDS[name];
  if (!algo) continue;
  try {
    const ctx = await client.getStrategyContext(algo.algorithmId);
    console.log(`${name}: context keys=${Object.keys(ctx || {}).slice(0,15)}`);
    console.log(`  typeof code=${typeof ctx.code}, has code=${!!ctx.code}, has codeStr=${!!ctx.codeStr}`);
    if (ctx.code) { fs.writeFileSync(path.join(ROOT, algo.file), ctx.code); console.log(`  SAVED ${algo.file}`); }
    if (ctx.codeStr) { fs.writeFileSync(path.join(ROOT, algo.file), ctx.codeStr); console.log(`  SAVED (from codeStr) ${algo.file}`); }
    // Also try getting backtest page to find the code
    console.log(`  sample: ${JSON.stringify(ctx).substring(0,500)}`);
  } catch (e) {
    console.log(`${name}: ERROR ${String(e).substring(0,200)}`);
  }
}
