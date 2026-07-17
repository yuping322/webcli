import { ensureJoinQuantSession } from '/Users/fengzhi/Downloads/git/webcli/node_api/joinquant_strategy/request/ensure-session.js';
import { JoinQuantStrategyClient } from '/Users/fengzhi/Downloads/git/webcli/node_api/joinquant_strategy/request/joinquant-strategy-client.js';

await ensureJoinQuantSession({ headed: false, headless: true });
const client = new JoinQuantStrategyClient();
const ctx = await client.getStrategyContext('08a7f3a9f36dc1bafbfed4600f870988');
// try offset 0
const log0 = await client.getLog('dbe3f5e06d5d3cbb3f8c527827ba8271', 0);
const log1 = await client.getLog('dbe3f5e06d5d3cbb3f8c527827ba8271', 1000);
const log2 = await client.getLog('dbe3f5e06d5d3cbb3f8c527827ba8271', 5000);
const out = (log0?.data?.log || log0?.log || '') + (log1?.data?.log || log1?.log || '') + (log2?.data?.log || log2?.log || '');
const lines = out.split('\n');
const interesting = lines.filter(l =>
  l.includes('调仓') || l.includes('filter】') || l.includes('fetch】') ||
  l.includes('止损') || l.includes('trailing') || l.includes('初始化') ||
  l.includes('买入】') || l.includes('卖出】')
);
console.log(`--- csi1000 v3 关键日志 (${interesting.length} 条) ---`);
for (const l of interesting.slice(0, 40)) console.log(l);
console.log('--- raw log 0 first 5 lines ---');
console.log((log0?.data?.log || log0?.log || '').split('\n').slice(0, 5).join('\n'));
console.log('--- raw log 1 first 5 lines ---');
console.log((log1?.data?.log || log1?.log || '').split('\n').slice(0, 5).join('\n'));
