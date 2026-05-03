import fs from 'node:fs';
import path from 'node:path';
import { execSync } from 'node:child_process';

const SESSION_ROOT = path.resolve(import.meta.dirname, '../.sessions');
const sessionPath = path.join(SESSION_ROOT, 'volcengine.json');

async function main() {
  console.log('🔍 对比缓存 vs Chrome 提取的 Cookies\n');
  
  // 读取缓存
  const cached = JSON.parse(fs.readFileSync(sessionPath, 'utf8'));
  const cachedCookies = cached.cookies;
  
  // 从 Chrome 提取
  const extractorPath = path.join(import.meta.dirname, 'core/extractor.py');
  const output = execSync(`python3 "${extractorPath}" "console.volcengine.com"`, { 
    encoding: 'utf8',
    stdio: ['ignore', 'pipe', 'pipe']
  });
  const chromeCookies = JSON.parse(output);
  
  console.log(`缓存 Cookies: ${cachedCookies.length} 个`);
  console.log(`Chrome Cookies: ${chromeCookies.length} 个\n`);
  
  // 按名称分组
  const cachedMap = new Map(cachedCookies.map(c => [c.name, c]));
  const chromeMap = new Map(chromeCookies.map(c => [c.name, c]));
  
  const allNames = new Set([...cachedMap.keys(), ...chromeMap.keys()]);
  
  console.log('=== Cookie 对比 ===');
  console.log('名称                    | 缓存 | Chrome | 值预览');
  console.log('-'.repeat(80));
  
  allNames.forEach(name => {
    const cached = cachedMap.get(name);
    const chrome = chromeMap.get(name);
    const cachedVal = cached ? cached.value.substring(0, 30) : '缺失';
    const chromeVal = chrome ? chrome.value.substring(0, 30) : '缺失';
    const cachedMark = cached ? '✅' : '❌';
    const chromeMark = chrome ? '✅' : '❌';
    
    console.log(`${name.padEnd(24)}| ${cachedMark}   | ${chromeMark}     | 缓存:${cachedVal} Chrome:${chromeVal}`);
  });
  
  console.log('\n=== Chrome 中有但缓存中没有的 Cookies ===');
  chromeCookies.filter(c => !cachedMap.has(c.name)).forEach(c => {
    console.log(`  ${c.name}: ${c.value.substring(0, 50)}...`);
  });
  
  console.log('\n=== 缓存中有但 Chrome 中没有的 Cookies ===');
  cachedCookies.filter(c => !chromeMap.has(c.name)).forEach(c => {
    console.log(`  ${c.name}: ${c.value.substring(0, 50)}...`);
  });
}

main();
