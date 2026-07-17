#!/usr/bin/env node
import fs from 'node:fs';
import { ensureJoinQuantSession } from './joinquant_strategy/request/ensure-session.js';
import { JoinQuantStrategyClient } from './joinquant_strategy/request/joinquant-strategy-client.js';
import { sleep } from './joinquant_strategy/utils/cli.js';

// Known backtestIds from the batch submit (printed to console)
const BACKTESTS = [
  { name: 'jukuan_sw6_vp_sector',        id: '040ed8ec4e754d659f9b33cc80d69aa8' },
  { name: 'jukuan_wq_three_factors',     id: '18cdc44c45b633edcff390ecc5a85a44' },
  { name: 'jukuan_csi1000_lowvol_stable', id: '34330adb1c3f3bfdff6ad380eeab8305' },
  { name: 'jukuan_best_v4_12factors',    id: 'a2366cf679b1d939c9e4f1a0ca9f930f' },
  { name: 'jukuan_month_end_effect',     id: 'fb1f3cc952f8d7d19683ddcc75fe486a' },
  { name: 'jukuan_hs300_orthogonal',     id: '2bef003c6fb4a1638c256a0500b7605e' },
  { name: 'jukuan_v7_close_amount_neut', id: '607633b011ba551b664632ec581a371d' },
  { name: 'jukuan_b_group_fundamental',  id: 'f8d74288a178f60612634a549d621210' },
  { name: 'jukuan_wq6_csi2000_k30',     id: '28cd2d270595c8a4963d10cbc8545d99' },
  { name: 'jukuan_mom_lowvol_csi500',   id: '5219b359f9c646c2147dccc9920b556c' },
];

async function main() {
  await ensureJoinQuantSession({ headed: false });
  const client = new JoinQuantStrategyClient();

  // Get context for one strategy - the token is the same for all
  const algorithmId = 'a006b2c3368c6761d02fb651dc6ee19c';
  const ctx = await client.getStrategyContext(algorithmId);

  const OUT = '/Users/fengzhi/Downloads/git/webcli/jqtest/jukuan/.final_polled.json';
  const MAX_WAIT = 7200000;
  const POLL = 45000;
  const start = Date.now();

  for (const bt of BACKTESTS) bt.ctx = ctx;

  while (Date.now() - start < MAX_WAIT) {
    const elapsed = Math.floor((Date.now() - start) / 60000);
    let allDone = true;

    for (const bt of BACKTESTS) {
      if (bt.state === '3' || bt.state === '4') continue;
      allDone = false;

      try {
        const result = await client.getBacktestResult(bt.id, bt.ctx);
        const state = result?.data?.state;
        bt.state = state;
        const res = result?.data?.result || {};

        if (state === '3') {
          bt.count = res.count;
          const ov = res.overallReturn?.value || [];
          const bm = res.benchmark?.value || [];
          bt.ovNonZero = ov.filter(v => v !== 0).length;
          bt.ovLast = ov.length > 0 ? ov[ov.length - 1] : undefined;
          bt.bmLast = bm.length > 0 ? bm[bm.length - 1] : undefined;
          console.log(`[${elapsed}m] ✓ ${bt.name}: DONE (trades=${bt.count}, ret=${bt.ovLast})`);
        } else if (state === '4') {
          console.log(`[${elapsed}m] ✗ ${bt.name}: FAILED`);
        } else {
          const log = await client.getLog(bt.id).catch(() => ({ data: { logArr: [] } }));
          const errs = (log?.data?.logArr || []).filter(l => l.includes('ERROR')).length;
          process.stdout.write(`[${elapsed}m] ${bt.name}: state=${state}, ${errs} errs\n`);
        }
        fs.writeFileSync(OUT, JSON.stringify(BACKTESTS, null, 2));
      } catch (e) {
        process.stdout.write(`[${elapsed}m] ${bt.name}: err=${e.message.slice(0, 40)}\n`);
      }
    }

    if (allDone) { console.log('\n✓ All backtests completed!'); break; }
    await sleep(POLL);
  }

  console.log('\n' + '='.repeat(90));
  console.log('FINAL RESULTS');
  console.log('='.repeat(90));
  for (const bt of BACKTESTS) {
    const s = bt.state === '3' ? 'DONE' : bt.state === '4' ? 'FAIL' : (bt.state || '?');
    const ret = bt.ovLast !== undefined ? (bt.ovLast * 100).toFixed(2) + '%' : '-';
    const bm = bt.bmLast !== undefined ? (bt.bmLast * 100).toFixed(2) + '%' : '-';
    console.log(`${bt.name.slice(7).padEnd(28)} ${s.padEnd(6)} trades=${String(bt.count ?? '-').padEnd(6)} ret=${ret.padEnd(10)} bm=${bm}`);
  }
}

main().catch(e => { console.error('Fatal:', e); process.exit(1); });
