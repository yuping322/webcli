#!/usr/bin/env node
import fs from 'node:fs';
import { ensureJoinQuantSession } from './joinquant_strategy/request/ensure-session.js';
import { SESSION_FILE } from './joinquant_strategy/paths.js';

async function main() {
  await ensureJoinQuantSession({});
  const session = JSON.parse(fs.readFileSync(SESSION_FILE, 'utf8'));
  const cookies = session.cookies.map(c => `${c.name}=${c.value}`).join('; ');
  const URL_ID = 'a006b2c3368c6761d02fb651dc6ee19c';

  // Step 1: Fetch edit page (like getStrategyContext)  
  const editRes = await fetch(`https://www.joinquant.com/algorithm/index/edit?algorithmId=${URL_ID}`, {
    headers: { Cookie: cookies }
  });
  const html = await editRes.text();
  const token = html.match(/window\.tokenData\s*=\s*{[\s\S]*?value:\s*['"]([^'"]+)['"]/)?.[1] ||
                html.match(/var\s+token\s*=\s*['"]([^'"]+)['"]/)?.[1] || '';
  const intId = html.match(/name="algorithm\[algorithmId\]"\s+value="([^"]+)"/)?.[1] || URL_ID;
  const userId = html.match(/name="algorithm\[userId\]"\s+value="([^"]+)"/)?.[1] || '';
  const name = html.match(/id="title-box".*?value="([^"]+)"/)?.[1] || '';
  console.log('Token:', token?.slice(0, 20));
  console.log('Internal ID:', intId);
  console.log('User ID:', userId);
  console.log('Name:', name);

  // Step 2: Save strategy (like saveStrategy) - use URL ID
  const saveBody = new URLSearchParams();
  saveBody.append('algorithm[algorithmId]', URL_ID);
  saveBody.append('algorithm[name]', name);
  saveBody.append('algorithm[code]', 'def initialize(context):\n    run_daily(handle, time="14:50")\ndef handle(context):\n    pass');
  saveBody.append('token', token);
  saveBody.append('ajax', '1');

  const saveRes = await fetch('https://www.joinquant.com/algorithm/index/save?ajax=1', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/x-www-form-urlencoded; charset=UTF-8',
      'Cookie': cookies,
    },
    body: saveBody.toString()
  });
  console.log('\nSave response:', await saveRes.text());

  // Step 3: Build (like runBacktest) - use internal ID
  const buildBody = new URLSearchParams();
  buildBody.append('algorithm[algorithmId]', intId);
  buildBody.append('algorithm[userId]', userId);
  buildBody.append('algorithm[name]', name);
  buildBody.append('algorithm[code]', '');
  buildBody.append('backtest[startTime]', '2024-01-01 00:00:00');
  buildBody.append('backtest[endTime]', '2024-02-01 00:00:00');
  buildBody.append('backtest[baseCapital]', '1000000');
  buildBody.append('backtest[frequency]', 'day');
  buildBody.append('backtest[pyVersion]', '3');
  buildBody.append('backtest[type]', '1');
  buildBody.append('ajax', '1');
  buildBody.append('token', token);

  console.log('\nBuild request body params:', [...buildBody.entries()].map(([k, v]) => `${k}=${v.slice(0, 50)}`).join('\n  '));

  const buildRes = await fetch('https://www.joinquant.com/algorithm/index/build?ajax=1', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/x-www-form-urlencoded; charset=UTF-8',
      'Cookie': cookies,
    },
    body: buildBody.toString()
  });
  const buildText = await buildRes.text();
  console.log('\nBuild response:', buildText);
  console.log('Headers:', JSON.stringify([...buildRes.headers], null, 2));
}

main().catch(e => { console.error(e); process.exit(1); });
