/**
 * Quick verification script for conversation-manager fixes
 * Tests the in-memory mode without running full vitest suite
 */

import { ConversationManager } from './request/conversation-manager.js';

const results = [];

// Test 1: In-memory mode detection
console.log('Testing ConversationManager in-memory mode...');
const manager = new ConversationManager();

// Test 2: conversations property exists
results.push({
  test: 'conversations property exists',
  pass: Array.isArray(manager.conversations)
});

// Test 3: _defaultConversations property exists
results.push({
  test: '_defaultConversations property exists',
  pass: Array.isArray(manager._defaultConversations)
});

// Test 4: Setting conversations triggers in-memory mode
manager.conversations = [];
results.push({
  test: 'Setting conversations triggers in-memory mode',
  pass: manager.conversations !== manager._defaultConversations
});

// Test 5: createConversation works
const conv1 = manager.createConversation('Test 1', 'deepseek-default');
results.push({
  test: 'createConversation returns conversation',
  pass: conv1 && conv1.id && conv1.title === 'Test 1'
});

// Test 6: addMessage works
const msg = manager.addMessage(conv1.id, 'user', 'Hello');
results.push({
  test: 'addMessage returns message',
  pass: msg && msg.role === 'user' && msg.content === 'Hello'
});

// Test 7: getConversation works synchronously
const found = manager.getConversation(conv1.id);
results.push({
  test: 'getConversation works synchronously',
  pass: found && found.id === conv1.id
});

// Test 8: deleteConversation works synchronously
const deleted = manager.deleteConversation(conv1.id);
results.push({
  test: 'deleteConversation works synchronously',
  pass: deleted === true
});

// Test 9: listConversations works synchronously
manager.conversations = [];
const conv2 = manager.createConversation('Test 2', 'deepseek-default');
const conv3 = manager.createConversation('Test 3', 'deepseek-reasoner');
const list = manager.listConversations();
results.push({
  test: 'listConversations works synchronously',
  pass: Array.isArray(list) && list.length === 2
});

// Test 10: Sorting works
manager.conversations = [];
const first = manager.createConversation('First', 'deepseek-default');
await new Promise(r => setTimeout(r, 2)); // Small delay
const second = manager.createConversation('Second', 'deepseek-reasoner');
const sorted = manager.listConversations();
results.push({
  test: 'Sorting by updatedAt works',
  pass: sorted[0].id === second.id && sorted[1].id === first.id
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

if (passed === results.length) {
  console.log('\n✅ All fixes verified successfully!');
} else {
  console.log('\n❌ Some fixes failed verification.');
  process.exit(1);
}
