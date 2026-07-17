import fs from 'node:fs';
import { ensureJoinQuantSession } from '/Users/fengzhi/Downloads/git/webcli/node_api/examples/joinquant_strategy/request/ensure-session.js';
import { JoinQuantStrategyClient } from '/Users/fengzhi/Downloads/git/webcli/node_api/examples/joinquant_strategy/request/joinquant-strategy-client.js';

const sleep = (ms) => new Promise(r => setTimeout(r, ms));

// Use the pure benchmark strategies that are already uploaded
// _bench_csi1000.py, _bench_csi500.py were created as separate strategies
// But we can also use simpler: submit and run

const IDS = JSON.parse(fs.readFileSync('.algorithm_ids.json', 'utf8'));

const benchTargets = [
  // Use existing strategy IDs that correspond to pure benchmarks
  // Actually let's check what algorithm IDs already exist for pure benchmarks
  { name: 'bench_CSI1000_pure', algo: 'a006b2c3368c6761d02fb651dc6ee19c' },  // sw6_vp_sector
  { name: 'bench_CSI500_pure', algo: 'fcb9c60dc65d200c70faed99ff7666f6' },    // wq_three_factors
  { name: 'bench_HS300_pure', algo: '46a32c4ab287908f5bfae4d93e4b7bb7' },     // csi1000_lowvol_stable
];

const benchCode = (idx) => `def initialize(context):
    set_benchmark("${idx}")
    run_daily(do_nothing, time='every_bar')
def do_nothing(context):
    pass`;

const idxCodes = {
  'bench_CSI1000_pure': benchCode('000852.XSHG'),
  'bench_CSI500_pure': benchCode('000905.XSHG'),
  'bench_HS300_pure': benchCode('000300.XSHG'),
};

await ensureJoinQuantSession({ headed: false, headless: true });
const client = new JoinQuantStrategyClient();

for (const bt of benchTargets) {
  const code = idxCodes[bt.name];
  console.log(`\n== ${bt.name} ==`);
  const ctx = await client.getStrategyContext(bt.algo);
  await client.saveStrategy(bt.algo, bt.name, code, { ...ctx, name: bt.name });
  console.log(`  saved`);
  const build = await client.runBacktest(bt.algo, code,
    { startTime:'2025-07-01', endTime:'2026-06-21', baseCapital:'1000000', frequency:'day' },
    { ...ctx, name: bt.name });
  console.log(`  submitted ${build.backtestId}`);
  fs.writeFileSync('.diag_bench_submitted.json', JSON.stringify([{name: bt.name, backtestId: build.backtestId, algo: bt.algo}], null, 2));
  await sleep(35000);
}
console.log('Done');
