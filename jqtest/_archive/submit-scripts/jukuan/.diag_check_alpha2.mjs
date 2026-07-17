import fs from 'node:fs';
import { ensureJoinQuantSession } from '/Users/fengzhi/Downloads/git/webcli/node_api/examples/joinquant_strategy/request/ensure-session.js';
import { JoinQuantStrategyClient } from '/Users/fengzhi/Downloads/git/webcli/node_api/examples/joinquant_strategy/request/joinquant-strategy-client.js';

const algoId = 'a5a01bc2d49eb955f01e901123392aab';
const btId = '59f764618986879bf83952101deea587';

await ensureJoinQuantSession({ headed: false, headless: true });
const client = new JoinQuantStrategyClient();
const ctx = await client.getStrategyContext(algoId);
const log = await client.getLog(btId, ctx);
const logStr = typeof log === 'string' ? log : JSON.stringify(log);
console.log(logStr.substring(0, 5000));
