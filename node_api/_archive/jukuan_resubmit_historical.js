#!/usr/bin/env node
import fs from 'node:fs';
import path from 'node:path';
import { ensureJoinQuantSession } from './joinquant_strategy/request/ensure-session.js';
import { JoinQuantStrategyClient } from './joinquant_strategy/request/joinquant-strategy-client.js';
import { sleep } from './joinquant_strategy/utils/cli.js';

const STRATEGY_DIR = '/Users/fengzhi/Downloads/git/webcli/jqtest/jukuan';
const MAPPING_FILE = path.join(STRATEGY_DIR, '.algorithm_ids.json');

const ORDER = [
  'jukuan_sw6_vp_sector',
  'jukuan_wq_three_factors',
  'jukuan_csi1000_lowvol_stable',
  'jukuan_best_v4_12factors',
  'jukuan_month_end_effect',
  'jukuan_hs300_orthogonal',
  'jukuan_v7_close_amount_neut',
  'jukuan_b_group_fundamental',
  'jukuan_wq6_csi2000_k30',
  'jukuan_mom_lowvol_csi500',
];

// Use historical period with complete data
const START = '2023-01-01';
const END = '2025-12-31';
const CAPITAL = '1000000';

async function main() {
  await ensureJoinQuantSession({ headed: false });
  const client = new JoinQuantStrategyClient({ maxRequestsPerMinute: 20 });
  const mapping = JSON.parse(fs.readFileSync(MAPPING_FILE, 'utf8'));

  const out = [];

  for (const name of ORDER) {
    const entry = mapping[name];
    if (!entry) { console.log(`Skip ${name}: no id`); continue; }

    const file = entry.file;
    const code = fs.readFileSync(path.join(STRATEGY_DIR, file), 'utf8');

    console.log(`\n=== ${name} (${START} ~ ${END}) ===`);
    try {
      const ctx = await client.getStrategyContext(entry.algorithmId);
      await client.saveStrategy(entry.algorithmId, name, code, ctx);
      const build = await client.runBacktest(entry.algorithmId, code, {
        startTime: START, endTime: END, baseCapital: CAPITAL, frequency: 'day'
      }, { ...ctx, name });
      out.push({ name, backtestId: build.backtestId, ctx, startTime: START, endTime: END });
      console.log(`  ✓ backtestId=${build.backtestId}`);
    } catch (e) {
      console.log(`  ✗ ${e.message.slice(0, 150)}`);
    }
    await sleep(2000);
  }

  console.log(`\nSubmitted ${out.length} backtests. Polling...`);
  const OUT_FILE = path.join(STRATEGY_DIR, '.historical_results.json');
  const MAX_WAIT = 3600000; // 1 hour
  const startTime = Date.now();

  while (Date.now() - startTime < MAX_WAIT) {
    const elapsed = Math.floor((Date.now() - startTime) / 60000);
    let allDone = true;

    for (const bt of out) {
      if (bt.state === '3' || bt.state === '4') continue;
      allDone = false;

      try {
        const result = await client.getBacktestResult(bt.backtestId, bt.ctx);
        const state = result?.data?.state;
        bt.state = state;
        const res = result?.data?.result || {};

        if (state === '3') {
          bt.count = res.count;
          const ov = res.overallReturn?.value || [];
          const bm = res.benchmark?.value || [];
          bt.ovNonZero = ov.filter(v => v !== 0).length;
          bt.ovLast = ov.length > 0 ? ov[ov.length - 1] : undefined;
          bt.ovMax = ov.length > 0 ? Math.max(...ov) : undefined;
          bt.ovMin = ov.length > 0 ? Math.min(...ov) : undefined;
          bt.bmLast = bm.length > 0 ? bm[bm.length - 1] : undefined;
          console.log(`[${elapsed}m] ✓ ${bt.name}: DONE (trades=${bt.count}, ret=${bt.ovLast})`);
        } else if (state === '4') {
          console.log(`[${elapsed}m] ✗ ${bt.name}: FAILED`);
        } else {
          process.stdout.write(`[${elapsed}m] ${bt.name}: state=${state}\n`);
        }
        fs.writeFileSync(OUT_FILE, JSON.stringify(out, null, 2));
      } catch (e) {
        process.stdout.write(`[${elapsed}m] ${name}: err=${e.message.slice(0, 40)}\n`);
      }
    }

    if (allDone) { console.log('\nAll done!'); break; }
    await sleep(30000);
  }

  console.log('\n' + '='.repeat(90));
  console.log('HISTORICAL BACKTEST RESULTS (2023-2025)');
  console.log('='.repeat(90));
  for (const bt of out) {
    const s = bt.state === '3' ? 'DONE' : bt.state || '?';
    const ret = bt.ovLast !== undefined ? (bt.ovLast * 100).toFixed(2) + '%' : '-';
    const max = bt.ovMax !== undefined ? (bt.ovMax * 100).toFixed(2) + '%' : '-';
    const min = bt.ovMin !== undefined ? (bt.ovMin * 100).toFixed(2) + '%' : '-';
    console.log(`${bt.name.slice(7).padEnd(28)} ${s.padEnd(6)} trades=${String(bt.count ?? '-').padEnd(6)} ret=${ret.padEnd(10)} max=${max.padEnd(10)} min=${min}`);
  }
}

main().catch(e => { console.error('Fatal:', e); process.exit(1); });
