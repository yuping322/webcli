#!/usr/bin/env node
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'url';
import { ensureJoinQuantSession } from '../../node_api/examples/joinquant_strategy/request/ensure-session.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ID_MAP = JSON.parse(fs.readFileSync(path.join(__dirname, '.algorithm_ids.json'), 'utf8'));

async function main() {
  const session = await ensureJoinQuantSession({ headed: false, headless: true });
  // For sw6, get the backtests page directly
  for (const [name, info] of Object.entries(ID_MAP)) {
    if (!['jukuan_sw6_vp_sector', 'jukuan_wq_three_factors', 'jukuan_hs300_orthogonal'].includes(name)) continue;
    try {
      const url = `https://www.joinquant.com/algorithm/backtest/?algorithmId=${info.algorithmId}`;
      const r = await fetch(url, {
        headers: {
          'Cookie': typeof session === 'string' ? session : 
                    (session.cookies ? Object.entries(session.cookies).map(([k,v]) => `${k}=${v}`).join('; ') :
                     Object.entries(session).map(([k,v]) => `${k}=${v}`).join('; '))
        }
      });
      const text = await r.text();
      // Extract backtestIds - JQ uses 32-char hex
      const ids = [...new Set(text.match(/[a-f0-9]{32}/g) || [])];
      console.log(`${name}: ${ids.length} unique IDs found`);
      // Show recent ones
      if (ids.length > 0) console.log(`  recent:`, ids.slice(0, 3));
    } catch (e) {
      console.log(`${name}: ERROR ${e.message}`);
    }
  }
}
main().catch(e => { console.error(e); process.exit(1); });
