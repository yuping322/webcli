import fs from 'node:fs';
import { ensureJoinQuantSession } from '/Users/fengzhi/Downloads/git/webcli/node_api/examples/joinquant_strategy/request/ensure-session.js';
import { JoinQuantStrategyClient } from '/Users/fengzhi/Downloads/git/webcli/node_api/examples/joinquant_strategy/request/joinquant-strategy-client.js';

const BTS = [
  { name: 'CSI1000', btId: 'd89358e0e406c34d108663e39c860ad0', algo: 'a006b2c3368c6761d02fb651dc6ee19c' },
  { name: 'CSI500',  btId: '6650d1b11954f244e9f75e4aff13a749', algo: 'fcb9c60dc65d200c70faed99ff7666f6' },
  { name: 'HS300',   btId: '9021ab54e8999889d84c59c33aea0899', algo: '46a32c4ab287908f5bfae4d93e4b7bb7' },
];

await ensureJoinQuantSession({ headed: false, headless: true });
const client = new JoinQuantStrategyClient();
const out = {};

for (const bt of BTS) {
  const ctx = await client.getStrategyContext(bt.algo);
  const x = await client.getBacktestResult(bt.btId, ctx);
  const state = String(x?.data?.state || '');
  const rd = x?.data?.result || {};
  
  // For pure benchmark strategies, the overallReturn IS the benchmark return
  const ov = rd.overallReturn?.value || [];
  // In JQ, set_benchmark doesn't generate a tradable strategy, so overallReturn might be empty
  // The benchmark data is in rd.benchmark
  const bench = rd.benchmark?.value || [];
  
  const ovLast = ov.length > 0 ? ov[ov.length-1] : 'N/A';
  const benchLast = bench.length > 0 ? bench[bench.length-1] : 'N/A';
  
  out[bt.name] = { state, ovLast, benchLast, ov_len: ov.length, bench_len: bench.length };
  console.log(`${bt.name}: state=${state} ovLast=${ovLast}% benchLast=${benchLast}% ov_len=${ov.length} bench_len=${bench.length}`);
}

fs.writeFileSync('.diag_bench_results.json', JSON.stringify(out, null, 2));
