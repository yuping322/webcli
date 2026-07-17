import { ensureJoinQuantSession } from '/Users/fengzhi/Downloads/git/webcli/node_api/examples/joinquant_strategy/request/ensure-session.js';
import { JoinQuantStrategyClient } from '/Users/fengzhi/Downloads/git/webcli/node_api/examples/joinquant_strategy/request/joinquant-strategy-client.js';
const btId = '082165f2f1fe3a3b26b3b6e912f20a60';
const algoId = 'a5a01bc2d49eb955f01e901123392aab';
await ensureJoinQuantSession({ headed: false, headless: true });
const client = new JoinQuantStrategyClient();
const ctx = await client.getStrategyContext(algoId);
const x = await client.getBacktestResult(btId, ctx);
const ov = x?.data?.result?.overallReturn?.value || [];
console.log('state:', x?.data?.state, 'ov last:', ov[ov.length-1], 'ov len:', ov.length);
const nonZero = ov.filter(v => v !== 0);
console.log('non-zero values:', nonZero.length, 'last non-zero:', nonZero.slice(-3));
const log = await client.getLog(btId, ctx);
const logStr = typeof log === 'string' ? log : JSON.stringify(log);
const hasErr = logStr.includes('ERROR');
console.log('has errors:', hasErr);
if (!hasErr) console.log('SUCCESS!');
else { const errs = logStr.match(/ERROR.*?\\n/g); console.log('errors:', errs.slice(0,3)); }
