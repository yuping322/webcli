#!/usr/bin/env node
import fs from 'node:fs';
import path from 'node:path';
import { ensureJoinQuantSession } from './joinquant_strategy/request/ensure-session.js';
import { JoinQuantStrategyClient } from './joinquant_strategy/request/joinquant-strategy-client.js';
import { sleep } from './joinquant_strategy/utils/cli.js';

const STRATEGY_DIR = '/Users/fengzhi/Downloads/git/webcli/jqtest/jukuan';
const MAPPING_FILE = path.join(STRATEGY_DIR, '.algorithm_ids.json');
const OUT_FILE = path.join(STRATEGY_DIR, '.short_results.json');

const ORDER = [
  ['jukuan_sw6_vp_sector', 'sw6_vp_sector_strategy.py'],
  ['jukuan_wq_three_factors', 'wq_three_factors.py'],
  ['jukuan_csi1000_lowvol_stable', 'csi1000_lowvol_stable.py'],
  ['jukuan_best_v4_12factors', 'best_v4_12factors.py'],
  ['jukuan_month_end_effect', 'month_end_effect.py'],
  ['jukuan_hs300_orthogonal', 'hs300_orthogonal_factors.py'],
  ['jukuan_v7_close_amount_neut', 'v7_close_amount_neut.py'],
  ['jukuan_b_group_fundamental', 'b_group_fundamental.py'],
  ['jukuan_wq6_csi2000_k30', 'wq6_csi2000_k30.py'],
  ['jukuan_mom_lowvol_csi500', 'mom_lowvol_csi500.py'],
];

async function main() {
  await ensureJoinQuantSession({ headed: false });
  const client = new JoinQuantStrategyClient();
  const mapping = JSON.parse(fs.readFileSync(MAPPING_FILE, 'utf8'));
  const submitted = [];

  // Submit all with short period
  for (const [name, file] of ORDER) {
    const entry = mapping[name];
    if (!entry) continue;
    const code = fs.readFileSync(path.join(STRATEGY_DIR, file), 'utf8');
    const algId = entry.algorithmId;

    for (let retry = 0; retry < 10; retry++) {
      try {
        const ctx = await client.getStrategyContext(algId);
        await client.saveStrategy(algId, name, code, ctx);
        const build = await client.runBacktest(algId, code, {
          startTime: '2026-03-20', endTime: '2026-06-21',
          baseCapital: '1000000', frequency: 'day'
        }, { ...ctx, name });
        submitted.push({ name, backtestId: build.backtestId, ctx: { ...ctx, name } });
        process.stdout.write(`✓ ${name.slice(7).padEnd(28)} ${build.backtestId}\n`);
        break;
      } catch (e) {
        if (e.message.includes('最多2个') || e.message.includes('50000')) {
          await sleep(30000);
        } else {
          process.stdout.write(`✗ ${name}: ${e.message.slice(0, 80)}\n`);
          break;
        }
      }
    }
    await sleep(1000);
  }

  // Poll
  const MAX = 600000;
  const start = Date.now();

  while (Date.now() - start < MAX) {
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
          console.log(`✓ ${bt.name.slice(7).padEnd(28)} DONE ret=${bt.ovLast?.toFixed(2)}% trades=${bt.count}`);
        }
      } catch {}
    }
    if (allDone) break;
    await sleep(15000);
  }

  // Report all (read data even at state=2)
  for (const bt of submitted) {
    if (bt.state === '3') continue;
    try {
      const result = await client.getBacktestResult(bt.backtestId, bt.ctx);
      bt.state = result?.data?.state;
      const res = result?.data?.result || {};
      bt.count = res.count;
      const ov = res.overallReturn?.value || [];
      const bm = res.benchmark?.value || [];
      bt.ovNonZero = ov.filter(v => v !== 0).length;
      bt.ovLast = ov.length > 0 ? ov[ov.length - 1] : undefined;
      bt.bmLast = bm.length > 0 ? bm[bm.length - 1] : undefined;
    } catch {}
  }

  console.log('\n' + '='.repeat(85));
  console.log('SHORT BACKTEST RESULTS (2026-03-20 ~ 2026-06-21)');
  console.log('='.repeat(85));
  console.log(`${'策略'.padEnd(26)} ${'收益%'.padEnd(10)} ${'交易'.padEnd(6)} ${'收益非零'.padEnd(10)} ${'基准%'.padEnd(10)}`);
  console.log('-'.repeat(62));

  for (const bt of submitted) {
    const ret = bt.ovLast !== undefined ? bt.ovLast.toFixed(2) : '0.00';
    const nz = String(bt.ovNonZero ?? 0);
    const bm = bt.bmLast !== undefined ? bt.bmLast.toFixed(2) : '-';
    const ct = String(bt.count ?? '-');
    const name = bt.name.slice(7).padEnd(26);
    console.log(`${name} ${ret.padEnd(10)} ${ct.padEnd(6)} ${nz.padEnd(10)} ${bm.padEnd(10)}`);
  }

  fs.writeFileSync(OUT_FILE, JSON.stringify(submitted, null, 2));
}

main().catch(e => { console.error('Fatal:', e); process.exit(1); });
