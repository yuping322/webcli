#!/usr/bin/env node
import fs from 'node:fs';
import { ensureJoinQuantSession } from './joinquant_strategy/request/ensure-session.js';
import { SESSION_FILE } from './joinquant_strategy/paths.js';

async function main() {
  await ensureJoinQuantSession({ headed: false });
  const session = JSON.parse(fs.readFileSync(SESSION_FILE, 'utf8'));
  const cookies = session.cookies.map(c => `${c.name}=${c.value}`).join('; ');
  const algorithmId = 'a006b2c3368c6761d02fb651dc6ee19c';

  // Get fresh token
  const editRes = await fetch(`https://www.joinquant.com/algorithm/index/edit?algorithmId=${algorithmId}`, {
    headers: { 'Cookie': cookies }
  });
  const html = await editRes.text();
  const token = html.match(/window\.tokenData\s*=\s*{[\s\S]*?value:\s*['"]([^'"]+)['"]/)?.[1] ||
                html.match(/var\s+token\s*=\s*['"]([^'"]+)['"]/)?.[1] || '';
  const intId = html.match(/name="algorithm\[algorithmId\]"\s+value="([^"]+)"/)?.[1] || algorithmId;
  const userId = html.match(/name="algorithm\[userId\]"\s+value="([^"]+)"/)?.[1] || '';
  const name = html.match(/id="title-box".*?value="([^"]+)"/)?.[1] || '';

  // Build base body
  function makeBody() {
    const body = new URLSearchParams();
    body.append('algorithm[algorithmId]', intId);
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
    return body;
  }

  const baseHeaders = { 'Content-Type': 'application/x-www-form-urlencoded; charset=UTF-8', 'Cookie': cookies };

  // Test 1: bare minimum
  let res = await fetch('https://www.joinquant.com/algorithm/index/build?ajax=1', {
    method: 'POST', headers: baseHeaders, body: makeBody().toString()
  });
  console.log('T1 bare min:', await res.text());

  // Test 2: +User-Agent
  res = await fetch('https://www.joinquant.com/algorithm/index/build?ajax=1', {
    method: 'POST', headers: { ...baseHeaders, 'User-Agent': 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36' }, body: makeBody().toString()
  });
  console.log('T2 +UA:', await res.text());

  // Test 3: +X-Requested-With
  res = await fetch('https://www.joinquant.com/algorithm/index/build?ajax=1', {
    method: 'POST', headers: { ...baseHeaders, 'X-Requested-With': 'XMLHttpRequest' }, body: makeBody().toString()
  });
  console.log('T3 +XRW:', await res.text());

  // Test 4: +Referer (edit page)
  res = await fetch('https://www.joinquant.com/algorithm/index/build?ajax=1', {
    method: 'POST', headers: { ...baseHeaders, 'Referer': `https://www.joinquant.com/algorithm/index/edit?algorithmId=${algorithmId}` }, body: makeBody().toString()
  });
  console.log('T4 +Referer:', await res.text());

  // Test 5: +Origin
  res = await fetch('https://www.joinquant.com/algorithm/index/build?ajax=1', {
    method: 'POST', headers: { ...baseHeaders, 'Origin': 'https://www.joinquant.com' }, body: makeBody().toString()
  });
  console.log('T5 +Origin:', await res.text());

  // Test 6: +Accept application/json
  res = await fetch('https://www.joinquant.com/algorithm/index/build?ajax=1', {
    method: 'POST', headers: { ...baseHeaders, 'Accept': 'application/json, text/javascript, */*; q=0.01' }, body: makeBody().toString()
  });
  console.log('T6 +Accept:', await res.text());

  // Test 7: ALL headers (like the client)
  res = await fetch('https://www.joinquant.com/algorithm/index/build?ajax=1', {
    method: 'POST', headers: {
      ...baseHeaders,
      'User-Agent': 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36',
      'Accept': 'application/json, text/javascript, */*; q=0.01',
      'Accept-Language': 'zh-CN,zh;q=0.9,en;q=0.8',
      'X-Requested-With': 'XMLHttpRequest',
      'Referer': `https://www.joinquant.com/algorithm/index/edit?algorithmId=${algorithmId}`,
    }, body: makeBody().toString()
  });
  console.log('T7 all headers (correct Referer):', await res.text());

  // Test 8: ALL headers like client but Referer=URL itself
  res = await fetch('https://www.joinquant.com/algorithm/index/build?ajax=1', {
    method: 'POST', headers: {
      ...baseHeaders,
      'User-Agent': 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36',
      'Accept': 'application/json, text/javascript, */*; q=0.01',
      'Accept-Language': 'zh-CN,zh;q=0.9,en;q=0.8',
      'X-Requested-With': 'XMLHttpRequest',
      'Referer': 'https://www.joinquant.com/algorithm/index/build?ajax=1',
    }, body: makeBody().toString()
  });
  console.log('T8 all headers (build Referer):', await res.text());

  // Test 9: POST to /algorithm/index/save (verify that endpoint still works)
  const saveBody = new URLSearchParams();
  saveBody.append('algorithm[algorithmId]', algorithmId);
  saveBody.append('algorithm[name]', name);
  saveBody.append('algorithm[code]', 'def initialize(context):\n    run_daily(handle, time="14:50")\ndef handle(context):\n    pass');
  saveBody.append('token', token);
  saveBody.append('ajax', '1');
  res = await fetch('https://www.joinquant.com/algorithm/index/save?ajax=1', {
    method: 'POST', headers: { ...baseHeaders, 'X-Requested-With': 'XMLHttpRequest' }, body: saveBody.toString()
  });
  console.log('T9 save:', await res.text());

  // Test 10: POST to garbage URL to check server default response
  res = await fetch('https://www.joinquant.com/algorithm/index/build_garbage?ajax=1', {
    method: 'POST', headers: baseHeaders, body: makeBody().toString()
  });
  console.log('T10 garbage URL:', await res.text());
}

main().catch(e => { console.error(e); process.exit(1); });
