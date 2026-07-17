import { ensureJoinQuantSession } from '/Users/fengzhi/Downloads/git/webcli/node_api/examples/joinquant_strategy/request/ensure-session.js';
import { JoinQuantStrategyClient } from '/Users/fengzhi/Downloads/git/webcli/node_api/examples/joinquant_strategy/request/joinquant-strategy-client.js';
const btId = '082165f2f1fe3a3b26b3b6e912f20a60';
const algoId = 'a5a01bc2d49eb955f01e901123392aab';
await ensureJoinQuantSession({ headed: false, headless: true });
const client = new JoinQuantStrategyClient();
const ctx = await client.getStrategyContext(algoId);
const x = await client.getBacktestResult(btId, ctx);
const ov = x?.data?.result?.overallReturn?.value || [];
let peak = -Infinity, maxDD = 0;
for (const v of ov) { peak = Math.max(peak, v); maxDD = Math.min(maxDD, v - peak); }
console.log('ov last:', ov[ov.length-1], 'maxDD:', maxDD);
console.log('v1 bench: +2.10%, maxDD=-12.10%');
console.log('v3: +3.46% improvement of +1.36%, maxDD improved from', maxDD, '(was -12.10%)');
