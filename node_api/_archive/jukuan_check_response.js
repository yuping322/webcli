#!/usr/bin/env node
import fs from 'node:fs';
import { ensureJoinQuantSession } from './joinquant_strategy/request/ensure-session.js';
import { SESSION_FILE } from './joinquant_strategy/paths.js';

async function main() {
  await ensureJoinQuantSession({});
  const session = JSON.parse(fs.readFileSync(SESSION_FILE, 'utf8'));
  const cookies = session.cookies.map(c => `${c.name}=${c.value}`).join('; ');
  const algId = 'a006b2c3368c6761d02fb651dc6ee19c';

  const editRes = await fetch(`https://www.joinquant.com/algorithm/index/edit?algorithmId=${algId}`, {
    headers: { Cookie: cookies }
  });
  const html = await editRes.text();
  const token = html.match(/window\.tokenData\s*=\s*{[\s\S]*?value:\s*['"]([^'"]+)['"]/)?.[1] ||
                html.match(/var\s+token\s*=\s*['"]([^'"]+)['"]/)?.[1] || '';
  const intId = html.match(/name="algorithm\[algorithmId\]"\s+value="([^"]+)"/)?.[1] || algId;
  const userId = html.match(/name="algorithm\[userId\]"\s+value="([^"]+)"/)?.[1] || '';
  const name = html.match(/id="title-box".*?value="([^"]+)"/)?.[1] || '';
  console.log('Token:', token?.slice(0, 20));
  console.log('Name from page:', name);
  
  // New format: try with minimal params
  const body = new URLSearchParams();
  body.append('algorithm[algorithmId]', intId);
  body.append('backtest[startTime]', '2024-01-01 00:00:00');
  body.append('backtest[endTime]', '2024-03-01 00:00:00');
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
    },
    body: body.toString()
  });
  const text = await res.text();
  console.log('\nMinimal:', text);
  console.log('Content-Type:', res.headers.get('content-type'));
  console.log('Content-Length:', text.length);
  console.log('First char code:', text.charCodeAt(0));
  
  // Wait 10s and check list page
  await new Promise(r => setTimeout(r, 10000));
  const listRes = await fetch(`https://www.joinquant.com/algorithm/backtest/list?algorithmId=${algId}`, {
    headers: { Cookie: cookies }
  });
  const listHtml = await listRes.text();
  const btIds = [...listHtml.matchAll(/_backtestId="([^"]+)"/g)].map(m => m[1]);
  console.log('Backtest IDs after 10s:', btIds);
  
  // Try with code already saved - no code in body
  const body2 = new URLSearchParams();
  body2.append('algorithm[algorithmId]', intId);
  body2.append('algorithm[code]', '');
  body2.append('backtest[startTime]', '2024-01-01 00:00:00');
  body2.append('backtest[endTime]', '2024-03-01 00:00:00');
  body2.append('backtest[baseCapital]', '1000000');
  body2.append('backtest[frequency]', 'day');
  body2.append('backtest[pyVersion]', '3');
  body2.append('backtest[type]', '1');
  body2.append('ajax', '1');
  body2.append('token', token);

  const res2 = await fetch('https://www.joinquant.com/algorithm/index/build?ajax=1', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/x-www-form-urlencoded; charset=UTF-8',
      'Cookie': cookies,
    },
    body: body2.toString()
  });
  console.log('\nNo code + minimal:', await res2.text());
}

main().catch(e => { console.error(e); process.exit(1); });
