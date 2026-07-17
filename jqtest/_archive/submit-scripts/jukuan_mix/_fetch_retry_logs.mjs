#!/usr/bin/env node
import fs from 'node:fs';
import { ensureJoinQuantSession } from '/Users/fengzhi/Downloads/git/webcli/node_api/examples/joinquant_strategy/request/ensure-session.js';
import { JoinQuantStrategyClient } from '/Users/fengzhi/Downloads/git/webcli/node_api/examples/joinquant_strategy/request/joinquant-strategy-client.js';

const DIR = '/Users/fengzhi/Downloads/git/webcli/jqtest/jukuan_mix';
const targets = [
  'mix_jq_sector_rotation', 'mix_jq_best9f_csi1000_k10',
  'mix_jq_temporal_factor_backtest', 'mix_jq_v9_hs300_backtest'
];

await ensureJoinQuantSession({ headed: false, headless: true });
const client = new JoinQuantStrategyClient();

const items = JSON.parse(fs.readFileSync(DIR + '/.poll_failed_retry_results.json', 'utf8'));
const submitted = JSON.parse(fs.readFileSync(DIR + '/.submitted_failed_retry.json', 'utf8'));

for (const item of submitted) {
  if (!item.backtestId || !targets.includes(item.name)) continue;
  try {
    process.stderr.write(item.name + ' (' + item.backtestId + ')... ');
    const r = await client.getLog(item.backtestId, 0);
    const data = r?.data ?? r;
    let logText = '';
    if (typeof data === 'string') logText = data;
    else if (data?.log) logText = data.log;
    else if (Array.isArray(data?.logs)) logText = data.logs.map(l => l.text || l).join('\n');
    else logText = JSON.stringify(data).substring(0, 5000);
    const out = DIR + '/.log_retry_' + item.name + '.txt';
    fs.writeFileSync(out, logText);
    console.log('OK -> ' + out + ' (' + logText.length + ' chars)');
  } catch (e) {
    console.log('ERR ' + e.message);
  }
}
