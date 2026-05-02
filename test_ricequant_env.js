#!/usr/bin/env node
/**
 * RiceQuant 环境验证脚本
 * 检查 session 登录状态和 API 连通性
 */

import fs from 'fs';
import { RiceQuantClient } from './node_api/ricequant_strategy/request/ricequant-client.js';

const SESSION_FILE = '/Users/yuping/Downloads/git/newwebcli/webcli-final/node_api/.sessions/ricequant.json';

async function main() {
  console.log('========================================');
  console.log('RiceQuant 环境验证');
  console.log('========================================');
  console.log('');

  // 1. 检查 session 文件
  console.log('【1/3】检查 session 文件...');
  if (!fs.existsSync(SESSION_FILE)) {
    console.log('  ❌ Session 文件不存在:', SESSION_FILE);
    process.exit(1);
  }

  const sessionData = JSON.parse(fs.readFileSync(SESSION_FILE, 'utf8'));
  console.log('  ✓ Session 文件存在');
  console.log('  - 捕获时间:', sessionData.capturedAt || 'N/A');
  console.log('  - 登录状态:', sessionData.login?.loggedIn ? '已登录' : '未登录');
  console.log('  - Cookies 数量:', sessionData.cookies?.length || 0);

  // 2. 检查 cookies 有效性
  console.log('');
  console.log('【2/3】检查 cookies...');
  const now = Date.now() / 1000;
  const validCookies = (sessionData.cookies || []).filter(c => {
    if (!c.expires || c.expires < 0) return true;
    return c.expires > now;
  });
  console.log('  - 总 cookies:', sessionData.cookies?.length || 0);
  console.log('  - 未过期 cookies:', validCookies.length);

  const hasSid = sessionData.cookies?.some(c => c.name === 'sid');
  const hasSession = sessionData.cookies?.some(c =>
    c.name.includes('session') || c.name.includes('jupyter')
  );
  console.log('  - 有 sid cookie:', hasSid ? '✓' : '❌');
  console.log('  - 有 session cookie:', hasSession ? '✓' : '❌');

  // 3. API 连通性测试
  console.log('');
  console.log('【3/3】测试 API 连通性...');
  try {
    const client = new RiceQuantClient({ sessionFile: SESSION_FILE });
    const loginResult = await client.checkLogin();
    console.log('  - 登录检查 API 结果:', JSON.stringify(loginResult));

    if (loginResult.data === true || loginResult.data?.isLogin === true) {
      console.log('  ✓ API 登录状态: 已登录');
    } else {
      console.log('  ⚠ API 登录状态: 未登录或响应异常');
    }
  } catch (error) {
    console.log('  ❌ API 连通性测试失败:', error.message);
  }

  console.log('');
  console.log('========================================');
  console.log('环境验证完成');
  console.log('========================================');
}

main().catch(e => {
  console.error('验证脚本错误:', e.message);
  process.exit(1);
});
