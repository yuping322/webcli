#!/usr/bin/env node
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'url';
import { ensureJoinQuantSession } from '../../node_api/examples/joinquant_strategy/request/ensure-session.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ID_MAP = JSON.parse(fs.readFileSync(path.join(__dirname, '.algorithm_ids.json'), 'utf8'));

async function main() {
  const session = await ensureJoinQuantSession({ headed: false, headless: true });
  // Use the session directly
  const cookies = session.cookies || session;
  console.log('session type:', typeof session, Object.keys(session || {}));
  // Try the list backtests page directly
  for (const [name, info] of Object.entries(ID_MAP)) {
    if (!name.includes('sw6') && !name.includes('wq_three')) continue;
    try {
      // Try fetching /algorithm/backtest/ to list recent backtests
      const url = `https://www.joinquant.com/algorithm/backtest/?algorithmId=${info.algorithmId}`;
      const r = await fetch(url, {
        headers: {
          'Cookie': typeof session === 'string' ? session : Object.entries(session).map(([k,v]) => `${k}=${v}`).join('; '),
        }
      });
      const text = await r.text();
      // Extract backtestIds from the page
      const matches = text.match(/backtestId['":\s]+([a-f0-9]{32})/gi) || [];
      console.log(`${name}: backtestIds found:`, matches.length, matches.slice(0, 3));
    } catch (e) {
      console.log(`${name}: ERROR ${e.message}`);
    }
  }
}
main().catch(e => { console.error(e); process.exit(1); });
