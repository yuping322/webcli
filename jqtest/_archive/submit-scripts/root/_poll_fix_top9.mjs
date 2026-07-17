import { ensureJoinQuantSession } from '/Users/fengzhi/Downloads/git/webcli/node_api/examples/joinquant_strategy/request/ensure-session.js';
import { JoinQuantStrategyClient } from '/Users/fengzhi/Downloads/git/webcli/node_api/examples/joinquant_strategy/request/joinquant-strategy-client.js';

const sleep = (ms) => new Promise(r => setTimeout(r, ms));

const items = [
  { name: 'mix_jq_temporal_factor_backtest', algoId: '84889c548d0c7fb64a940c2339acb100', btId: '547a02043bb856b4fdffcc2a96ab4114' },
  { name: 'north_smart_money_hs300',         algoId: '7a929c59b782d7daf48fcff08708d5ff', btId: '4bd48753f079d7553e28ad4b3d66d5d3' },
  { name: 'mix_jq_sector_rotation',          algoId: 'da9278addf42893f3967c0ad17cb136b', btId: 'ce66477c211bd96d454d4a82c25ef3f7' },
];

await ensureJoinQuantSession({ headed: false, headless: true });
const client = new JoinQuantStrategyClient();

for (const item of items) {
  process.stderr.write('[poll] ' + item.name + '... ');
  const ctx = await client.getStrategyContext(item.algoId);
  const r = await client.getBacktestResult(item.btId, ctx);
  const data = r?.data ?? r;
  const state = data?.state ?? '?';
  const result = data?.result ?? {};
  const overallRet = result?.overallReturn?.value ?? [];
  const trades = result?.count ?? 0;
  console.log('state=' + state + ' ret=' + (overallRet.length > 0 ? overallRet[overallRet.length-1].toFixed(2)+'%' : 'null') + ' trades=' + trades);
  await sleep(2000);
}
