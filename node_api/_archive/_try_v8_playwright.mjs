import fs from 'node:fs';
import { chromium } from 'playwright';
import { loadJson } from './joinquant_strategy/request/joinquant-strategy-client.js';
import { SESSION_FILE } from './joinquant_strategy/paths.js';

const ALGO_ID = 'd1d70a848592c8b66dd3c80f6e917f67';
const STRATEGY_FILE = '/Users/fengzhi/Downloads/git/webcli/jqtest/strategies/quantgpt_v8_alpha_csi1000/strategy.py';

async function main() {
  console.log('=== v8 Playwright Backtest ===');
  const code = fs.readFileSync(STRATEGY_FILE, 'utf8');
  console.log('Code:', code.length, 'chars');

  const sessionData = loadJson(SESSION_FILE);
  const browser = await chromium.launch({ headless: true, args: ['--no-sandbox'] });
  const ctx = await browser.newContext({ userAgent: 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36' });
  
  const jqCookies = sessionData.cookies
    .filter(c => c.domain === 'www.joinquant.com' || c.domain === '.joinquant.com')
    .map(c => ({ ...c, expires: c.expires ? Number(c.expires) : undefined }));
  await ctx.addCookies(jqCookies);
  const page = await ctx.newPage();

  console.log('Navigating to edit page...');
  await page.goto(`https://www.joinquant.com/algorithm/index/edit?algorithmId=${ALGO_ID}`, { waitUntil: 'domcontentloaded', timeout: 30000 });
  await page.waitForLoadState('networkidle', { timeout: 20000 }).catch(() => {});
  await page.waitForTimeout(3000);
  console.log('Page loaded:', page.url().slice(0, 80));
  await page.screenshot({ path: '/tmp/v8_edit_page.png', fullPage: true });

  // Set code via CodeMirror
  const codeSet = await page.evaluate((c) => {
    let editor = window.codeEditor || window.editor;
    const cm = document.querySelector('.CodeMirror');
    if (cm && cm.CodeMirror) editor = cm.CodeMirror;
    if (!editor && typeof CodeMirror !== 'undefined') {
      document.querySelectorAll('.CodeMirror').forEach(el => { if(el.CodeMirror) editor = el.CodeMirror; });
    }
    if (editor) { editor.setValue(c); return true; }
    return false;
  }, code);
  console.log('CodeMirror setValue:', codeSet);

  // Save
  const saveBtn = page.locator('button:has-text("保存"), a:has-text("保存"), #save').first();
  if (await saveBtn.count() > 0) {
    await saveBtn.click();
    console.log('Save clicked');
    await page.waitForTimeout(3000);
  }

  // Click 运行回测
  const btns = await page.evaluate(() => {
    const found = [];
    document.querySelectorAll('button, a, input[type="button"]').forEach(el => {
      const t = (el.textContent || el.value || '').trim().slice(0, 30);
      if(t) found.push({tag: el.tagName, id: el.id, text: t, visible: el.offsetParent !== null});
    });
    return found;
  });
  console.log('Buttons:', JSON.stringify(btns.filter(b => b.text.includes('运行') || b.text.includes('回测') || b.id.includes('backtest') || b.id.includes('full'))));

  // Try clicking run backtest
  const runBtn = page.locator('#full-backtest-button').first();
  if (await runBtn.count() > 0) {
    await runBtn.evaluate(el => { el.removeAttribute('style'); el.click(); });
    console.log('full-backtest-button clicked');
  } else {
    await page.evaluate(() => {
      document.querySelectorAll('button, a').forEach(el => {
        if (el.textContent.includes('运行回测')) { el.click(); }
      });
    });
    console.log('Run clicked via text search');
  }
  await page.waitForTimeout(8000);

  const url = page.url();
  console.log('URL after run:', url.slice(0, 200));
  const match = url.match(/backtestId=([^&]+)/);
  if (match) {
    console.log('✅ Backtest submitted! ID:', match[1]);
  } else {
    await page.screenshot({ path: '/tmp/v8_after_run.png', fullPage: true });
    console.log('⚠️ No backtestId, screenshot saved');
    const body = await page.textContent('body');
    const errIdx = body.toLowerCase().indexOf('error') !== -1 ? body.toLowerCase().indexOf('error') : body.indexOf('50001');
    if (errIdx >= 0) console.log('Error context:', body.slice(Math.max(0,errIdx-30), errIdx+200));
  }

  await browser.close();
}
main().catch(e => { console.error(e.message); process.exit(1); });
