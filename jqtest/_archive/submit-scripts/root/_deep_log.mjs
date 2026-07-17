import fs from 'node:fs';
import { ensureJoinQuantSession } from '/Users/fengzhi/Downloads/git/webcli/node_api/examples/joinquant_strategy/request/ensure-session.js';
import { JoinQuantStrategyClient } from '/Users/fengzhi/Downloads/git/webcli/node_api/examples/joinquant_strategy/request/joinquant-strategy-client.js';

const DIR = '/Users/fengzhi/Downloads/git/webcli/jqtest';

await ensureJoinQuantSession({ headed: false, headless: true });
const client = new JoinQuantStrategyClient();

// Get FULL log (offset=0) for fusion_v4_winners 1-year
const items = [
  { name: 'fusion_v4_winners_1y_full', btId: '708801aea486caa16253a8ab9329ec50', offset: 0 },
  { name: 'fusion_v4_winners_3m_full', btId: '376c630030b4bbaf2955eb92ad435ff2', offset: 0 },
];

for (const it of items) {
  try {
    process.stderr.write(it.name + '... ');
    const r = await client.getLog(it.btId, it.offset);
    const data = r?.data ?? r;
    let logText = '';
    if (typeof data === 'string') logText = data;
    else if (data?.log) logText = data.log;
    else if (Array.isArray(data?.logs)) logText = data.logs.map(l => l.text || l).join('\n');
    else logText = JSON.stringify(data, null, 2);
    fs.writeFileSync(DIR + '/.full_' + it.name + '.txt', logText);
    console.log('OK (' + logText.length + ' chars)');
  } catch (e) {
    console.log('ERR ' + e.message);
  }
}
