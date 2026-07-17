#!/usr/bin/env node
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'url';
import { ensureJoinQuantSession } from '../../node_api/examples/joinquant_strategy/request/ensure-session.js';
import { JoinQuantStrategyClient } from '../../node_api/examples/joinquant_strategy/request/joinquant-strategy-client.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ID_MAP = JSON.parse(fs.readFileSync(path.join(__dirname, '.algorithm_ids.json'), 'utf8'));

// Check NEW v4 backtests (just submitted)
const V4_RUN2 = JSON.parse(fs.readFileSync(path.join(__dirname, '.v4_submitted.json'), 'utf8'));

async function main() {
  await ensureJoinQuantSession({ headed: false, headless: true });
  const client = new JoinQuantStrategyClient();
  const all = {};
  for (const item of V4_RUN2) {
    const algo = ID_MAP[item.name];
    if (!algo) continue;
    try {
      const ctx = await client.getStrategyContext(algo.algorithmId);
      const r = await client.getLog(item.backtestId, ctx);
      const state = r?.data?.state;
      const logs = r?.data?.logArr || [];
      // Filter for unique error patterns
      const seen = new Set();
      const patterns = [];
      for (const l of logs) {
        let s = String(l);
        s = s.replace(/\d{6}\.[A-Z]{4}/g, 'XXXXXX.XXXX');
        s = s.replace(/\d{4}-\d{2}-\d{2}/g, 'YYYY-MM-DD');
        s = s.replace(/0\.\d+/g, 'X.XX');
        s = s.replace(/\b\d+\b/g, 'N');
        s = s.substring(0, 300);
        if (s.includes('jqcore') || s.includes('jqdata') || s.includes('jqboson')) continue;
        if (s.includes('positions 中不存在')) continue;
        if (s.includes('User Agreement')) continue;
        if (s.includes('版本')) continue;
        if (s.includes('Rule:')) continue;
        if (s.includes('RuleHint')) continue;
        if (s.startsWith('Loading')) continue;
        if (s.startsWith('GET ')) continue;
        if (s.startsWith('◇') || s.startsWith('🔍') || s.startsWith('✅') || s.startsWith('🔌')) continue;
        if (s.includes('Error') || s.includes('error') || s.includes('失败') || s.includes('Traceback') || s.includes('Trace')) {
          if (!seen.has(s)) {
            seen.add(s);
            patterns.push(s);
          }
        }
      }
      all[item.name] = { state, btId: item.backtestId, logs: logs.length, errors: patterns };
      console.log(`${item.name}: state=${state} logs=${logs.length} btId=${item.backtestId.substring(0,12)}`);
      if (patterns.length > 0) {
        console.log(`  --- ${patterns.length} error patterns ---`);
        for (const p of patterns.slice(0, 8)) console.log(`  ${p}`);
      } else {
        // Show last 3 non-system log lines
        const interesting = logs.filter(l => {
          const s = String(l);
          return !s.includes('jqcore') && !s.includes('jqdata') && !s.includes('jqboson') &&
                 !s.includes('Loading') && !s.includes('Rule') && !s.startsWith('GET ');
        }).slice(-5);
        for (const l of interesting) console.log(`  | ${String(l).substring(0, 200)}`);
      }
    } catch (e) {
      console.log(`${item.name}: ERROR ${e.message}`);
    }
  }
  fs.writeFileSync(path.join(__dirname, '.v4_run2_logs.json'), JSON.stringify(all, null, 2));
}
main().catch(e => { console.error(e); process.exit(1); });
