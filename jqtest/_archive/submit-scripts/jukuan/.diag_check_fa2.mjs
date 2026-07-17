import { ensureJoinQuantSession } from '/Users/fengzhi/Downloads/git/webcli/node_api/examples/joinquant_strategy/request/ensure-session.js';
import { JoinQuantStrategyClient } from '/Users/fengzhi/Downloads/git/webcli/node_api/examples/joinquant_strategy/request/joinquant-strategy-client.js';
const btId = 'd399c272161fd3c1d41636504483bef4';
const algoId = '663456cbbc4fd3059c4d6bdb9f84897a';
await ensureJoinQuantSession({ headed: false, headless: true });
const client = new JoinQuantStrategyClient();
const ctx = await client.getStrategyContext(algoId);
const log = await client.getLog(btId, ctx);
const logStr = typeof log === 'string' ? log : JSON.stringify(log);
const lines = logStr.replace(/\\n/g, '\n').split('\n');
// Show last 20 relevant lines
const relevant = lines.filter(l => l.includes('调仓日') || l.includes('ERROR') || l.includes('盘后') || l.includes('v3'))
console.log(relevant.slice(-25).join('\n'));
