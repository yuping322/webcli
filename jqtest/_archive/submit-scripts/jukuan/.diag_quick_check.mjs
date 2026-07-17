import fs from 'node:fs';
import { ensureJoinQuantSession } from '/Users/fengzhi/Downloads/git/webcli/node_api/examples/joinquant_strategy/request/ensure-session.js';
import { JoinQuantStrategyClient } from '/Users/fengzhi/Downloads/git/webcli/node_api/examples/joinquant_strategy/request/joinquant-strategy-client.js';

const btId = '623fb26b604939b97ce0dcd14a82a502';
const algoId = 'a5a01bc2d49eb955f01e901123392aab';

await ensureJoinQuantSession({ headed: false, headless: true });
const client = new JoinQuantStrategyClient();
const ctx = await client.getStrategyContext(algoId);
const x = await client.getBacktestResult(btId, ctx);
console.log('state:', x?.data?.state);
const rd = x?.data?.result || {};
const ov = rd.overallReturn?.value || [];
console.log('ov len:', ov.length, 'last:', ov.length > 0 ? ov[ov.length-1] : 'N/A');
// Check for errors in log
const log = await client.getLog(btId, ctx);
const logStr = typeof log === 'string' ? log : JSON.stringify(log);
if (logStr.includes('ERROR')) {
  console.log('ERRORS FOUND:');
  const matches = logStr.match(/ERROR.*?\\n/g);
  if (matches) matches.slice(0,5).forEach(e => console.log('  ' + e));
}
console.log('--- last 500 chars ---');
console.log(logStr.substring(Math.max(0, logStr.length - 1000)));
