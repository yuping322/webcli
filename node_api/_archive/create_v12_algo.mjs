import fs from 'node:fs';
import { chromium } from 'playwright';

const SESSION_FILE = '/Users/fengzhi/Downloads/git/webcli/node_api/.sessions/joinquant.json';
const STRATEGY_FILE = '/Users/fengzhi/Downloads/git/webcli/jqtest/strategies/quantgpt_v12_ultimate_csi1000/strategy.py';
const CONFIG_FILE = '/Users/fengzhi/Downloads/git/webcli/jqtest/batch-config.json';
const STRATEGY_NAME = 'quantgpt_v12_ultimate_csi1000';

async function sleep(ms) { return new Promise(r => setTimeout(r, ms)); }

async function run() {
  console.log('=== v12 策略创建 + 提交 ===\n');
  
  const session = JSON.parse(fs.readFileSync(SESSION_FILE, 'utf8'));
  console.log('Session:', session.cookies?.length, 'cookies');
  
  const codeContent = fs.readFileSync(STRATEGY_FILE, 'utf8');
  console.log('Code:', codeContent.length, 'bytes');
  
  const browser = await chromium.launch({ 
    headless: true,
    args: ['--no-sandbox', '--disable-setuid-sandbox']
  });
  const ctx = await browser.newContext({
    userAgent: 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/125.0.0.0 Safari/537.36',
    viewport: { width: 1920, height: 1080 }
  });
  
  await ctx.addCookies(session.cookies.map(c => ({
    name: c.name, value: c.value, domain: '.joinquant.com', path: '/'
  })));
  
  const page = await ctx.newPage();
  
  try {
    // 1. 访问策略列表页
    console.log('Step 1: Visit list page...');
    await page.goto('https://www.joinquant.com/algorithm/index/list', { 
      waitUntil: 'domcontentloaded', timeout: 60000 
    });
    await sleep(5000);
    console.log('List page title:', await page.title());
    
    // 2. 检查浏览器版本警告并关闭
    try {
      const closeBtn = page.locator('button:has-text("关闭"), .modal-header .close, .close').first();
      if (await closeBtn.count() > 0) {
        await closeBtn.click();
        await sleep(1000);
        console.log('Closed browser warning');
      }
    } catch(e) {}
    
    // 3. 点击"新建策略"
    console.log('Step 2: Click "新建策略"...');
    const newBtn = page.locator('button:has-text("新建策略"), a:has-text("新建策略")').first();
    if (await newBtn.count() > 0) {
      await newBtn.click();
      console.log('Clicked 新建策略');
    } else {
      console.log('No 新建策略 button');
    }
    await sleep(3000);
    
    // 4. 处理创建modal - 输入策略名
    console.log('Step 3: Fill strategy name modal...');
    // 查找modal中的输入框
    let nameInput = page.locator('.modal-content input[type="text"], .modal-body input, #name, input[name="name"]').first();
    
    if (await nameInput.count() > 0) {
      await nameInput.fill(STRATEGY_NAME);
      console.log('Filled name:', STRATEGY_NAME);
      await sleep(1000);
      
      // 点击确认/确定按钮
      const confirmBtn = page.locator('button:has-text("确定"), button:has-text("确认"), .modal-footer button:has-text("创建"), .modal-footer .btn-primary').first();
      if (await confirmBtn.count() > 0) {
        await confirmBtn.click();
        console.log('Clicked confirm');
      } else {
        console.log('No confirm button, pressing Enter');
        await page.keyboard.press('Enter');
      }
      await sleep(5000);
    } else {
      console.log('No modal input found, checking if redirected...');
    }
    
    // 5. 获取algoId
    let algoId = null;
    for (let i = 0; i < 15; i++) {
      const url = page.url();
      algoId = url.match(/algorithmId=([a-f0-9]+)/)?.[1];
      if (algoId) {
        console.log('Found algoId:', algoId);
        break;
      }
      await sleep(2000);
    }
    
    if (!algoId) {
      console.log('❌ No algoId. URL:', page.url());
      // Try creating via direct URL
      console.log('Trying direct create URL...');
      await page.goto('https://www.joinquant.com/algorithm/index/edit?algorithmId=0', {
        waitUntil: 'domcontentloaded', timeout: 60000
      });
      await sleep(5000);
      algoId = page.url().match(/algorithmId=([a-f0-9]+)/)?.[1];
      if (algoId) console.log('algoId from direct:', algoId);
    }
    
    if (!algoId) {
      console.log('❌ Failed. Body:', (await page.textContent('body')).slice(0, 800));
      await browser.close();
      return null;
    }
    
    console.log('\n✅ ALGOID:', algoId);
    
    // 6. 设置代码
    console.log('Setting code...');
    await page.evaluate((code) => {
      const cm = document.querySelector('.CodeMirror');
      if (cm && cm.CodeMirror) { cm.CodeMirror.setValue(code); }
    }, codeContent);
    await sleep(2000);
    
    // 7. 保存
    console.log('Saving...');
    const saveSelectors = [
      'button:has-text("保存")',
      'a:has-text("保存")',
      '#save_strategy_btn',
      'input[value="保存"]'
    ];
    let saved = false;
    for (const sel of saveSelectors) {
      if (await page.locator(sel).first().count() > 0) {
        await page.locator(sel).first().click();
        await sleep(3000);
        saved = true;
        console.log('Saved via:', sel);
        break;
      }
    }
    if (!saved) {
      console.log('Ctrl+S fallback');
      await page.keyboard.press('Control+s');
      await sleep(3000);
    }
    
    // 8. 更新config
    let config = JSON.parse(fs.readFileSync(CONFIG_FILE, 'utf8'));
    for (const s of config.strategies) {
      if (s.name === STRATEGY_NAME) {
        s.algorithmId = algoId;
        break;
      }
    }
    fs.writeFileSync(CONFIG_FILE, JSON.stringify(config, null, 2));
    console.log('Config updated');
    
    // 9. 运行回测
    console.log('Running backtest...');
    await page.evaluate(() => {
      document.querySelectorAll('.modal-backdrop,.modal').forEach(el => el.remove());
    });
    await sleep(500);
    
    const runBtn = page.locator('#daily-new-backtest-button, a[id="daily-new-backtest-button"]').first();
    if (await runBtn.count() > 0) {
      await runBtn.click();
      await sleep(3000);
      const startBtn = page.locator('button:has-text("开始回测")').last();
      if (await startBtn.count() > 0) {
        await startBtn.click();
        console.log('✅ Backtest submitted');
      }
    } else {
      // Use API client as fallback
      console.log('Using API client for backtest...');
      const { JoinQuantStrategyClient } = await import('./joinquant_strategy/request/joinquant-strategy-client.js');
      const client = new JoinQuantStrategyClient();
      const context = await client.getStrategyContext(algoId);
      await client.saveStrategy(algoId, STRATEGY_NAME, codeContent, context);
      const result = await client.runBacktest(algoId, codeContent, {
        startTime: '2023-01-01', endTime: '2025-12-31',
        baseCapital: '1000000', frequency: 'day'
      }, context);
      console.log('Backtest result:', result.backtestId);
    }
    
    console.log('\n=== DONE ===');
    console.log('algoId:', algoId);
    console.log('策略路径: jqtest/strategies/' + STRATEGY_NAME + '/strategy.py');
    
    await browser.close();
    return algoId;
  } catch(e) {
    console.log('❌ Error:', e.message);
    await browser.close();
    return null;
  }
}

run().then(id => process.exit(id ? 0 : 1)).catch(e => { console.log('Fatal:', e); process.exit(1); });
