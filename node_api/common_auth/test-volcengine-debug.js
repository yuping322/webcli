import volcengine from './sites/volcengine.js';
import fs from 'node:fs';
import path from 'node:path';

const SESSION_ROOT = path.resolve(import.meta.dirname, '../.sessions');
const sessionPath = path.join(SESSION_ROOT, 'volcengine.json');

async function test1_loadSession() {
  console.log('\n=== 步骤 1: 加载缓存的 Session ===');
  try {
    const session = JSON.parse(fs.readFileSync(sessionPath, 'utf8'));
    console.log('✅ Session 文件加载成功');
    console.log(`   Cookie 数量: ${session.cookies.length}`);
    console.log(`   最后更新: ${session.capturedAt}`);
    console.log(`   验证状态: ${session.login.verified ? '已验证' : '未验证'}`);
    
    // 检查关键 cookies
    const essential = ['vcloudWebId', 's_v_web_id'];
    const hasEssential = essential.map(n => {
      const found = session.cookies.find(c => c.name === n);
      return { name: n, found: !!found, value: found ? found.value.substring(0, 20) + '...' : 'N/A' };
    });
    
    console.log('\n   关键 Cookies:');
    hasEssential.forEach(({ name, found, value }) => {
      console.log(`     ${name}: ${found ? '✅' : '❌'} ${value}`);
    });
    
    return session;
  } catch (e) {
    console.error('❌ 加载 Session 失败:', e.message);
    return null;
  }
}

async function test2_verifyCachedSession(session) {
  console.log('\n=== 步骤 2: 验证缓存的 Session ===');
  if (!session || !session.cookies) {
    console.log('❌ 没有 cookies 可验证');
    return null;
  }
  
  try {
    const result = await volcengine.verifySession(session.cookies);
    console.log(`验证结果: ${result.success ? '✅ 成功' : '❌ 失败'}`);
    console.log(`消息: ${result.message}`);
    console.log(`用户: ${result.user || 'N/A'}`);
    return result;
  } catch (e) {
    console.error('❌ 验证过程出错:', e.message);
    return null;
  }
}

async function test3_extractFromChrome() {
  console.log('\n=== 步骤 3: 从 Chrome 浏览器提取 Cookies ===');
  const { execSync } = await import('node:child_process');
  
  try {
    const extractorPath = path.join(import.meta.dirname, 'core/extractor.py');
    console.log(`运行: python3 "${extractorPath}" "console.volcengine.com"`);
    const output = execSync(`python3 "${extractorPath}" "console.volcengine.com"`, { 
      encoding: 'utf8',
      stdio: ['ignore', 'pipe', 'pipe']
    });
    
    const cookies = JSON.parse(output);
    console.log(`✅ 提取成功，获得 ${cookies.length} 个 cookies`);
    
    // 显示关键 cookies
    const essential = ['vcloudWebId', 's_v_web_id'];
    console.log('\n   关键 Cookies:');
    essential.forEach(name => {
      const found = cookies.find(c => c.name === name);
      console.log(`     ${name}: ${found ? '✅' : '❌'} ${found ? found.value.substring(0, 20) + '...' : 'N/A'}`);
    });
    
    return cookies;
  } catch (e) {
    console.error('❌ 提取失败:', e.message);
    if (e.stderr) console.error('错误输出:', e.stderr);
    return null;
  }
}

async function test4_verifyExtractedCookies(cookies) {
  console.log('\n=== 步骤 4: 验证从浏览器提取的 Cookies ===');
  if (!cookies || cookies.length === 0) {
    console.log('❌ 没有 cookies 可验证');
    return null;
  }
  
  try {
    const result = await volcengine.verifySession(cookies);
    console.log(`验证结果: ${result.success ? '✅ 成功' : '❌ 失败'}`);
    console.log(`消息: ${result.message}`);
    console.log(`用户: ${result.user || 'N/A'}`);
    return result;
  } catch (e) {
    console.error('❌ 验证过程出错:', e.message);
    return null;
  }
}

async function main() {
  console.log('🔍 Volcengine 登录调试 - 分步测试\n');
  
  // 步骤 1: 加载缓存
  const session = await test1_loadSession();
  
  // 步骤 2: 验证缓存
  if (session) {
    await test2_verifyCachedSession(session);
  }
  
  // 步骤 3: 从 Chrome 提取
  const chromeCookies = await test3_extractFromChrome();
  
  // 步骤 4: 验证提取的 cookies
  if (chromeCookies) {
    await test4_verifyExtractedCookies(chromeCookies);
  }
  
  console.log('\n=== 调试完成 ===');
}

main();
