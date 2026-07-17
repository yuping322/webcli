import { ensureJoinQuantSession } from '/Users/fengzhi/Downloads/git/webcli/node_api/joinquant_strategy/request/ensure-session.js';
import { JoinQuantStrategyClient } from '/Users/fengzhi/Downloads/git/webcli/node_api/joinquant_strategy/request/joinquant-strategy-client.js';

await ensureJoinQuantSession({ headed: false, headless: true });
const client = new JoinQuantStrategyClient();
const ctx = await client.getStrategyContext('08a7f3a9f36dc1bafbfed4600f870988');
const log = await client.getLog('dbe3f5e06d5d3cbb3f8c527827ba8271');
// 提取调仓日 + filter + fetch 日志
const lines = (log?.data?.log || log?.log || '').split('\n');
const interesting = lines.filter(l =>
  l.includes('调仓日') || l.includes('调仓】') || l.includes('filter】') ||
  l.includes('fetch】') || l.includes('止损') || l.includes('trailing') ||
  l.includes('初始化') || l.includes('【买入】') || l.includes('【卖出】')
);
console.log(`--- csi1000 v3 关键日志 (${interesting.length} 条) ---`);
for (const l of interesting.slice(0, 60)) console.log(l);
