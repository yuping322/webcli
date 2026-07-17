/**
 * Try to run backtest on an existing strategy using 
 * full Playwright with JavaScript evaluation workarounds
 */
import fs from 'node:fs';
import { chromium } from 'playwright';
import { loadJson } from './joinquant_strategy/request/joinquant-strategy-client.js';
import { JoinQuantStrategyClient } from './joinquant_strategy/request/joinquant-strategy-client.js';
import { SESSION_FILE } from './joinquant_strategy/paths.js';

const STRATEGY_FILE = '/Users/fengzhi/Downloads/git/webcli/jqtest/strategies/quantgpt_v4_alpha_csi1000/strategy.py';
const STRATEGY_NAME = 'quantgpt_v4_alpha_csi1000';
const algorithmId = '55e5ba0f06e5a74d07626aba693f318f';

function normalizeCookies(cookies) {
  return cookies.map(c => {
    const e = c.expires;
    let expires = undefined;
    if (e != null && typeof e === 'object') {
      expires = (e.low != null) ? Number(e.low) : undefined;
    } else if (e != null && typeof e === 'bigint') {
      expires = Number(e);
    } else if (e != null) {
      expires = Number(e);
    }
    if (expires != null && (expires < 0 || expires > 2147483647)) {
      expires = 2147483647;
    }
    return { ...c, expires };
  });
}

async function main() {
  console.log('='.repeat(60));
  console.log(`Try backtest on existing strategy: ${algorithmId}`);
  console.log('='.repeat(60));

  const code = fs.readFileSync(STRATEGY_FILE, 'utf8');
  console.log(`[1] Code: ${code.length} chars`);

  const sessionData = loadJson(SESSION_FILE);

  const browser = await chromium.launch({
    headless: true,
    args: ['--no-sandbox', '--disable-gpu', '--disable-dev-shm-usage']
  });

  try {
    const browserContext = await browser.newContext({
      userAgent: 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/136.0.0.0 Safari/537.36'
    });

    const jqCookies = normalizeCookies(
      sessionData.cookies.filter(c =>
        c.domain === 'www.joinquant.com' || c.domain === '.joinquant.com' || c.domain === 'joinquant.com'
      )
    );
    await browserContext.addCookies(jqCookies);
    const page = await browserContext.newPage();

    // Navigate to edit page
    console.log(`\n[2] Opening edit page for algorithmId=${algorithmId}...`);
    await page.goto(`https://www.joinquant.com/algorithm/index/edit?algorithmId=${algorithmId}`, {
      waitUntil: 'domcontentloaded',
      timeout: 30000
    });
    await page.waitForLoadState('networkidle', { timeout: 20000 }).catch(() => {});
    await page.waitForTimeout(3000);
    console.log(`    URL: ${page.url()}`);

    // Step A: Set the code via CodeMirror API
    console.log('\n[3] Setting code via CodeMirror API...');
    const codeSet = await page.evaluate((c) => {
      // Try various CodeMirror accessors
      let editor = null;

      // Method 1: window.codeEditor
      if (typeof window.codeEditor !== 'undefined' && window.codeEditor.setValue) {
        editor = window.codeEditor;
      }
      // Method 2: document.querySelector('.CodeMirror').CodeMirror
      if (!editor) {
        const cm = document.querySelector('.CodeMirror');
        if (cm && cm.CodeMirror && cm.CodeMirror.setValue) {
          editor = cm.CodeMirror;
        }
      }
      // Method 3: window.editor
      if (!editor && typeof window.editor !== 'undefined' && window.editor.setValue) {
        editor = window.editor;
      }
      // Method 4: Find via codemirror instances
      if (!editor) {
        const textareas = document.querySelectorAll('textarea');
        for (const ta of textareas) {
          if (ta.id === 'code' || ta.name === 'algorithm[code]') {
            if (ta.nextElementSibling && ta.nextElementSibling.classList.contains('CodeMirror')) {
              const cmEl = ta.nextElementSibling;
              if (cmEl.CodeMirror) {
                editor = cmEl.CodeMirror;
                break;
              }
            }
          }
        }
      }

      if (editor) {
        editor.setValue(c);
        return { success: true, method: editor.constructor ? 'CodeMirror' : 'unknown' };
      }
      return { success: false, message: 'No CodeMirror editor found' };
    }, code);
    console.log(`    Code set: ${JSON.stringify(codeSet)}`);

    // Step B: Set backtest config via JavaScript
    console.log('\n[4] Setting backtest config...');
    const configSet = await page.evaluate(() => {
      const startInput = document.querySelector('#startTime, input[name="backtest[startTime]"]');
      const endInput = document.querySelector('#endTime, input[name="backtest[endTime]"]');
      const capitalInput = document.querySelector('#baseCapital, input[name="backtest[baseCapital]"]');

      if (startInput) {
        startInput.removeAttribute('readonly');
        startInput.value = '2023-01-01';
      }
      if (endInput) {
        endInput.removeAttribute('readonly');
        endInput.value = '2025-12-31';
      }
      if (capitalInput) {
        capitalInput.removeAttribute('readonly');
        capitalInput.value = '1000000';
      }

      return {
        startFound: !!startInput,
        endFound: !!endInput,
        capitalFound: !!capitalInput,
        startVal: startInput ? startInput.value : null,
        endVal: endInput ? endInput.value : null,
        capVal: capitalInput ? capitalInput.value : null
      };
    });
    console.log(`    Config: ${JSON.stringify(configSet)}`);

    // Step C: Click save button first
    console.log('\n[5] Clicking save...');
    const saveResult = await page.evaluate(() => {
      // Try to find save button
      const btns = document.querySelectorAll('button, a, input[type="submit"], input[type="button"]');
      for (const btn of btns) {
        if (btn.textContent.includes('保存') || btn.value === '保存' || btn.id === 'save') {
          btn.click();
          return { clicked: true, text: btn.textContent || btn.value, id: btn.id };
        }
      }
      return { clicked: false, message: 'No save button found' };
    });
    console.log(`    Save: ${JSON.stringify(saveResult)}`);
    await page.waitForTimeout(3000);

    // Step D: Click 运行回测 button
    console.log('\n[6] Clicking "运行回测"...');
    const runResult = await page.evaluate(() => {
      // Try full-backtest-button
      const fb = document.querySelector('#full-backtest-button');
      if (fb) {
        fb.removeAttribute('style');
        fb.click();
        return { clicked: true, method: 'full-backtest-button', visible: true };
      }

      // Try finding by text
      const allElements = document.querySelectorAll('*');
      for (const el of allElements) {
        if (el.textContent && el.textContent.includes('运行回测') && el.offsetParent !== null) {
          el.click();
          return { clicked: true, method: 'text-search', tag: el.tagName, id: el.id };
        }
      }

      // Try clicking any button that triggers backtest
      const btns = document.querySelectorAll('button, a');
      for (const btn of btns) {
        if (btn.textContent.includes('运行') || btn.id === 'full-backtest-button') {
          btn.click();
          return { clicked: true, method: 'partial-text', text: btn.textContent.trim().slice(0, 30), id: btn.id };
        }
      }
      return { clicked: false, message: 'No run button found' };
    });
    console.log(`    Run: ${JSON.stringify(runResult)}`);
    await page.waitForTimeout(5000);

    // Check URL after click
    const urlAfter = page.url();
    console.log(`    URL after: ${urlAfter}`);

    const btMatch = urlAfter.match(/backtestId=([^&]+)/);
    if (btMatch) {
      const backtestId = btMatch[1];
      console.log(`\n✅ Backtest started! ID: ${backtestId}`);

      // Poll for results
      console.log('\n[7] Polling for results...');
      const client = new JoinQuantStrategyClient({ sessionPayload: sessionData });
      const maxWaitMs = 600 * 1000;
      const pollMs = 30 * 1000;
      const startMs = Date.now();
      let completed = false;

      while (Date.now() - startMs < maxWaitMs) {
        await new Promise(resolve => setTimeout(resolve, pollMs));
        try {
          const stats = await client.getBacktestStats(backtestId);
          process.stdout.write('.');
          if (stats?.data && typeof stats.data === 'object') {
            const keys = Object.keys(stats.data);
            if (keys.includes('report_done_seconds') || keys.includes('annual_return') || keys.includes('total_return')) {
              console.log('\n\n✅ Done!');
              completed = true;
              console.log(JSON.stringify(stats.data, null, 2));
              break;
            }
          }
        } catch (e) {
          process.stdout.write('x');
        }
      }

      if (!completed) {
        console.log('\nPoll timeout');
      }
    } else {
      console.log(`\n⚠️ No backtestId in URL`);
      // Check for errors on page
      const bodyText = await page.textContent('body');
      const errMatch = bodyText.match(/错误|失败|error|fail|50001/i);
      if (errMatch) {
        console.log(`    Error on page: "${errMatch[0]}"`);
        const context = bodyText.slice(Math.max(0, bodyText.indexOf(errMatch[0]) - 50), bodyText.indexOf(errMatch[0]) + 200);
        console.log(`    Context: ...${context}...`);
      }
      await page.screenshot({ path: '/tmp/v4_after_run.png', fullPage: true });
      console.log('    Screenshot: /tmp/v4_after_run.png');
    }

    await browser.close();
  } catch (err) {
    console.error('\n❌ Error:', err.message);
    if (err.stack) console.error(err.stack.slice(0, 800));
    await browser.close().catch(() => {});
    process.exit(1);
  }
}

main();
