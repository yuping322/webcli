import fs from 'node:fs';
import { ensureJoinQuantSession } from '/Users/fengzhi/Downloads/git/webcli/node_api/examples/joinquant_strategy/request/ensure-session.js';
import { JoinQuantStrategyClient } from '/Users/fengzhi/Downloads/git/webcli/node_api/examples/joinquant_strategy/request/joinquant-strategy-client.js';

const DIR = '/Users/fengzhi/Downloads/git/webcli/jqtest';

await ensureJoinQuantSession({ headed: false, headless: true });
const client = new JoinQuantStrategyClient();

// getLog with different offsets to get full picture
// Try offset=0, offset=500, offset=1000
for (const it of [
  { name: 'v4_1y_offset0', btId: '708801aea486caa16253a8ab9329ec50', offset: 0 },
  { name: 'v4_1y_offset500', btId: '708801aea486caa16253a8ab9329ec50', offset: 500 },
  { name: 'v4_1y_offset1000', btId: '708801aea486caa16253a8ab9329ec50', offset: 1000 },
  { name: 'v4_3m_offset0', btId: '376c630030b4bbaf2955eb92ad435ff2', offset: 0 },
]) {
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
    const arrLen = Array.isArray(data?.logs || data?.logArr) ? (data.logs || data.logArr).length : '?';
    console.log('OK (' + logText.length + ' chars, entries=' + arrLen + ')');
  } catch (e) {
    console.log('ERR ' + e.message);
  }
}
