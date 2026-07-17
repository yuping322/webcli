#!/usr/bin/env node
import fs from 'node:fs';
import { ensureJoinQuantSession } from './joinquant_strategy/request/ensure-session.js';

const SESSION_FILE = '/Users/fengzhi/Downloads/git/webcli/node_api/.sessions/joinquant.json';
const algorithmId = 'a006b2c3368c6761d02fb651dc6ee19c';

async function main() {
  await ensureJoinQuantSession({});
  const session = JSON.parse(fs.readFileSync(SESSION_FILE, 'utf8'));
  const cookies = (session.cookies || []).map(c => `${c.name}=${c.value}`).join('; ');
  
  // Get context
  const editRes = await fetch(`https://www.joinquant.com/algorithm/index/edit?algorithmId=${algorithmId}`, {
    headers: { 'Cookie': cookies }
  });
  const html = await editRes.text();
  const token = html.match(/window\.tokenData\s*=\s*{[\s\S]*?value:\s*['"]([^'"]+)['"]/)?.[1] ||
                html.match(/var\s+token\s*=\s*['"]([^'"]+)['"]/)?.[1] || '';
  const internalId = html.match(/name="algorithm\[algorithmId\]"\s+value="([^"]+)"/)?.[1] || algorithmId;
  const userId = html.match(/name="algorithm\[userId\]"\s+value="([^"]+)"/)?.[1] || '';
  const name = html.match(/id="title-box".*?value="([^"]+)"/)?.[1] || '';
  
  // Submit build
  const code = 'def initialize(context):\n    run_daily(handle, time="14:50")\ndef handle(context):\n    pass';
  const body = new URLSearchParams();
  body.append('algorithm[algorithmId]', internalId);
  body.append('algorithm[userId]', userId);
  body.append('algorithm[name]', name);
  body.append('algorithm[code]', code);
  body.append('backtest[startTime]', '2024-01-01 00:00:00');
  body.append('backtest[endTime]', '2024-02-01 00:00:00');
  body.append('backtest[baseCapital]', '1000000');
  body.append('backtest[frequency]', 'day');
  body.append('backtest[pyVersion]', '3');
  body.append('backtest[type]', '1');
  body.append('ajax', '1');
  body.append('token', token);
  
  const res = await fetch('https://www.joinquant.com/algorithm/index/build?ajax=1', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/x-www-form-urlencoded; charset=UTF-8',
      'Cookie': cookies,
      'User-Agent': 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36',
      'X-Requested-With': 'XMLHttpRequest',
      'Accept': 'application/json, text/javascript, */*; q=0.01',
    },
    body: body.toString()
  });
  
  const responseText = await res.text();
  console.log('Build response:', responseText);
  console.log('Headers:', JSON.stringify([...res.headers], null, 2));
  
  // Now list backtests for this strategy
  const listRes = await fetch(`https://www.joinquant.com/algorithm/backtest/list?algorithmId=${algorithmId}`, {
    headers: { 'Cookie': cookies }
  });
  const listHtml = await listRes.text();
  
  // Extract backtest IDs
  const ids = [...listHtml.matchAll(/_backtestId="([^"]+)"/g)].map(m => m[1]);
  console.log('\nBacktest IDs on list page:', ids.slice(0, 5));
  
  // Check status of each
  for (const btId of ids.slice(0, 3)) {
    const statusMatch = listHtml.match(new RegExp(`_backtestId="${btId}"[^>]*_status="(\\d+)"`));
    console.log(`  ${btId}: status=${statusMatch?.[1] || '?'}`);
  }
}

main().catch(e => { console.error(e); process.exit(1); });
