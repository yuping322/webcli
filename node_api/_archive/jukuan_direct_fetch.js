#!/usr/bin/env node
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { ensureJoinQuantSession } from './joinquant_strategy/request/ensure-session.js';
import { JoinQuantStrategyClient } from './joinquant_strategy/request/joinquant-strategy-client.js';

const SESSION_FILE = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '.sessions', 'joinquant.json');

async function main() {
  await ensureJoinQuantSession({ headed: true });
  const session = JSON.parse(fs.readFileSync(SESSION_FILE, 'utf8'));
  const cookies = (session.cookies || []).map(c => `${c.name}=${c.value}`).join('; ');
  const algorithmId = 'a006b2c3368c6761d02fb651dc6ee19c';
  
  // Get token from edit page
  const editRes = await fetch(`https://www.joinquant.com/algorithm/index/edit?algorithmId=${algorithmId}`, {
    headers: { 'Cookie': cookies }
  });
  const html = await editRes.text();
  const tokenMatch = html.match(/window\.tokenData\s*=\s*{[\s\S]*?value:\s*['"]([^'"]+)['"]/) ||
                     html.match(/var\s+token\s*=\s*['"]([^'"]+)['"]/);
  const token = tokenMatch?.[1] || '';
  
  // Also extract internal algorithmId
  const internalIdMatch = html.match(/name="algorithm\[algorithmId\]"\s+value="([^"]+)"/);
  const internalId = internalIdMatch?.[1] || algorithmId;
  
  console.log('URL ID:', algorithmId);
  console.log('Internal ID:', internalId);
  console.log('Token:', token?.slice(0, 20));
  
  // Try with URL ID
  let body = new URLSearchParams();
  body.append('algorithm[algorithmId]', algorithmId);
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
      'User-Agent': 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/123.0.0.0 Safari/537.36',
      'X-Requested-With': 'XMLHttpRequest',
    },
    body: body.toString()
  });
  console.log('\nWith URL ID:', await res.text());
  
  // Try with internal ID
  body = new URLSearchParams();
  body.append('algorithm[algorithmId]', internalId);
  body.append('algorithm[code]', '');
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
      'User-Agent': 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/123.0.0.0 Safari/537.36',
      'X-Requested-With': 'XMLHttpRequest',
    },
    body: body.toString()
  });
  console.log('\nWith internal ID:', await res.text());
  
  // Try with user ID and name
  const userIdMatch = html.match(/name="algorithm\[userId\]"\s+value="([^"]+)"/);
  const userId = userIdMatch?.[1] || '';
  const nameMatch = html.match(/<title>(.*?)<\/title>/);
  const name = nameMatch?.[1]?.replace(' - 聚宽', '').trim() || 'test';
  console.log('User ID:', userId);
  console.log('Name:', name);
  
  body = new URLSearchParams();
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
  
  res = await fetch('https://www.joinquant.com/algorithm/index/build?ajax=1', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/x-www-form-urlencoded; charset=UTF-8',
      'Cookie': cookies,
      'User-Agent': 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/123.0.0.0 Safari/537.36',
      'X-Requested-With': 'XMLHttpRequest',
    },
    body: body.toString()
  });
  console.log('\nWith userId+name:', await res.text());
}

main().catch(e => { console.error(e); process.exit(1); });
