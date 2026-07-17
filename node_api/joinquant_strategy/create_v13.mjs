import fs from 'node:fs';
import { chromium } from 'playwright';
import { runStrategyWorkflow } from '/Users/fengzhi/Downloads/git/webcli/node_api/joinquant_strategy/request/strategy-runner.js';

const STRATEGY_FILE = '/Users/fengzhi/Downloads/git/webcli/jqtest/strategies/quantgpt_v13_prime_csi1000/strategy.py';
const SESSION_FILE = '/Users/fengzhi/Downloads/git/webcli/node_api/.sessions/joinquant.json';
const STRATEGY_NAME = 'quantgpt_v13_prime_csi1000';

async function createAlgorithmOnJQ() {
  const code = fs.readFileSync(STRATEGY_FILE, 'utf8');
  const session = JSON.parse(fs.readFileSync(SESSION_FILE, 'utf8'));

  const browser = await chromium.launch({ headless: true });
  const ctx = await browser.newContext({
    userAgent: 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36',
    viewport: { width: 1920, height: 1080 }
  });
  await ctx.addCookies(session.cookies.map(c => ({
    name: c.name, value: c.value, domain: '.joinquant.com', path: '/'
  })));
  const page = await ctx.newPage();

  try {
    // Step 1: Navigate to new algorithm page (no algorithmId => create new)
    console.log('Navigating to new algorithm page...');
    await page.goto('https://www.joinquant.com/algorithm/index/edit', {
      waitUntil: 'networkidle', timeout: 30000
    }).catch(() => page.waitForTimeout(5000));
    await page.waitForTimeout(3000);

    // Step 2: Close any modals
    await page.evaluate(() => {
      document.querySelectorAll('.modal-backdrop, .modal.in, .modal.show, div.modal')
        .forEach(el => el.remove());
    });

    // Step 3: Get current URL to find algorithmId
    const currentUrl = page.url();
    console.log('Current URL:', currentUrl);
    const algoIdMatch = currentUrl.match(/algorithmId=([^&]+)/);
    let algorithmId = algoIdMatch ? algoIdMatch[1] : null;
    console.log('Algorithm ID from URL:', algorithmId);

    // Step 4: Wait for the editor to load
    await page.waitForSelector('.CodeMirror, .ace_editor, textarea', { timeout: 15000 }).catch(() => {
      console.log('Editor not found, trying fallback...');
    });
    await page.waitForTimeout(2000);

    // Step 5: Try to set the strategy name
    const nameInput = await page.$('input[name="algorithm[name]"], input[id="algorithm_name"], input[placeholder*="策略"]');
    if (nameInput) {
      await nameInput.fill(STRATEGY_NAME);
      console.log('Set strategy name');
    }

    // Step 6: Paste code into editor
    // Try multiple approaches to set code
    const codeSet = await page.evaluate((code) => {
      // Try CodeMirror
      const cm = document.querySelector('.CodeMirror');
      if (cm && cm.CodeMirror) {
        cm.CodeMirror.setValue(code);
        return 'codemirror';
      }
      // Try textarea
      const ta = document.querySelector('textarea');
      if (ta) {
        ta.value = code;
        ta.dispatchEvent(new Event('input', { bubbles: true }));
        return 'textarea';
      }
      return 'none';
    }, code);

    console.log('Code set via:', codeSet);
    await page.waitForTimeout(3000);

    // If codemirror approach didn't work, try click & type
    if (codeSet === 'none') {
      console.log('Trying click-based approach...');
      const editor = await page.$('.CodeMirror');
      if (editor) {
        await editor.click();
        await page.keyboard.selectAll();
        await page.keyboard.paste(code);
        await page.waitForTimeout(2000);
      }
    }

    // Step 7: Click save button
    console.log('Looking for save button...');
    const saveBtns = [
      'a:has-text("保存")',
      'button:has-text("保存")',
      'input[value="保存"]',
      '#save-algorithm-button',
      'a[id="save-algorithm"]',
    ];
    let saved = false;
    for (const sel of saveBtns) {
      const btn = await page.$(sel);
      if (btn) {
        await btn.click();
        console.log('Clicked save:', sel);
        saved = true;
        break;
      }
    }
    if (!saved) {
      console.log('Save button not found, trying JS click...');
      saved = await page.evaluate(() => {
        const btn = document.querySelector('a:contains("保存"), input[value="保存"]');
        if (btn) { btn.click(); return true; }
        return false;
      });
    }
    console.log('Save clicked:', saved);

    // Wait for save to complete
    await page.waitForTimeout(5000);

    // Step 8: Get the new algorithm ID from URL after save
    const afterUrl = page.url();
    console.log('URL after save:', afterUrl);
    const algoIdAfter = afterUrl.match(/algorithmId=([^&]+)/);
    algorithmId = algoIdAfter ? algoIdAfter[1] : algorithmId;
    console.log('Final Algorithm ID:', algorithmId);

    await browser.close();
    return algorithmId;

  } catch (e) {
    console.error('Error creating algorithm:', e.message);
    await browser.close();
    return null;
  }
}

async function runBacktest(algorithmId) {
  if (!algorithmId) {
    console.error('No algorithm ID to run backtest');
    return;
  }
  console.log(`\nRunning backtest for algorithm ${algorithmId}...`);
  try {
    const result = await runStrategyWorkflow({
      algorithmId,
      codeFilePath: STRATEGY_FILE,
      startTime: '2025-01-01',
      endTime: '2026-06-30',
      baseCapital: '1000000',
      frequency: 'day',
      maxWait: 1200,
      pollInterval: 10
    });
    console.log('Backtest complete!');
    console.log('Result:', JSON.stringify(result.summary, null, 2));
    console.log('Backtest ID:', result.backtestId);
  } catch (e) {
    console.error('Backtest error:', e.message);
  }
}

async function main() {
  console.log('=== Creating quantgpt_v13_prime_csi1000 on JoinQuant ===\n');

  const algorithmId = await createAlgorithmOnJQ();
  if (algorithmId) {
    console.log(`\n✅ Algorithm created! ID: ${algorithmId}`);
    console.log(`Add to batch-config.json with:\n  {\n    "name": "quantgpt_v13_prime_csi1000",\n    "algorithmId": "${algorithmId}",\n    "versions": ["strategy"]\n  }`);

    // Now run backtest
    await runBacktest(algorithmId);
  } else {
    console.log('\n❌ Failed to create algorithm. Please create manually on JQ.');
  }
}

main().catch(e => console.error('Script error:', e));
