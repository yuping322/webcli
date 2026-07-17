import fs from 'node:fs';
import { ensureJoinQuantSession } from '/Users/fengzhi/Downloads/git/webcli/node_api/examples/joinquant_strategy/request/ensure-session.js';
import { JoinQuantStrategyClient } from '/Users/fengzhi/Downloads/git/webcli/node_api/examples/joinquant_strategy/request/joinquant-strategy-client.js';

const DIR = '/Users/fengzhi/Downloads/git/webcli/jqtest/jukuan_mix';
const TARGETS = ['mix_jq_sector_rotation', 'mix_jq_best9f_csi1000_k10', 'mix_jq_v9_hs300_backtest'];

await ensureJoinQuantSession({ headed: false, headless: true });
const client = new JoinQuantStrategyClient();

const items = JSON.parse(fs.readFileSync(DIR + '/.submitted_failed3.json', 'utf8'));
for (const it of items) {
  if (!it.backtestId || !TARGETS.includes(it.name)) continue;
  try {
    process.stderr.write(it.name + ' (' + it.backtestId + ')... ');
    const r = await client.getLog(it.backtestId, 0);
    const data = r?.data ?? r;
    let logText = '';
    if (typeof data === 'string') logText = data;
    else if (data?.log) logText = data.log;
    else if (Array.isArray(data?.logs)) logText = data.logs.map(l => l.text || l).join('\n');
    else logText = JSON.stringify(data).substring(0, 5000);
    const out = DIR + '/.log_v3_' + it.name + '.txt';
    fs.writeFileSync(out, logText);
    console.log('OK -> ' + out + ' (' + logText.length + ' chars)');
  } catch (e) {
    console.log('ERR ' + e.message);
  }
}
