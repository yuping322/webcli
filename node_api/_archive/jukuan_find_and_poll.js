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

async function main() {
  await ensureJoinQuantSession({ headed: false });
  const client = new JoinQuantStrategyClient();
  const mapping = JSON.parse(fs.readFileSync(MAPPING_FILE, 'utf8'));
  const all = [];

  console.log('=== Finding latest backtests ===\n');
  for (const name of ORDER) {
    const entry = mapping[name];
    if (!entry) { console.log(`Skip ${name}: no id`); continue; }
    try {
      const ctx = await client.getStrategyContext(entry.algorithmId);
      const bts = await client.getBacktests(entry.algorithmId);
      // Get the most recent one (last in list)
      const latest = bts[bts.length - 1];
      if (latest) {
        console.log(`${name}: backtestId=${latest.id} status=${latest.status}`);
        all.push({ name, backtestId: latest.id, ctx, status: latest.status });
      } else {
        console.log(`${name}: no backtests found`);
      }
    } catch (e) {
      console.log(`${name}: err=${e.message.slice(0, 60)}`);
    }
  }

  if (all.length === 0) { console.log('No backtests found! Exiting.'); return; }

  console.log(`\n=== Polling ${all.length} backtests ===\n`);
  const MAX_WAIT = 7200000;
  const POLL = 45000;
  const start = Date.now();
  const OUT = path.join(STRATEGY_DIR, '.final_polled.json');

  while (Date.now() - start < MAX_WAIT) {
    const elapsed = Math.floor((Date.now() - start) / 60000);
    let allDone = true;

    for (const r of all) {
      if (r.state === '3' || r.state === '4') continue;
      allDone = false;

      try {
        const result = await client.getBacktestResult(r.backtestId, r.ctx);
        const state = result?.data?.state;
        r.state = state;
        const res = result?.data?.result || {};

        if (state === '3') {
          r.count = res.count;
          const ov = res.overallReturn?.value || [];
          const bm = res.benchmark?.value || [];
          r.ovNonZero = ov.filter(v => v !== 0).length;
          r.ovLast = ov.length > 0 ? ov[ov.length - 1] : undefined;
          r.ovFirst = ov.length > 0 ? ov[0] : undefined;
          r.bmFirst = bm.length > 0 ? bm[0] : undefined;
          r.bmLast = bm.length > 0 ? bm[bm.length - 1] : undefined;
          console.log(`[${elapsed}m] ✓ ${r.name}: DONE (trades=${r.count}, ret=${r.ovLast})`);
        } else if (state === '4') {
          console.log(`[${elapsed}m] ✗ ${r.name}: FAILED`);
        } else {
          process.stdout.write(`[${elapsed}m] ${r.name}: state=${state}\n`);
        }
        fs.writeFileSync(OUT, JSON.stringify(all, null, 2));
      } catch (e) {
        process.stdout.write(`[${elapsed}m] ${r.name}: err=${e.message.slice(0, 40)}\n`);
      }
    }

    if (allDone) { console.log('\n=== All backtests completed! ==='); break; }
    await sleep(POLL);
  }

  // Summary
  console.log('\n' + '='.repeat(90));
  console.log('BACKTEST RESULTS SUMMARY');
  console.log('='.repeat(90));
  for (const r of all) {
    const s = r.state === '3' ? 'DONE' : r.state === '4' ? 'FAIL' : (r.state || '?');
    console.log(`${r.name.slice(7).padEnd(28)} ${s.padEnd(6)} trades=${String(r.count ?? '-').padEnd(6)} ret=${r.ovLast !== undefined ? r.ovLast.toFixed(4).padEnd(10) : '-'.padEnd(10)} bm_last=${r.bmLast !== undefined ? r.bmLast.toFixed(4) : '-'}`);
  }
}

main().catch(e => { console.error('Fatal:', e); process.exit(1); });
