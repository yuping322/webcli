#!/usr/bin/env node
import fs from 'node:fs';
import path from 'node:path';
import { ensureJoinQuantSession } from './joinquant_strategy/request/ensure-session.js';
import { JoinQuantStrategyClient } from './joinquant_strategy/request/joinquant-strategy-client.js';
import { sleep } from './joinquant_strategy/utils/cli.js';

const STRATEGY_DIR = '/Users/fengzhi/Downloads/git/webcli/jqtest/jukuan';
const MAPPING_FILE = path.join(STRATEGY_DIR, '.algorithm_ids.json');
const OUT_FILE = path.join(STRATEGY_DIR, '.historical_results.json');
const START = '2023-01-01';
const END = '2025-12-31';
const CAPITAL = '1000000';

const ORDER = [
  ['jukuan_sw6_vp_sector', 'a006b2c3368c6761d02fb651dc6ee19c'],
  ['jukuan_wq_three_factors', 'fcb9c60dc65d200c70faed99ff7666f6'],
  ['jukuan_csi1000_lowvol_stable', '46a32c4ab287908f5bfae4d93e4b7bb7'],
  ['jukuan_best_v4_12factors', '766fb3467b60b75216bdab20ffe1493b'],
  ['jukuan_month_end_effect', 'f2fecd80029b2d7b4dc3b541df735404'],
  ['jukuan_hs300_orthogonal', 'd99f3a49bdf4e94c34c5429cc9874880'],
  ['jukuan_v7_close_amount_neut', '3c2b15f6cea6073ac0355bed8e9bb741'],
  ['jukuan_b_group_fundamental', '474b0ae3eb6fb7bfce4e314073138001'],
  ['jukuan_wq6_csi2000_k30', '2aca2451dbd9b2c87a4be351c2c4dc1f'],
  ['jukuan_mom_lowvol_csi500', 'c2a368ae76f9529a91fd96fdbb9ca4fc'],
];

async function main() {
  await ensureJoinQuantSession({ headed: false });
  const client = new JoinQuantStrategyClient();
  const mapping = JSON.parse(fs.readFileSync(MAPPING_FILE, 'utf8'));

  // Phase 1: Submit all, retrying on concurrent limit
  const submitted = [];
  for (const [name, algId] of ORDER) {
    const entry = mapping[name];
    const file = entry.file;
    const code = fs.readFileSync(path.join(STRATEGY_DIR, file), 'utf8');

    console.log(`Submit ${name}...`);
    for (let retry = 0; retry < 10; retry++) {
      try {
        const ctx = await client.getStrategyContext(algId);
        await client.saveStrategy(algId, name, code, ctx);
        const build = await client.runBacktest(algId, code, {
          startTime: START, endTime: END, baseCapital: CAPITAL, frequency: 'day'
        }, { ...ctx, name });
        submitted.push({ name, backtestId: build.backtestId, ctx: { ...ctx, name } });
        console.log(`  ✓ ${build.backtestId}`);
        break;
      } catch (e) {
        if (e.message.includes('最多2个') || e.message.includes('50000')) {
          console.log(`  ⏳ concurrent limit, waiting 60s...`);
          await sleep(60000);
        } else {
          console.log(`  ✗ ${e.message.slice(0, 100)}`);
          break;
        }
      }
    }
    await sleep(2000);
  }

  console.log(`\nSubmitted: ${submitted.length}/${ORDER.length}`);

  // Phase 2: Poll until all done
  const MAX_WAIT = 7200000;
  const startTime = Date.now();

  while (Date.now() - startTime < MAX_WAIT) {
    const elapsed = Math.floor((Date.now() - startTime) / 60000);
    let allDone = true;

    for (const bt of submitted) {
      if (bt.state === '3' || bt.state === '4') continue;
      allDone = false;

      try {
        const result = await client.getBacktestResult(bt.backtestId, bt.ctx);
        bt.state = result?.data?.state;
        const res = result?.data?.result || {};

        if (bt.state === '3') {
          bt.count = res.count;
          const ov = res.overallReturn?.value || [];
          const bm = res.benchmark?.value || [];
          bt.ovNonZero = ov.filter(v => v !== 0).length;
          bt.ovLast = ov.length > 0 ? ov[ov.length - 1] : undefined;
          bt.bmLast = bm.length > 0 ? bm[bm.length - 1] : undefined;
          console.log(`[${elapsed}m] ✓ ${bt.name}: DONE (trades=${bt.count}, ret=${bt.ovLast})`);
        } else if (bt.state === '4') {
          console.log(`[${elapsed}m] ✗ ${bt.name}: FAILED`);
        } else {
          process.stdout.write(`[${elapsed}m] ${bt.name}: state=${bt.state}\n`);
        }
        fs.writeFileSync(OUT_FILE, JSON.stringify(submitted, null, 2));
      } catch (e) {
        process.stdout.write(`[${elapsed}m] ${bt.name}: err=${e.message.slice(0, 40)}\n`);
      }
    }

    if (allDone) { console.log('\nAll done!'); break; }
    await sleep(30000);
  }

  // Summary
  console.log('\n' + '='.repeat(90));
  console.log('HISTORICAL BACKTEST RESULTS (2023-2025)');
  console.log('='.repeat(90));
  for (const bt of submitted) {
    const s = bt.state === '3' ? 'DONE' : bt.state || '?';
    const ret = bt.ovLast !== undefined ? (bt.ovLast * 100).toFixed(2) + '%' : '-';
    const bm = bt.bmLast !== undefined ? (bt.bmLast * 100).toFixed(2) + '%' : '-';
    const nz = String(bt.ovNonZero ?? '-');
    console.log(`${bt.name.slice(7).padEnd(28)} ${s.padEnd(6)} trades=${String(bt.count ?? '-').padEnd(6)} ret=${ret.padEnd(10)} nz=${nz.padEnd(6)} bm=${bm}`);
  }
}

main().catch(e => { console.error('Fatal:', e); process.exit(1); });
