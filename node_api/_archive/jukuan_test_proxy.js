#!/usr/bin/env node
import fs from 'node:fs';
import { ProxyAgent } from 'undici';

const proxyUrl = 'http://127.0.0.1:7897';
const dispatcher = new ProxyAgent(proxyUrl);
const SESSION_FILE = '/Users/fengzhi/Downloads/git/webcli/node_api/.sessions/joinquant.json';
const session = JSON.parse(fs.readFileSync(SESSION_FILE, 'utf8'));
const cookies = session.cookies.map(c => `${c.name}=${c.value}`).join('; ');
const algId = 'a006b2c3368c6761d02fb651dc6ee19c';

const editRes = await fetch(`https://www.joinquant.com/algorithm/index/edit?algorithmId=${algId}`, {
  headers: { Cookie: cookies },
  dispatcher
});
const html = await editRes.text();
const token = html.match(/window\.tokenData\s*=\s*{[\s\S]*?value:\s*['"]([^'"]+)['"]/)?.[1] ||
              html.match(/var\s+token\s*=\s*['"]([^'"]+)['"]/)?.[1] || '';
const intId = html.match(/name="algorithm\[algorithmId\]"\s+value="([^"]+)"/)?.[1] || algId;
const userId = html.match(/name="algorithm\[userId\]"\s+value="([^"]+)"/)?.[1] || '';

console.log('Proxy:', proxyUrl);
console.log('Token:', token?.slice(0, 20));

const body = new URLSearchParams();
body.append('algorithm[algorithmId]', intId);
body.append('algorithm[userId]', userId);
body.append('algorithm[name]', 'test_via_proxy');
body.append('algorithm[code]', 'def initialize(context):\n    run_daily(handle, time="14:50")\ndef handle(context):\n    pass');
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
  },
  body: body.toString(),
  dispatcher
});
console.log('Via proxy response:', await res.text());
