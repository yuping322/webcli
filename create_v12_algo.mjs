/**
 * Playwright 脚本：在聚宽创建新算法并获取 algoId
 * 1. 创建新算法（quantgpt_v12_ultimate_csi1000）
 * 2. 获取 algoId
 * 3. 保存 v12 策略代码
 * 4. 提交回测
 * 5. 更新 batch-config.json
 */
import fs from 'node:fs';
import { chromium } from 'playwright';

const SESSION_FILE = '/Users/fengzhi/Downloads/git/webcli/node_api/.sessions/joinquant.json';
const STRATEGY_FILE = '/Users/fengzhi/Downloads/git/webcli/jqtest/strategies/quantgpt_v12_ultimate_csi1000/strategy.py';
const CONFIG_FILE = '/Users/fengzhi/Downloads/git/webcli/jqtest/batch-config.json';
const STRATEGY_NAME = 'quantgpt_v12_ultimate_csi1000';

async function run() {
  console.log('=== v12 策略创建 + 提交 ===\n');
  
  // 1. 加载 session
  const session = JSON.parse(fs.readFileSync(SESSION_FILE, 'utf8'));
  console.log('Session loaded:', session.cookies?.length, 'cookies');
  
  // 2. 读策略代码
  const codeContent = fs.readFileSync(STRATEGY_FILE, 'utf8');
  console.log('Strategy code:', codeContent.length, 'bytes');
  
  // 3. 启动浏览器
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
    // 4. 导航到策略列表页
    await page.goto('https://www.joinquant.com/algorithm/index/list', {
      waitUntil: 'networkidle', timeout: 30000
    });
    console.log('Page loaded: algorithm list');
    
    // 5. 点击"新建策略"按钮
    const createBtn = page.locator('a:has-text("新建策略"), button:has-text("新建策略"), a[href*="/algorithm/index/create"]');
    const createCount = await createBtn.count();
    console.log('Create button found:', createCount);
    
    if (createCount > 0) {
      await createBtn.first().click();
      await page.waitForTimeout(5000);
      
      // 获取当前URL来提取algoId
      const currentUrl = page.url();
      console.log('URL after create:', currentUrl);
      
      // 从URL提取algoId: /algorithm/index/edit?algorithmId=XXXXX
      const algoMatch = currentUrl.match(/algorithmId=([a-f0-9]+)/);
      if (algoMatch) {
        const algoId = algoMatch[1];
        console.log('\n✅ ALGOID FOUND:', algoId);
        
        // 6. 用代码编辑器粘贴策略代码 (通过 CodeMirror)
        // 先清空编辑器（全选+删除）
        await page.evaluate(() => {
          const cm = document.querySelector('.CodeMirror');
          if (cm && cm.CodeMirror) {
            cm.CodeMirror.setValue('');
          }
        });
        await page.waitForTimeout(1000);
        
        // 粘贴代码
        await page.evaluate((code) => {
          const cm = document.querySelector('.CodeMirror');
          if (cm && cm.CodeMirror) {
            cm.CodeMirror.setValue(code);
          }
        }, codeContent);
        await page.waitForTimeout(2000);
        
        // 7. 点击保存按钮
        const saveBtn = page.locator('button:has-text("保存"), a:has-text("保存"), input[value="保存"]');
        const saveCount = await saveBtn.count();
        console.log('Save button found:', saveCount);
        if (saveCount > 0) {
          await saveBtn.first().click();
          await page.waitForTimeout(3000);
          console.log('Strategy saved');
        } else {
          console.log('No save button found, trying CTRL+S');
          await page.keyboard.press('Control+s');
          await page.waitForTimeout(2000);
        }
        
        // 8. 更新 batch-config.json
        let config = JSON.parse(fs.readFileSync(CONFIG_FILE, 'utf8'));
        for (const s of config.strategies) {
          if (s.name === STRATEGY_NAME) {
            s.algorithmId = algoId;
            console.log('Config updated:', s.name, '->', algoId);
            break;
          }
        }
        fs.writeFileSync(CONFIG_FILE, JSON.stringify(config, null, 2));
        console.log('batch-config.json saved');
        
        // 9. 尝试运行回测
        // 先关闭可能出现的modal
        await page.evaluate(() => {
          document.querySelectorAll('.modal-backdrop').forEach(el => el.remove());
          document.querySelectorAll('.modal.in, .modal.show, div.modal').forEach(el => {
            el.style.display = 'none';
            el.classList.remove('in', 'show');
          });
          document.body.style.overflow = '';
        });
        await page.waitForTimeout(500);
        
        // 点击"运行回测"
        const btns = [
          '#daily-new-backtest-button',
          'a[id="daily-new-backtest-button"]',
          'button:has-text("运行回测")',
          'a:has-text("运行回测")'
        ];
        let btClicked = false;
        for (const sel of btns) {
          const el = page.locator(sel);
          if (await el.count() > 0) {
            await el.first().click();
            btClicked = true;
            console.log('Clicked:', sel);
            break;
          }
        }
        if (!btClicked) {
          console.log('No backtest button found, trying evaluate click');
          const clicked = await page.evaluate(() => {
            const btn = document.querySelector('#daily-new-backtest-button');
            if (btn) { btn.click(); return true; }
            return false;
          });
          console.log('Evaluate click:', clicked);
        }
        
        await page.waitForTimeout(3000);
        
        // 点击"开始回测"
        let startClicked = false;
        const startBtn = page.locator('button:has-text("开始回测")');
        if (await startBtn.count() > 0) {
          if (await startBtn.count() > 1) {
            await startBtn.last().click();
          } else {
            await startBtn.first().click();
          }
          startClicked = true;
          console.log('Clicked: 开始回测');
        }
        
        await page.waitForTimeout(3000);
        
        console.log('\n=== 全部完成 ===');
        console.log('algoId:', algoId);
        
        // 获取回测ID如果需要
        const bodyText = await page.textContent('body');
        if (bodyText.includes('并行')) {
          console.log('⚠️ 并行编译限制，回测正在排队...');
        } else if (startClicked) {
          console.log('✅ 回测已提交！');
        }
        
        await browser.close();
        return algoId;
      } else {
        console.log('❌ Could not extract algoId from URL:', currentUrl);
        // Try to see if we need to fill in name first
        const bodyText = await page.textContent('body');
        console.log('Body sample:', bodyText.slice(0, 500));
        await browser.close();
        return null;
      }
    } else {
      console.log('❌ No create button found');
      const bodyText = await page.textContent('body');
      console.log('Body sample:', bodyText.slice(0, 500));
      await browser.close();
      return null;
    }
  } catch (e) {
    console.log('❌ Error:', e.message);
    await browser.close();
    return null;
  }
}

run().then(id => {
  if (id) {
    console.log('\nDONE: algoId =', id);
    process.exit(0);
  } else {
    console.log('\nFAILED: could not create algoId');
    process.exit(1);
  }
}).catch(e => {
  console.log('Fatal:', e);
  process.exit(1);
});
