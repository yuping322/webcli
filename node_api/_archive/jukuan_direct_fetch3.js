#!/usr/bin/env node
import fs from 'node:fs';
import { ensureJoinQuantSession } from './joinquant_strategy/request/ensure-session.js';

const SESSION_FILE = '/Users/fengzhi/Downloads/git/webcli/node_api/.sessions/joinquant.json';
const algorithmId = 'a006b2c3368c6761d02fb651dc6ee19c';

async function main() {
  await ensureJoinQuantSession({});
  const session = JSON.parse(fs.readFileSync(SESSION_FILE, 'utf8'));
  const cookies = (session.cookies || []).map(c => `${c.name}=${c.value}`).join('; ');
  
  // Fetch edit page ONCE, extract everything we need
  const editRes = await fetch(`https://www.joinquant.com/algorithm/index/edit?algorithmId=${algorithmId}`, {
    headers: { 'Cookie': cookies }
  });
  const html = await editRes.text();
  
  const token = html.match(/window\.tokenData\s*=\s*{[\s\S]*?value:\s*['"]([^'"]+)['"]/)?.[1] ||
                html.match(/var\s+token\s*=\s*['"]([^'"]+)['"]/)?.[1] || '';
  const internalId = html.match(/name="algorithm\[algorithmId\]"\s+value="([^"]+)"/)?.[1] || algorithmId;
  const userId = html.match(/name="algorithm\[userId\]"\s+value="([^"]+)"/)?.[1] || '';
  const name = html.match(/id="title-box".*?value="([^"]+)"/)?.[1] || '';
  
  console.log('Token:', token?.slice(0, 20));
  console.log('Internal ID:', internalId);
  console.log('User ID:', userId);
  console.log('Name:', name);
  
  // Test 1: empty code
  let body = new URLSearchParams();
  body.append('algorithm[algorithmId]', internalId);
  body.append('algorithm[userId]', userId);
  body.append('algorithm[name]', name);
  body.append('algorithm[code]', '');
  body.append('backtest[startTime]', '2024-01-01 00:00:00');
  body.append('backtest[endTime]', '2024-02-01 00:00:00');
  body.append('backtest[baseCapital]', '1000000');
  body.append('backtest[frequency]', 'day');
  body.append('backtest[pyVersion]', '3');
  body.append('backtest[type]', '1');
  body.append('ajax', '1');
  body.append('token', token);
  
  let res = await fetch('https://www.joinquant.com/algorithm/index/build?ajax=1', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/x-www-form-urlencoded; charset=UTF-8',
      'Cookie': cookies,
    },
    body: body.toString()
  });
  console.log('\nTest 1 (empty code):', await res.text());
  
  // Test 2: trivial code
  body = new URLSearchParams();
  body.append('algorithm[algorithmId]', internalId);
  body.append('algorithm[userId]', userId);
  body.append('algorithm[name]', name);
  body.append('algorithm[code]', 'def initialize(context):\n    run_daily(handle, time="14:50")\ndef handle(context):\n    pass');
  body.append('backtest[startTime]', '2024-01-01 00:00:00');
  body.append('backtest[endTime]', '2024-02-01 00:00:00');
  body.append('backtest[baseCapital]', '1000000');
  body.append('backtest[frequency]', 'day');
  body.append('backtest[pyVersion]', '3');
  body.append('backtest[type]', '1');
  body.append('ajax', '1');
  body.append('token', token);
  
  res = await fetch('https://www.joinquant.com/algorithm/index/build?ajax=1', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/x-www-form-urlencoded; charset=UTF-8',
      'Cookie': cookies,
    },
    body: body.toString()
  });
  console.log('\nTest 2 (trivial code):', await res.text());
  
  // Test 3: trivial code with URL algorithmId (not internal)
  body = new URLSearchParams();
  body.append('algorithm[algorithmId]', algorithmId);
  body.append('algorithm[userId]', userId);
  body.append('algorithm[name]', name);
  body.append('algorithm[code]', 'def initialize(context):\n    run_daily(handle, time="14:50")\ndef handle(context):\n    pass');
  body.append('backtest[startTime]', '2024-01-01 00:00:00');
  body.append('backtest[endTime]', '2024-02-01 00:00:00');
  body.append('backtest[baseCapital]', '1000000');
  body.append('backtest[frequency]', 'day');
  body.append('backtest[pyVersion]', '3');
  body.append('backtest[type]', '1');
  body.append('ajax', '1');
  body.append('token', token);
  
  res = await fetch('https://www.joinquant.com/algorithm/index/build?ajax=1', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/x-www-form-urlencoded; charset=UTF-8',
      'Cookie': cookies,
    },
    body: body.toString()
  });
  console.log('\nTest 3 (trivial code, URL ID):', await res.text());
  
  // Test 4: try without \n in code, use \r\n
  body = new URLSearchParams();
  body.append('algorithm[algorithmId]', internalId);
  body.append('algorithm[userId]', userId);
  body.append('algorithm[name]', name);
  const code4 = 'def initialize(context):\r\n    run_daily(handle, time=\'14:50\')\r\ndef handle(context):\r\n    pass';
  body.append('algorithm[code]', code4);
  body.append('backtest[startTime]', '2024-01-01 00:00:00');
  body.append('backtest[endTime]', '2024-02-01 00:00:00');
  body.append('backtest[baseCapital]', '1000000');
  body.append('backtest[frequency]', 'day');
  body.append('backtest[pyVersion]', '3');
  body.append('backtest[type]', '1');
  body.append('ajax', '1');
  body.append('token', token);
  
  res = await fetch('https://www.joinquant.com/algorithm/index/build?ajax=1', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/x-www-form-urlencoded; charset=UTF-8',
      'Cookie': cookies,
    },
    body: body.toString()
  });
  console.log('\nTest 4 (trivial code with \\r\\n):', await res.text());
}

main().catch(e => { console.error(e); process.exit(1); });
