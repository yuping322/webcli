#!/usr/bin/env node
import fs from 'node:fs';
import path from 'node:path';
import { ensureJoinQuantSession } from './joinquant_strategy/request/ensure-session.js';
import { JoinQuantStrategyClient } from './joinquant_strategy/request/joinquant-strategy-client.js';
import { sleep } from './joinquant_strategy/utils/cli.js';

const STRATEGY_DIR = '/Users/fengzhi/Downloads/git/webcli/jqtest/jukuan';
const MAPPING_FILE = path.join(STRATEGY_DIR, '.algorithm_ids.json');
const RESULT_FILE = path.join(STRATEGY_DIR, '.browser_results.json');

const ORDER = [
  ['jukuan_sw6_vp_sector', 'sw6_vp_sector_strategy.py'],
  ['jukuan_wq_three_factors', 'wq_three_factors.py'],
  ['jukuan_csi1000_lowvol_stable', 'csi1000_lowvol_stable.py'],
  ['jukuan_best_v4_12factors', 'best_v4_12factors.py'],
  ['jukuan_month_end_effect', 'month_end_effect.py'],
  ['jukuan_hs300_orthogonal', 'hs300_orthogonal_factors.py'],
  ['jukuan_v7_close_amount_neut', 'v7_close_amount_neut.py'],
  ['jukuan_b_group_fundamental', 'b_group_fundamental.py'],
  ['jukuan_wq6_csi2000_k30', 'wq6_csi2000_k30.py'],
  ['jukuan_mom_lowvol_csi500', 'mom_lowvol_csi500.py'],
];

async function tryBrowserSubmit() {
  const { chromium } = await import('playwright');
  
  await ensureJoinQuantSession({ headed: false });
  const sessionFile = path.resolve('./.sessions/joinquant.json');
  const session = JSON.parse(fs.readFileSync(sessionFile, 'utf8'));
  
  const mapping = JSON.parse(fs.readFileSync(MAPPING_FILE, 'utf8'));
  const client = new JoinQuantStrategyClient();
  const results = [];

  for (const [name, filePath] of ORDER) {
    const entry = mapping[name];
    if (!entry) { console.log(`\nSkip ${name}: no id`); continue; }

    console.log(`\n${'='.repeat(60)}`);
    console.log(`${name}`);
    console.log(`${'='.repeat(60)}`);

    // Save code first using API
    const code = fs.readFileSync(path.join(STRATEGY_DIR, filePath), 'utf8');
    const ctx = await client.getStrategyContext(entry.algorithmId);
    await client.saveStrategy(entry.algorithmId, name, code, ctx);

    // Use browser to click "run backtest"
    const browser = await chromium.launch({ headless: false });
    const context = await browser.newContext({
      storageState: session.storageState || undefined,
      viewport: { width: 1280, height: 720 }
    });
    
    // Set cookies from session
    if (session.cookies) {
      await context.addCookies(session.cookies.map(c => ({
        name: c.name, value: c.value, domain: '.joinquant.com', path: '/'
      })));
    }

    const page = await context.newPage();
    
    // Listen for API responses
    let backtestId = null;
    page.on('response', async resp => {
      if (resp.url().includes('/algorithm/index/build')) {
        try {
          const body = JSON.parse(await resp.text());
          if (body.data?.backtestId) backtestId = body.data.backtestId;
          console.log(`  build API response:`, JSON.stringify(body).slice(0, 150));
        } catch {}
      }
      if (resp.url().includes('backtestId=')) {
        const match = resp.url().match(/backtestId=([a-f0-9]+)/);
        if (match) backtestId = match[1];
      }
    });

    try {
      await page.goto(`https://www.joinquant.com/algorithm/index/edit?algorithmId=${entry.algorithmId}`, {
        waitUntil: 'networkidle', timeout: 30000
      });
      console.log('  page loaded');
      await sleep(3000);

      // Close any dialog
      await page.evaluate(() => {
        document.querySelectorAll('.modal-backdrop').forEach(el => el.remove());
        document.querySelectorAll('.modal').forEach(el => el.remove());
      });
      await sleep(1000);

      // Find and click "运行回测"
      const btn = await page.$('button:has-text("运行回测")');
      if (btn) {
        console.log('  clicking "运行回测"');
        await btn.click();
      } else {
        // Try other selectors
        const candidates = await page.$$('button, a.btn, [role="button"]');
        for (const c of candidates) {
          const txt = await c.textContent().catch(() => '');
          if (txt.includes('运行') && txt.includes('回测')) {
            console.log('  clicking:', txt.trim());
            await c.click();
            break;
          }
        }
      }

      await sleep(5000);
      
      if (!backtestId) {
        // Check URL
        const url = page.url();
        const m = url.match(/backtestId=([a-f0-9]+)/);
        if (m) backtestId = m[1];
        console.log(`  URL: ${url.slice(0, 120)}`);
      }

      if (backtestId) {
        console.log(`  Got backtestId: ${backtestId}`);
        results.push({ name, backtestId, status: 'running', ...(await pollResult(client, backtestId, ctx)) });
      } else {
        console.log('  No backtestId obtained');
        results.push({ name, status: 'error', reason: 'no backtestId from browser' });
      }
    } catch (e) {
      console.log(`  error: ${e.message.slice(0, 100)}`);
      results.push({ name, status: 'error', reason: e.message.slice(0, 100) });
    } finally {
      await browser.close();
    }

    fs.writeFileSync(RESULT_FILE, JSON.stringify(results, null, 2));
  }

  console.log('\n\n=== RESULTS ===');
  for (const r of results) console.log(`  ${r.name.padEnd(35)} ${r.status}`);
}

async function pollResult(client, backtestId, ctx) {
  const start = Date.now();
  const timeout = 900000;
  for (let i = 0; i < 60; i++) {
    await sleep(15000);
    const elapsed = Math.floor((Date.now() - start) / 1000);
    process.stdout.write(`  [${elapsed}s] `);
    try {
      const result = await client.getBacktestResult(backtestId, ctx);
      const state = result?.data?.state;
      process.stdout.write(`state=${state}\n`);
      if (state === '3') {
        const summary = result?.data?.result?.summary || {};
        return { status: 'done', summary };
      }
      if (state === '4') return { status: 'error', reason: 'state=4' };
    } catch (e) {
      process.stdout.write(`err\n`);
    }
  }
  return { status: 'timeout' };
}

tryBrowserSubmit().catch(e => { console.error('Fatal:', e); process.exit(1); });
