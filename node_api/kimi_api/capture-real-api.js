#!/usr/bin/env node

import { chromium } from 'playwright';
import fs from 'fs';
import path from 'path';

const SESSION_FILE = path.join(__dirname, '../.sessions', 'kimi.json');

(async () => {
  const sessionData = JSON.parse(fs.readFileSync(SESSION_FILE, 'utf8'));
  const browser = await chromium.launch({ headless: true });
  const context = await browser.newContext();
  const page = await context.newPage();
  
  // Add the cookies
  await context.addCookies(sessionData.cookies);
  
  // Track network requests
  const requests = [];
  
  page.on('request', req => {
    if (req.url().includes('api') || req.url().includes('chat')) {
      console.log('📡 REQ:', req.method(), req.url());
      if (req.postData() && console.log('  POST:', req.postData()?.substring(0, 200)));
      requests.push({ url: req.url(), method: req.method(), data: req.postData() });
    }
  });
  
  page.on('response', async resp => {
    if (resp.url().includes('api') || resp.url().includes('chat')) {
      console.log('📥 RES:', resp.status(), resp.url());
    }
  });
  
  await page.goto('https://kimi.com/', { waitUntil: 'networkidle', timeout: 30000 });
  await page.waitForTimeout(3000);
  
  await browser.close();
  console.log('\n\n✅ Done!');
})();