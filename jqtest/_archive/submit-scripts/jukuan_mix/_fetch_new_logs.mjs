#!/usr/bin/env node
// Fetch logs for state=3 or errored strategies
import fs from 'node:fs';
import path from 'node:path';
import { ensureJoinQuantSession } from '/Users/fengzhi/Downloads/git/webcli/node_api/examples/joinquant_strategy/request/ensure-session.js';
import { JoinQuantStrategyClient } from '/Users/fengzhi/Downloads/git/webcli/node_api/examples/joinquant_strategy/request/joinquant-strategy-client.js';

const DIR = '/Users/fengzhi/Downloads/git/webcli/jqtest/jukuan_mix';
const targets = [
  'mix_jq_sector_rotation',
  'mix_jq_best9f_csi1000_k10',
  'mix_jq_temporal_factor_backtest',
  'mix_jq_v9_hs300_backtest',
  'fusion_event_v8_sw6',  // fetch failed, retry
];

await ensureJoinQuantSession({ headed: false, headless: true });
const client = new JoinQuantStrategyClient();

const items = JSON.parse(fs.readFileSync(path.join(DIR, '.submitted_all_new.json'), 'utf8'));
const filtered = items.filter(x => targets.includes(x.name));

for (const it of filtered) {
  if (!it.backtestId) { console.log(it.name + ': NO BTID'); continue; }
  try {
    process.stderr.write(it.name + ' (' + it.backtestId + ')... ');
    const r = await client.getLog(it.backtestId, 0);
    const data = r?.data ?? r;
    let logText = '';
    if (typeof data === 'string') logText = data;
    else if (data?.log) logText = data.log;
    else if (Array.isArray(data?.logs)) logText = data.logs.map(l => l.text || l).join('\n');
    else logText = JSON.stringify(data).substring(0, 5000);
    const out = path.join(DIR, '.log_' + it.name + '.txt');
    fs.writeFileSync(out, logText);
    console.log('OK -> ' + out + ' (' + logText.length + ' chars)');
  } catch (e) {
    console.log('ERR ' + e.message);
  }
}
