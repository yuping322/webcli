import fs from 'node:fs';
import { ensureJoinQuantSession } from '/Users/fengzhi/Downloads/git/webcli/node_api/examples/joinquant_strategy/request/ensure-session.js';
import { JoinQuantStrategyClient } from '/Users/fengzhi/Downloads/git/webcli/node_api/examples/joinquant_strategy/request/joinquant-strategy-client.js';

const DIR = '/Users/fengzhi/Downloads/git/webcli/jqtest/jukuan_mix';
const items = [
  { name: 'mix_jq_best9f_csi1000_k10', btId: '3789d6f59944094c7e18eb92f3af71cb' },
  { name: 'mix_jq_v9_hs300_backtest',  btId: '6a63cf023dd8429a98cc563c27f22cf1' },
];

await ensureJoinQuantSession({ headed: false, headless: true });
const client = new JoinQuantStrategyClient();

for (const it of items) {
  try {
    process.stderr.write(it.name + '... ');
    const r = await client.getLog(it.btId, 0);
    const data = r?.data ?? r;
    let logText = '';
    if (typeof data === 'string') logText = data;
    else if (data?.log) logText = data.log;
    else if (Array.isArray(data?.logs)) logText = data.logs.map(l => l.text || l).join('\n');
    else logText = JSON.stringify(data).substring(0, 5000);
    const out = DIR + '/.log_v6_' + it.name + '.txt';
    fs.writeFileSync(out, logText);
    console.log('OK');
  } catch (e) {
    console.log('ERR ' + e.message);
  }
}
