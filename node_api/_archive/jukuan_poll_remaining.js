#!/usr/bin/env node
import fs from 'node:fs';
import { ensureJoinQuantSession } from './joinquant_strategy/request/ensure-session.js';
import { JoinQuantStrategyClient } from './joinquant_strategy/request/joinquant-strategy-client.js';
import { sleep } from './joinquant_strategy/utils/cli.js';

const RESULT_FILE = '/Users/fengzhi/Downloads/git/webcli/jqtest/jukuan/.batch_v2_results.json';
const OUT_FILE = '/Users/fengzhi/Downloads/git/webcli/jqtest/jukuan/.final_polled.json';

async function main() {
  await ensureJoinQuantSession({ headed: false });
  const client = new JoinQuantStrategyClient();
  const running = JSON.parse(fs.readFileSync(RESULT_FILE, 'utf8'));

  const MAX_WAIT = 7200000; // 2h total
  const POLL_INTERVAL = 45000; // 45s
  const start = Date.now();

  while (Date.now() - start < MAX_WAIT) {
    const elapsed = Math.floor((Date.now() - start) / 60000);
    let allDone = true;

    for (const r of running) {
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
          r.bmFirst = bm.length > 0 ? bm[0] : undefined;
          r.bmLast = bm.length > 0 ? bm[bm.length - 1] : undefined;
          console.log(`[${elapsed}m] ✓ ${r.name}: DONE (trades=${r.count}, ret=${r.ovLast})`);
        } else if (state === '4') {
          console.log(`[${elapsed}m] ✗ ${r.name}: FAILED`);
        } else {
          const log = await client.getLog(r.backtestId).catch(() => ({ data: { logArr: [] } }));
          const errCount = (log?.data?.logArr || []).filter(l => l.includes('ERROR')).length;
          process.stdout.write(`[${elapsed}m] ${r.name}: state=${state}, ${errCount} errs\n`);
        }

        fs.writeFileSync(OUT_FILE, JSON.stringify(running, null, 2));
      } catch (e) {
        process.stdout.write(`[${elapsed}m] ${r.name}: err=${e.message.slice(0, 40)}\n`);
      }
    }

    if (allDone) { console.log('\nAll done!'); break; }
    await sleep(POLL_INTERVAL);
  }

  // Print
  console.log('\n' + '='.repeat(80));
  console.log('FINAL RESULTS');
  console.log('='.repeat(80));
  for (const r of running) {
    const name = r.name.slice(7).padEnd(28);
    const st = (r.state === '3' ? 'done' : r.state || '?').padEnd(6);
    const ct = String(r.count ?? '-').padEnd(6);
    const ret = r.ovLast !== undefined ? r.ovLast.toFixed(4) : '-';
    const bm = r.bmLast !== undefined ? r.bmLast.toFixed(4) : '-';
    console.log(`${name} ${st} trades=${ct} ret=${ret} bm=${bm}`);
  }
  console.log(`\nSaved to ${OUT_FILE}`);
}

main().catch(e => { console.error('Fatal:', e); process.exit(1); });
