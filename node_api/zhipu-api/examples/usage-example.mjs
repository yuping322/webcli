// ZhipuAI API 编程使用示例

import { ZhipuClient } from '../src/zhipu-client.js';
import { sendMessage, sendBatchMessages } from '../request/message-sender.js';
import { MultiAccountManager } from '../browser/multi-account-manager.js';

async function basicExample() {
  console.log('=== 基本消息发送示例 ===');

  const response = await sendMessage('你好，请介绍一下你自己', {
    model: 'glm-5.1',
  });

  console.log('响应:', response.content);
}

async function modelExample() {
  console.log('=== 不同模型示例 ===');

  const models = ['glm-5.1', 'glm-4.5-air', 'glm-4.7-flash'];

  for (const model of models) {
    console.log(`\n使用模型: ${model}`);
    const response = await sendMessage(`你好，我正在使用 ${model} 模型`, { model });
    console.log(`${model} 响应:`, response.content.substring(0, 100));
  }
}

async function batchExample() {
  console.log('=== 批量消息示例 ===');

  const messages = [
    '什么是量子计算？',
    '什么是机器学习？',
    '什么是区块链？',
  ];

  const results = await sendBatchMessages(messages, {
    model: 'glm-5.1',
    delay: 2000,
  });

  results.forEach((result, i) => {
    if (result.success) {
      console.log(`✅ 问题 ${i + 1}: ${result.response.content.substring(0, 50)}...`);
    } else {
      console.log(`❌ 问题 ${i + 1}: ${result.error}`);
    }
  });
}

async function multiAccountExample() {
  console.log('=== 多账号管理示例 ===');

  const manager = new MultiAccountManager();

  console.log('当前账号数:', manager.accounts.length);

  const stats = manager.getStats();
  console.log('账号统计:', stats.total, '个账号');
  console.log('负载均衡策略:', stats.strategy);
}

async function clientExample() {
  console.log('=== ZhipuClient 直接使用示例 ===');

  const client = new ZhipuClient();

  await client.ensureAuthenticated();

  const models = await client.getModels();
  console.log('可用模型:', models.map(m => m.slug).join(', '));

  const info = await client.getAccountInfo();
  console.log('账户信息:', info);

  await client.close();
}

console.log('ZhipuAI API 示例');
console.log('请取消注释要运行的示例函数');
console.log('');

// basicExample();
// modelExample();
// batchExample();
// multiAccountExample();
// clientExample();