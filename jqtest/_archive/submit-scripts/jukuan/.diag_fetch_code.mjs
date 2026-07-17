#!/usr/bin/env node
import fs from 'node:fs';
import path from 'node:path';
import { ensureJoinQuantSession } from '/Users/fengzhi/Downloads/git/webcli/node_api/examples/joinquant_strategy/request/ensure-session.js';
import { JoinQuantStrategyClient } from '/Users/fengzhi/Downloads/git/webcli/node_api/examples/joinquant_strategy/request/joinquant-strategy-client.js';

const ROOT = '.';
const IDS = JSON.parse(fs.readFileSync(path.join(ROOT, '.algorithm_ids.json'), 'utf8'));
const TARGETS = [
  { name: 'jukuan_alpha_zoo_top3_csi1000', file: 'alpha_zoo_top3_csi1000.py' },
  { name: 'jukuan_moneyflow_atr_davol_csi1000', file: 'moneyflow_atr_davol_csi1000.py' },
  { name: 'jukuan_final_alpha_v7_csi500', file: 'final_alpha_v7_csi500.py' },
  { name: 'jukuan_north_smart_money_hs300', file: 'north_smart_money_hs300.py' },
];

await ensureJoinQuantSession({ headed: false, headless: true });
const client = new JoinQuantStrategyClient();

for (const t of TARGETS) {
  const algo = IDS[t.name];
  const url = `/algorithm/index/edit?algorithmId=${algo.algorithmId}`;
  console.log(`\n== ${t.name} (${algo.algorithmId.substring(0,12)}) ==`);
  try {
    // Fetch the raw HTML page
    const html = await client.request(url, { method: 'GET' });
    // The code is in a textarea with id="code"
    const codeMatch = html.match(/<textarea[^>]*id="code"[^>]*>([\s\S]*?)<\/textarea>/i);
    if (codeMatch) {
      // The code is HTML-escaped inside the textarea
      const code = codeMatch[1]
        .replace(/&lt;/g, '<')
        .replace(/&gt;/g, '>')
        .replace(/&amp;/g, '&')
        .replace(/&quot;/g, '"')
        .replace(/&#39;/g, "'");
      fs.writeFileSync(path.join(ROOT, t.file), code);
      console.log(`  SAVED ${t.file} (${code.length} bytes)`);
      console.log(`  First line: ${code.split('\n')[0]}`);
      console.log(`  Last line: ${code.trim().split('\n').at(-1)}`);
    } else {
      console.log(`  no code textarea found (page length ${html.length})`);
      // Check if code is in a different format
      const altMatch = html.match(/id="code"[^>]*>([\s\S]*?)<\/textarea>/i);
      if (altMatch) {
        console.log(`  found via alt regex, length=${altMatch[1].length}`);
      }
      // Save first 5000 chars for debugging
      fs.writeFileSync(`.diag_code_page_${t.name}.html`, html.substring(0, 30000));
    }
  } catch (e) {
    console.log(`  ERROR: ${String(e).substring(0,200)}`);
  }
}
