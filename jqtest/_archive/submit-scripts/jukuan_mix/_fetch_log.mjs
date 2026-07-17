#!/usr/bin/env node
import fs from 'node:fs';
import { ensureJoinQuantSession } from '/Users/fengzhi/Downloads/git/webcli/node_api/examples/joinquant_strategy/request/ensure-session.js';
import { JoinQuantStrategyClient } from '/Users/fengzhi/Downloads/git/webcli/node_api/examples/joinquant_strategy/request/joinquant-strategy-client.js';

const DIR = '/Users/fengzhi/Downloads/git/webcli/jqtest/jukuan_mix';
const args = process.argv.slice(2);
const targets = args.filter(a => !a.startsWith('--'));

await ensureJoinQuantSession({ headed: false, headless: true });
const client = new JoinQuantStrategyClient();

const items = JSON.parse(fs.readFileSync(`${DIR}/.poll_results.json`, 'utf8'));
const filtered = targets.length > 0 ? items.filter(x => targets.includes(x.name)) : items;

for (const it of filtered) {
  if (!it.backtestId) { console.log(`${it.name}: NO BTID`); continue; }
  try {
    const r = await client.getLog(it.backtestId, 0);
    const data = r?.data ?? r;
    let logText = '';
    if (typeof data === 'string') logText = data;
    else if (data?.log) logText = data.log;
    else if (Array.isArray(data?.logs)) logText = data.logs.map(l => l.text || l).join('\n');
    else logText = JSON.stringify(data);
    const out = `${DIR}/.log_${it.name}.txt`;
    fs.writeFileSync(out, logText);
    console.log(`${it.name}: log saved -> ${out} (${logText.length} chars)`);
  } catch (e) {
    console.log(`${it.name}: ERR ${e.message}`);
  }
}
