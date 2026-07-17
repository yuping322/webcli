#!/usr/bin/env node
import fs from 'node:fs';
import { ensureJoinQuantSession } from './joinquant_strategy/request/ensure-session.js';

const SESSION_FILE = '/Users/fengzhi/Downloads/git/webcli/node_api/.sessions/joinquant.json';
const algorithmId = 'a006b2c3368c6761d02fb651dc6ee19c';

async function main() {
  await ensureJoinQuantSession({});
  const session = JSON.parse(fs.readFileSync(SESSION_FILE, 'utf8'));
  const cookies = (session.cookies || []).map(c => `${c.name}=${c.value}`).join('; ');
  
  // Get page and extract token + internal fields
  const editRes = await fetch(`https://www.joinquant.com/algorithm/index/edit?algorithmId=${algorithmId}`, {
    headers: { 'Cookie': cookies }
  });
  const html = await editRes.text();
  
  const token = html.match(/window\.tokenData\s*=\s*{[\s\S]*?value:\s*['"]([^'"]+)['"]/)?.[1] ||
                html.match(/var\s+token\s*=\s*['"]([^'"]+)['"]/)?.[1] || '';
  const internalId = html.match(/name="algorithm\[algorithmId\]"\s+value="([^"]+)"/)?.[1] || algorithmId;
  const userId = html.match(/name="algorithm\[userId\]"\s+value="([^"]+)"/)?.[1] || '';
  const nameMatch = html.match(/"algorithm_name"\s*value="([^"]+)"/) || html.match(/id="title-box".*?value="([^"]+)"/);
  const name = nameMatch?.[1] || 'test';
  
  // Try posting with full code
  const code = 'def initialize(context):\n    g.stocks = []\n    run_daily(handle, time="14:50")\ndef handle(context):\n    log.info("test")\n    pass';
  
  const body = new URLSearchParams();
  body.append('algorithm[algorithmId]', internalId);
  body.append('algorithm[userId]', userId);
  body.append('algorithm[name]', name);
  body.append('algorithm[code]', code);
  body.append('backtest[startTime]', '2023-01-01 00:00:00');
  body.append('backtest[endTime]', '2024-06-01 00:00:00');
  body.append('backtest[baseCapital]', '1000000');
  body.append('backtest[frequency]', 'day');
  body.append('backtest[pyVersion]', '3');
  body.append('backtest[type]', '1');
  body.append('ajax', '1');
  body.append('token', token);
  
  console.log('POST body length:', body.toString().length);
  console.log('Code length:', code.length);
  console.log('Internal ID:', internalId);
  console.log('User ID:', userId);
  console.log('Name:', name);
  
  const res = await fetch('https://www.joinquant.com/algorithm/index/build?ajax=1', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/x-www-form-urlencoded; charset=UTF-8',
      'Cookie': cookies,
      'User-Agent': 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/123.0.0.0 Safari/537.36',
      'X-Requested-With': 'XMLHttpRequest',
      'Origin': 'https://www.joinquant.com',
      'Referer': `https://www.joinquant.com/algorithm/index/edit?algorithmId=${algorithmId}`,
    },
    body: body.toString()
  });
  
  console.log('Status:', res.status);
  console.log('Response:', await res.text());
  
  // Also try my own algorithm - let me create one via browser
  // And capture what happens when clicking "run backtest"
}

main().catch(e => { console.error(e); process.exit(1); });
