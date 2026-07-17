// 查近一年基准指数收益
import fs from 'node:fs';
import { ensureJoinQuantSession } from '/Users/fengzhi/Downloads/git/webcli/node_api/examples/joinquant_strategy/request/ensure-session.js';
import { JoinQuantStrategyClient } from '/Users/fengzhi/Downloads/git/webcli/node_api/examples/joinquant_strategy/request/joinquant-strategy-client.js';

const TARGETS = [
  { name: 'bench_CSI1000', file: '_bench_csi1000.py', algo: 'a5a01bc2d49eb955f01e901123392aab' },
  { name: 'bench_CSI500', file: '_bench_csi500.py', algo: 'a5a01bc2d49eb955f01e901123392aab' },
  // For HS300 we need another algorithm ID - use the existing one
  { name: 'bench_HS300', file: null, algo: null },
];

const sleep = (ms) => new Promise(r => setTimeout(r, ms));

// Actually let's just submit a simple index benchmark strategy
// CSI1000 / CSI500 / HS300 benchmarks via set_benchmark
const bench_code_1000 = `def initialize(context):
    set_benchmark("000852.XSHG")
    run_daily(do_nothing, time='every_bar')
def do_nothing(context):
    pass`;

const bench_code_500 = `def initialize(context):
    set_benchmark("000905.XSHG")
    run_daily(do_nothing, time='every_bar')
def do_nothing(context):
    pass`;

const bench_code_300 = `def initialize(context):
    set_benchmark("000300.XSHG")
    run_daily(do_nothing, time='every_bar')
def do_nothing(context):
    pass`;

await ensureJoinQuantSession({ headed: false, headless: true });
const client = new JoinQuantStrategyClient();

// We need 3 separate algorithm IDs for 3 benchmarks
// Use existing ones that can be overwritten
const benchAlgos = [
  { name: 'bench_CSI1000', code: bench_code_1000, algo: 'a5a01bc2d49eb955f01e901123392aab' },   // reuse alpha_zoo
  { name: 'bench_CSI500', code: bench_code_500, algo: '3021f7c80f03ef9b966d2cbbf7dc6768' },     // reuse moneyflow
  { name: 'bench_HS300', code: bench_code_300, algo: '7a929c59b782d7daf48fcff08708d5ff' },      // reuse north_smart
];

// But wait - we just submitted v3 strategies to these same algos!
// Instead, let's check the baseline from existing backtest results
// The bench was included in the backtest results already

// Actually, let's check the poll results - each backtest already returns benchmark data
console.log("Checking v3 results...");
const subData = JSON.parse(fs.readFileSync('.diag_1y_submitted.json', 'utf8'));
subData.push({ name: 'v3_alpha_zoo_top3', backtestId: '3fc7997f34b054b4893960326ebda208', algorithmId: 'a5a01bc2d49eb955f01e901123392aab' });
subData.push({ name: 'v3_final_alpha_v7', backtestId: '3f4e228904810f31d0f7e67ebfef1735', algorithmId: '663456cbbc4fd3059c4d6bdb9f84897a' });

// Filter to get one v1 backtest to extract benchmark data
// v1_alpha_zoo uses CSI1000, v1_final_alpha uses CSI500, v1_north_smart uses HS300
const benchSources = [
  { name: 'CSI1000', btId: null, algo: 'a5a01bc2d49eb955f01e901123392aab' },
  { name: 'CSI500', btId: null, algo: '663456cbbc4fd3059c4d6bdb9f84897a' },
  { name: 'HS300', btId: null, algo: '7a929c59b782d7daf48fcff08708d5ff' },
];

// Find backtestIds
for (const r of subData) {
  if (r.name === 'v1_alpha_zoo_top3') benchSources[0].btId = r.backtestId;
  if (r.name === 'v1_final_alpha_v7') benchSources[1].btId = r.backtestId;
  if (r.name === 'v1_north_smart_money') benchSources[2].btId = r.backtestId;
}

for (const bs of benchSources) {
  if (!bs.btId) { console.log(`${bs.name}: no backtestId`); continue; }
  try {
    const ctx = await client.getStrategyContext(bs.algo);
    const x = await client.getBacktestResult(bs.btId, ctx);
    const rd = x?.data?.result || {};
    const bench = rd.benchmark?.value || [];
    const last = bench.length > 0 ? bench[bench.length-1] : 'N/A';
    console.log(`${bs.name}: bench=${last}% (${bench.length} data points)`);
    // First value
    const first = bench.length > 0 ? bench[0] : 'N/A';
    console.log(`  first=${first}%`);
  } catch (e) {
    console.log(`${bs.name}: ERROR ${e.message.substring(0,80)}`);
  }
}
