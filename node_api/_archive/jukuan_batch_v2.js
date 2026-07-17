#!/usr/bin/env node
import fs from 'node:fs';
import path from 'node:path';
import { ensureJoinQuantSession } from './joinquant_strategy/request/ensure-session.js';
import { JoinQuantStrategyClient } from './joinquant_strategy/request/joinquant-strategy-client.js';
import { sleep } from './joinquant_strategy/utils/cli.js';

const STRATEGY_DIR = '/Users/fengzhi/Downloads/git/webcli/jqtest/jukuan';
const MAPPING_FILE = path.join(STRATEGY_DIR, '.algorithm_ids.json');
const RESULT_FILE = path.join(STRATEGY_DIR, '.batch_v2_results.json');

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
  const running = [];

  // Phase 1: Submit all strategies
  console.log('=== Phase 1: Submit all 10 strategies ===\n');
  for (const [name, filePath] of ORDER) {
    const entry = mapping[name];
    if (!entry) { console.log(`Skip ${name}: no algorithmId`); continue; }

    const code = fs.readFileSync(path.join(STRATEGY_DIR, filePath), 'utf8');
    console.log(`[${name}] Submitting...`);
    
    try {
      const ctx = await client.getStrategyContext(entry.algorithmId);
      await client.saveStrategy(entry.algorithmId, name, code, ctx);
      const build = await client.runBacktest(entry.algorithmId, code, {
        startTime: '2026-03-20',
        endTime: '2026-06-21',
        baseCapital: '1000000',
        frequency: 'day'
      }, { ...ctx, name });
      
      running.push({ name, backtestId: build.backtestId, ctx: { ...ctx, name } });
      console.log(`  ✓ backtestId=${build.backtestId}`);
    } catch (e) {
      console.log(`  ✗ ${e.message.slice(0, 100)}`);
    }
    
    await sleep(3000); // small gap between submissions
  }

  console.log(`\nSubmitted ${running.length} backtests. Starting poll phase...\n`);

  // Phase 2: Poll all until done
  console.log('=== Phase 2: Poll all backtests ===\n');
  const startTime = Date.now();
  const maxWait = 7200000; // 2 hours
  const pollInterval = 30000; // 30s
  const done = [];

  while (Date.now() - startTime < maxWait) {
    const elapsed = Math.floor((Date.now() - startTime) / 60000);
    let allDone = true;

    for (const r of running) {
      if (r.state === '3' || r.state === '4') continue;
      allDone = false;

      try {
        const result = await client.getBacktestResult(r.backtestId, r.ctx);
        const state = result?.data?.state;
        r.state = state;
        r.lastResult = result?.data?.result || {};
        
        if (state === '3') {
          r.summary = result?.data?.result?.summary || {};
          r.count = r.lastResult.count;
          const ov = r.lastResult.overallReturn?.value || [];
          const bm = r.lastResult.benchmark?.value || [];
          r.ovNonZero = ov.filter(v => v !== 0).length;
          r.ovLast = ov.length > 0 ? ov[ov.length - 1] : undefined;
          r.bmFirst = bm.length > 0 ? bm[0] : undefined;
          r.bmLast = bm.length > 0 ? bm[bm.length - 1] : undefined;
          console.log(`[${elapsed}min] ${r.name}: DONE (trades=${r.count}, ret=${r.ovLast})`);
          done.push(r);
        } else if (state === '4') {
          console.log(`[${elapsed}min] ${r.name}: FAILED`);
          done.push(r);
        } else {
          // Check logs for errors
          try {
            const log = await client.getLog(r.backtestId);
            const errs = log?.data?.logArr?.filter(l => l.includes('ERROR')) || [];
            if (errs.length > 0) {
              process.stdout.write(`[${elapsed}min] ${r.name}: state=${state}, ${errs.length} errors\n`);
            } else {
              process.stdout.write(`[${elapsed}min] ${r.name}: state=${state}\n`);
            }
          } catch {
            process.stdout.write(`[${elapsed}min] ${r.name}: state=${state}\n`);
          }
        }
      } catch (e) {
        process.stdout.write(`[${elapsed}min] ${r.name}: poll_err=${e.message.slice(0, 40)}\n`);
      }
    }

    if (allDone) {
      console.log('\nAll backtests completed!');
      break;
    }

    await sleep(pollInterval);
  }

  // Phase 3: Print results
  console.log('\n' + '='.repeat(90));
  console.log('BACKTEST RESULTS');
  console.log('='.repeat(90));
  console.log(`${'策略'.padEnd(28)} ${'状态'.padEnd(8)} ${'交易'.padEnd(6)} ${'策略收益'.padEnd(10)} ${'收益非零'.padEnd(10)} ${'基准末'.padEnd(10)}`);
  console.log('-'.repeat(74));

  for (const r of [...done, ...running.filter(r => r.state !== '3' && r.state !== '4')]) {
    const name = r.name.slice(7).padEnd(28);
    const status = (r.state === '3' ? 'done' : r.state === '4' ? 'fail' : r.state || '?').padEnd(8);
    const count = String(r.count ?? '-').padEnd(6);
    const last = r.ovLast !== undefined ? r.ovLast.toFixed(4) : '-';
    const nz = String(r.ovNonZero ?? '-').padEnd(10);
    const bl = r.bmLast !== undefined ? r.bmLast.toFixed(4) : '-';
    console.log(`${name} ${status} ${count} ${last.padEnd(10)} ${nz} ${bl.padEnd(10)}`);
  }

  fs.writeFileSync(RESULT_FILE, JSON.stringify(running, null, 2));
  console.log(`\nResults saved to ${RESULT_FILE}`);
}

main().catch(e => { console.error('Fatal:', e); process.exit(1); });
