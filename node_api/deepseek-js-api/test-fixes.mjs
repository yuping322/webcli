/**
 * Quick verification script for code fixes
 * Tests the fixes without running full vitest suite
 */

import fs from 'fs';

const results = [];

// Test 1: run-skill.js has login/account handlers
const runSkill = fs.readFileSync('./run-skill.js', 'utf8');
results.push({
  test: 'run-skill.js has login handler',
  pass: runSkill.includes("case 'login':") && runSkill.includes('async function handleLogin')
});
results.push({
  test: 'run-skill.js has account handler',
  pass: runSkill.includes("case 'account':") && runSkill.includes('async function handleAccount')
});
results.push({
  test: 'run-skill.js help includes login/account',
  pass: runSkill.includes('login                   登录 DeepSeek') && runSkill.includes('account                 显示当前账户信息')
});

// Test 2: conversation-manager.js has createConversation and addMessage
const convMgr = fs.readFileSync('./request/conversation-manager.js', 'utf8');
results.push({
  test: 'conversation-manager.js has createConversation',
  pass: convMgr.includes('createConversation(')
});
results.push({
  test: 'conversation-manager.js has addMessage',
  pass: convMgr.includes('addMessage(')
});
results.push({
  test: 'getConversationStats is synchronous',
  pass: !convMgr.includes('async getConversationStats')
});

// Test 3: deepseek-client.js constructor handles empty env vars
const client = fs.readFileSync('./src/deepseek-client.js', 'utf8');
results.push({
  test: 'deepseek-client.js constructor uses || undefined',
  pass: client.includes('this.token = options.token || process.env.DEEPSEEK_TOKEN || undefined;')
});

// Print results
console.log('\n=== Fix Verification Results ===\n');
let passed = 0;
for (const r of results) {
  const status = r.pass ? 'PASS' : 'FAIL';
  console.log(`[${status}] ${r.test}`);
  if (r.pass) passed++;
}
console.log(`\nTotal: ${passed}/${results.length} passed`);
process.exit(passed === results.length ? 0 : 1);
