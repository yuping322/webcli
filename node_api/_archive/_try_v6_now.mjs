#!/usr/bin/env node
/**
 * Try to run backtest on the v6 strategy using Playwright browser automation.
 * This navigates to JQ edit page and clicks "运行回测" button.
 * If blocked by parallel limit, tries again every 30s.
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { chromium } from 'playwright';
import { loadJson } from './examples/joinquant_strategy/request/joinquant-strategy-client.js';
import { SESSION_FILE } from './examples/joinquant_strategy/paths.js';

const ALGO_ID = '55e5ba0f06e5a74d07626aba693f318f';
const STRATEGY_FILE = '/Users/fengzhi/Downloads/git/webcli/jqtest/strategies/quantgpt_v6_alpha_csi1000/strategy.py';

function normalizeCookies(cookies) {
  return cookies.map(c => {
    const e = c.expires;
    let expires = undefined;
    if (e != null && typeof e === 'object') expires = Number(e.low ?? 2147483647);
    else if (e != null) expires = Number(e);
    if (expires == null || expires < 0 || expires > 2147483647) expires = 2147483647;
    return { ...c, expires };
  });
}

async function tryBacktest(page, code) {
  // First set the code via CodeMirror
  let codeSet = await page.evaluate((c) => {
    let editor = null;
    if (typeof window.codeEditor !== 'undefined' && window.codeEditor.setValue) editor = window.codeEditor;
    if (!editor) { const cm = document.querySelector('.CodeMirror'); if (cm?.CodeMirror?.setValue) editor = cm.CodeMirror; }
    if (!editor && typeof window.editor !== 'undefined' && window.editor.setValue) editor = window.editor;
    if (!editor) {
      const els = document.querySelectorAll('textarea');
      for (const ta of els) {
        if (ta.id === 'code' || ta.name === 'algorithm[code]') {
          if (ta.nextElementSibling?.classList.contains('CodeMirror') && ta.nextElementSibling.CodeMirror) {
            editor = ta.nextElementSibling.CodeMirror;
          }
        }
      }
    }
    if (editor) { editor.setValue(c); return true; }
    return false;
  }, code);
  if (!codeSet) { console.log('  ⚠️ CodeMirror not found, trying textarea fallback...'); }
  
  // Wait for compile
  await page.waitForTimeout(3000);
  
  // Click the run backtest button
  const btnExists = await page.evaluate(() => {
    const buttons = document.querySelectorAll('a, button, input[type=button]');
    for (const btn of buttons) {
      const text = (btn.textContent || btn.value || '').trim();
      if (text.includes('运行回测') || text.includes('运行回')) {
        btn.click();
        return true;
      }
    }
    return false;
  });
  
  if (btnExists) {
    console.log('  Clicked 运行回测 button');
    await page.waitForTimeout(5000);
    
    // Check for error dialog
    const pageText = await page.textContent('body');
    if (pageText.includes('并行') || pageText.includes('系统繁忙')) {
      return { success: false, reason: 'parallel_limit' };
    }
    if (page.url().includes('backtestId=') || page.url().includes('backtestResult')) {
      const match = page.url().match(/backtestId=([a-f0-9]+)/);
      if (match) return { success: true, backtestId: match[1] };
    }
    return { success: true, reason: 'maybe_clicked' };
  }
  
  return { success: false, reason: 'no_button' };
}

async function main() {
  console.log('=== v6 Backtest via Playwright ===');
  const code = fs.readFileSync(STRATEGY_FILE, 'utf8');
  console.log(`[1] Code: ${code.length} chars`);
  
  const sessionData = loadJson(SESSION_FILE);
  const jqCookies = normalizeCookies(sessionData.cookies.filter(c =>
    c.domain.includes('joinquant.com')));
  
  const browser = await chromium.launch({
    headless: true,
    args: ['--no-sandbox', '--disable-gpu']
  });
  
  try {
    const ctx = await browser.newContext({ userAgent: 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36' });
    await ctx.addCookies(jqCookies);
    const page = await ctx.newPage();
    
    console.log('[2] Navigating to edit page...');
    await page.goto(`https://www.joinquant.com/algorithm/index/edit?algorithmId=${ALGO_ID}`, {
      waitUntil: 'networkidle', timeout: 30000
    });
    await page.waitForTimeout(3000);
    console.log(`    URL: ${page.url()}`);
    
    // Try up to 10 times with 30s intervals
    for (let i = 1; i <= 10; i++) {
      const now = new Date().toISOString().slice(11, 19);
      process.stdout.write(`[${now}] Attempt ${i}/10 ... `);
      
      const result = await tryBacktest(page, code);
      if (result.success) {
        console.log(`✅ SUCCESS! backtestId=${result.backtestId || '?'}`);
        console.log(`Link: https://www.joinquant.com/algorithm/backtest?backtestId=${result.backtestId}`);
        
        // Save to state
        const stateFile = '/Users/fengzhi/Downloads/git/webcli/jqtest/.batch-state.json';
        try {
          const state = JSON.parse(fs.readFileSync(stateFile, 'utf8'));
          state.running = state.running || {};
          state.running['quantgpt_v6_alpha_csi1000__strategy'] = {
            name: 'quantgpt_v6_alpha_csi1000', version: 'strategy',
            algorithmId: ALGO_ID, backtestId: result.backtestId,
            startedAt: new Date().toISOString()
          };
          fs.writeFileSync(stateFile, JSON.stringify(state, null, 2));
        } catch {}
        return;
      }
      
      if (result.reason === 'parallel_limit') {
        console.log('⏳ parallel limit, waiting 30s...');
        await page.goto(`https://www.joinquant.com/algorithm/index/edit?algorithmId=${ALGO_ID}`, {
          waitUntil: 'domcontentloaded', timeout: 30000
        }).catch(() => {});
        await page.waitForTimeout(3000);
        await new Promise(r => setTimeout(r, 30000));
      } else {
        console.log(`❌ ${result.reason}`);
        break;
      }
    }
    
    console.log('❌ All attempts failed');
    const body = await page.textContent('body');
    const match = body.match(/(并行[^，。]*|系统繁忙[^，。]*)/);
    if (match) console.log('JQ says:', match[0]);
    
  } finally {
    await browser.close();
  }
}

main().catch(e => console.error('Fatal:', e.message));
