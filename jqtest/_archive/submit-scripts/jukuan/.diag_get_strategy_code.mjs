#!/usr/bin/env node
import fs from 'node:fs';
import { ensureJoinQuantSession } from '/Users/fengzhi/Downloads/git/webcli/node_api/examples/joinquant_strategy/request/ensure-session.js';

const IDS = JSON.parse(fs.readFileSync('.algorithm_ids.json', 'utf8'));
const TARGETS = {
  'jukuan_alpha_zoo_top3_csi1000': 'a5a01bc2d49eb955f01e901123392aab',
  'jukuan_moneyflow_atr_davol_csi1000': '3021f7c80f03ef9b966d2cbbf7dc6768',
  'jukuan_final_alpha_v7_csi500': '663456cbbc4fd3059c4d6bdb9f84897a',
  'jukuan_north_smart_money_hs300': '7a929c59b782d7daf48fcff08708d5ff',
};

await ensureJoinQuantSession({ headed: false, headless: true });

for (const [name, algoId] of Object.entries(TARGETS)) {
  // Try the raw HTTP approach: fetch the algorithm edit page which has the code embedded
  // Go to the edit page and look for code in the response
  // First get session cookies
  const session = await ensureJoinQuantSession({ headed: false, headless: true });
  const cookieStr = Object.entries(session.cookies || {}).map(([k,v]) => `${k}=${v}`).join('; ');
  
  try {
    // Get backtests page to find the latest saved strategy code
    const r = await fetch(`https://www.joinquant.com/algorithm/edit/?algorithmId=${algoId}&backtestType=1`, {
      headers: { 'Cookie': cookieStr }
    });
    const text = await r.text();
    // Look for code in various formats
    const codeMatch = text.match(/<textarea[^>]*id="code"[^>]*>([\s\S]*?)<\/textarea>/i);
    if (codeMatch) {
      const code = codeMatch[1] || '';
      fs.writeFileSync(`${name}.py`, code);
      console.log(`${name}: SAVED from textarea (${code.length} bytes)`);
    } else {
      // Try looking for it in a script tag
      const match = text.match(/code\s*=\s*['"]([\s\S]*?)['"];?\s*\n/);
      if (match) {
        console.log(`${name}: found code via regex (${match[1].length} chars)`);
      }
      console.log(`${name}: code not found in edit page (page length ${text.length})`);
      // Save a small sample for inspection
      fs.writeFileSync(`.diag_page_${name}.html`, text.substring(0, 50000));
    }
  } catch (e) {
    console.log(`${name}: ERROR ${String(e).substring(0,200)}`);
  }
}
