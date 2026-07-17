#!/usr/bin/env node
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { ensureJoinQuantSession } from '../../node_api/examples/joinquant_strategy/request/ensure-session.js';
import { JoinQuantStrategyClient } from '../../node_api/examples/joinquant_strategy/request/joinquant-strategy-client.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = __dirname;
const IDS_FILE = path.join(ROOT, '.algorithm_ids.json');
const OUT_FILE = path.join(ROOT, '.batch_results_latest.json');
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

const startTime = process.argv.includes('--start') ? process.argv[process.argv.indexOf('--start') + 1] : '2020-01-01';
const endTime = process.argv.includes('--end') ? process.argv[process.argv.indexOf('--end') + 1] : new Date().toISOString().slice(0, 10);
const capital = process.argv.includes('--capital') ? process.argv[process.argv.indexOf('--capital') + 1] : '1000000';
const pollMs = Number(process.argv.includes('--poll-ms') ? process.argv[process.argv.indexOf('--poll-ms') + 1] : 60000);
const maxPolls = Number(process.argv.includes('--max-polls') ? process.argv[process.argv.indexOf('--max-polls') + 1] : 120);
const only = process.argv.includes('--only') ? new Set(process.argv[process.argv.indexOf('--only') + 1].split(',')) : null;

function sleep(ms) {
  return new Promise(resolve => setTimeout(resolve, ms));
}

function extractSummary(result) {
  const data = result?.data || {};
  const resultData = data?.result || {};
  const summary = resultData?.summary || data?.summary || {};
  const backtest = resultData?.backtest || data?.backtest || {};
  const state = String(data.state || backtest.status || result?.status || '');
  return { state, summary, raw: result };
}

function isDone(summary) {
  return summary.total_returns !== undefined || summary.annualized_returns !== undefined || summary.sharpe !== undefined;
}

function isFailed(state, result) {
  const text = `${state} ${JSON.stringify(result?.data?.result?.backtest || {})} ${JSON.stringify(result?.data || {})}`.toLowerCase();
  return text.includes('fail') || text.includes('error') || text.includes('回测失败') || text.includes('编译失败');
}

async function pollResult(client, item, context) {
  for (let i = 0; i < maxPolls; i += 1) {
    const result = await client.getBacktestResult(item.backtestId, context);
    const parsed = extractSummary(result);
    if (isDone(parsed.summary) || isFailed(parsed.state, result)) {
      return { ...item, status: isDone(parsed.summary) ? 'done' : 'error', state: parsed.state, summary: parsed.summary, resultData: result?.data?.result || result?.data || {} };
    }
    console.log(`  waiting ${item.name}: ${parsed.state || 'running'} (${i + 1}/${maxPolls})`);
    await sleep(pollMs);
  }
  return { ...item, status: 'timeout' };
}

async function main() {
  const idMap = JSON.parse(fs.readFileSync(IDS_FILE, 'utf8'));
  await ensureJoinQuantSession({ headed: false, headless: true });
  const client = new JoinQuantStrategyClient();
  const results = [];

  for (const [name, file] of ORDER) {
    if (only && !only.has(name) && !only.has(file)) continue;
    const algorithmId = idMap[name]?.algorithmId;
    if (!algorithmId) throw new Error(`missing algorithmId for ${name}`);
    const code = fs.readFileSync(path.join(ROOT, file), 'utf8');
    const record = { name, file, algorithmId, startTime, endTime, capital, submittedAt: new Date().toISOString() };
    console.log(`\n== ${name} (${file}) ==`);
    try {
      const context = await client.getStrategyContext(algorithmId);
      await client.saveStrategy(algorithmId, name, code, { ...context, name });
      const build = await client.runBacktest(algorithmId, code, { startTime, endTime, baseCapital: capital, frequency: 'day' }, { ...context, name });
      record.backtestId = build.backtestId;
      console.log(`  submitted ${record.backtestId}`);
      const final = await pollResult(client, record, context);
      results.push(final);
      fs.writeFileSync(OUT_FILE, JSON.stringify(results, null, 2), 'utf8');
      console.log(`  ${final.status}`);
    } catch (error) {
      results.push({ ...record, status: 'submit_error', error: error.message });
      fs.writeFileSync(OUT_FILE, JSON.stringify(results, null, 2), 'utf8');
      console.log(`  error ${error.message}`);
    }
  }
}

main().catch(error => {
  console.error(error);
  process.exit(1);
});
