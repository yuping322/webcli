#!/usr/bin/env node

/**
 * Kimi API CLI Tool v2.0
 * 自动登录模式，支持重试和速度控制
 */

import { readFileSync, writeFileSync, existsSync, mkdirSync } from 'fs';
import { join } from 'path';
import { ensureKimiSession, loadKimiSession } from './request/ensure-session.js';
import { sendMessage, sendBatchMessages } from './request/message-sender.js';
import { KimiClient } from './request/kimi-client.js';

// ==================== 配置 ====================
const CONFIG = {
  // 速度控制
  requestDelay: parseInt(process.env.REQUEST_DELAY) || 2000,
  batchDelay: parseInt(process.env.BATCH_DELAY) || 3000,
  minDelay: 1000,
  
  // 重试配置
  maxRetries: parseInt(process.env.MAX_RETRIES) || 3,
  retryDelay: parseInt(process.env.RETRY_DELAY) || 2000,
  
  // 模型默认配置
  defaultModel: process.env.DEFAULT_MODEL || 'moonshot-v1-8k',
  
  // 测试记录文件
  testRecordFile: join(process.cwd(), 'TEST_EXECUTION_RECORD.md')
};

function parseArgs(argv) {
  const args = {};
  for (let i = 0; i < argv.length; i++) {
    const arg = argv[i];
    if (arg.startsWith('--')) {
      const key = arg.slice(2);
      const value = argv[i + 1];
      if (value && !value.startsWith('--')) {
        args[key] = value;
        i++;
      } else {
        args[key] = true;
      }
    }
  }
  return args;
}

function showHelp() {
  console.log(`
Kimi API CLI Tool v2.0 - 自动登录模式

用法:
  node run-skill.js [选项]

消息:
  --message <text>     发送单条消息
  --file <path>        从文件读取消息内容
  --batch <path>       批量发送消息（每行一条）
  --model <name>       指定模型 (moonshot-v1-8k, moonshot-v1-32k, moonshot-v1-128k)
  --conversation <id>  继续已有对话

对话管理:
  --list               列出最近的对话（最多 10 个）
  --list-all           列出所有对话（分页，最多 100 个）
  --search <query>     搜索对话
  --show <id>          显示特定对话的详细内容
  --delete <id>        删除特定对话

模型和账户:
  --models             列出可用模型
  --account            显示账户信息

高级选项:
  --delay <ms>         请求间隔（默认 ${CONFIG.requestDelay}ms）
  --retries <n>        重试次数（默认 ${CONFIG.maxRetries}）
  --test-flow          执行对话+查历史测试流程
  --help               显示此帮助信息

环境变量:
  REQUEST_DELAY        请求间隔（ms）
  BATCH_DELAY          批量请求间隔（ms）
  MAX_RETRIES          最大重试次数
  DEFAULT_MODEL        默认模型

示例:
  # 发送单条消息（自动登录）
  node run-skill.js --message "解释一下量子计算"

  # 指定模型发送
  node run-skill.js --message "写一个快速排序算法" --model moonshot-v1-32k

  # 批量发送
  node run-skill.js --batch questions.txt --delay 2000

  # 列出对话（自动登录）
  node run-skill.js --list

  # 执行完整测试流程
  node run-skill.js --test-flow
`);
}

// ==================== 重试工具函数 ====================

async function withRetry(operation, operationName, maxRetries = CONFIG.maxRetries) {
  let lastError;
  
  for (let attempt = 1; attempt <= maxRetries; attempt++) {
    try {
      console.log(`🔄 ${operationName} (尝试 ${attempt}/${maxRetries})...`);
      const result = await operation();
      console.log(`✅ ${operationName} 成功`);
      return result;
    } catch (error) {
      lastError = error;
      console.log(`⚠️ ${operationName} 失败: ${error.message}`);
      
      if (attempt < maxRetries) {
        const delay = CONFIG.retryDelay * attempt;
        console.log(`⏳ ${delay}ms 后重试...`);
        await new Promise(resolve => setTimeout(resolve, delay));
      }
    }
  }
  
  throw new Error(`${operationName} 在 ${maxRetries} 次尝试后仍失败: ${lastError.message}`);
}

async function delay(ms) {
  const actualDelay = Math.max(ms, CONFIG.minDelay);
  if (actualDelay > 0) {
    console.log(`⏳ 等待 ${actualDelay}ms...`);
    await new Promise(resolve => setTimeout(resolve, actualDelay));
  }
}

// ==================== 带自动登录的客户端 ====================

async function createClientWithAutoLogin() {
  const client = new KimiClient({
    model: CONFIG.defaultModel
  });
  
  // 自动确保认证
  await withRetry(
    () => client._ensureAuth(),
    '自动登录',
    CONFIG.maxRetries
  );
  
  return client;
}

// ==================== 主函数 ====================

async function main() {
  const args = parseArgs(process.argv.slice(2));

  if (args.help || Object.keys(args).length === 0) {
    showHelp();
    return;
  }

  // 更新配置
  if (args.delay) CONFIG.requestDelay = parseInt(args.delay);
  if (args.retries) CONFIG.maxRetries = parseInt(args.retries);

  try {
    // 测试流程：对话 + 查历史
    if (args['test-flow']) {
      await executeTestFlow();
      return;
    }

    if (args.list || args['list-all']) {
      const client = await createClientWithAutoLogin();
      await delay(CONFIG.requestDelay);

      const limit = args['list-all'] ? 100 : 10;
      const result = await withRetry(
        () => client.getConversations({ limit }),
        '获取对话列表'
      );

      console.log('');
      console.log(`找到 ${result.items.length} 个对话 (总共 ${result.total} 个):`);
      console.log('');

      result.items.forEach((conv, i) => {
        const createTime = conv.create_time ? new Date(conv.create_time * 1000).toLocaleString('zh-CN') : 'unknown';
        const updateTime = conv.update_time ? new Date(conv.update_time * 1000).toLocaleString('zh-CN') : 'unknown';
        console.log(`${i + 1}. ${conv.title || conv.name || 'Untitled'}`);
        console.log(`   ID: ${conv.id || conv.chat_id}`);
        console.log(`   创建: ${createTime}`);
        console.log(`   更新: ${updateTime}`);
        console.log('');
      });

      if (result.hasMore) {
        console.log('💡 还有更多对话，使用 --list-all 查看更多');
      }

      return;
    }

    if (args.search) {
      const client = await createClientWithAutoLogin();
      await delay(CONFIG.requestDelay);

      const results = await withRetry(
        () => client.searchConversations(args.search),
        '搜索对话'
      );

      console.log('');
      console.log(`找到 ${results.length} 个匹配的对话:`);
      console.log('');

      results.forEach((conv, i) => {
        const date = conv.create_time ? new Date(conv.create_time * 1000).toLocaleString('zh-CN') : '';
        console.log(`${i + 1}. ${conv.title || conv.name || 'Untitled'}`);
        console.log(`   ID: ${conv.id || conv.chat_id}`);
        console.log(`   创建: ${date}`);
        console.log('');
      });

      return;
    }

    if (args.show) {
      const client = await createClientWithAutoLogin();
      await delay(CONFIG.requestDelay);

      const conv = await withRetry(
        () => client.getConversation(args.show),
        '获取对话详情'
      );

      console.log('');
      console.log('━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━');
      console.log(`标题: ${conv.title || conv.name || 'Untitled'}`);
      console.log(`ID: ${conv.id || conv.chat_id}`);
      console.log('━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━');
      console.log('');
      console.log(JSON.stringify(conv, null, 2));

      return;
    }

    if (args.delete) {
      const client = await createClientWithAutoLogin();
      await delay(CONFIG.requestDelay);

      await withRetry(
        () => client.deleteConversation(args.delete),
        '删除对话'
      );

      console.log('✅ 对话已删除');
      return;
    }

    if (args.models) {
      const client = await createClientWithAutoLogin();
      await delay(CONFIG.requestDelay);

      const models = await withRetry(
        () => client.getModels(),
        '获取模型列表'
      );

      console.log('');
      console.log(`可用模型 (${models.length} 个):`);
      console.log('');

      models.forEach((model, i) => {
        console.log(`${i + 1}. ${model.slug}`);
        if (model.title) console.log(`   名称: ${model.title}`);
        if (model.description) console.log(`   描述: ${model.description}`);
        if (model.max_tokens) console.log(`   最大 tokens: ${model.max_tokens}`);
        console.log('');
      });

      return;
    }

    if (args.account) {
      const client = await createClientWithAutoLogin();
      await delay(CONFIG.requestDelay);

      const account = await withRetry(
        () => client.getAccountInfo(),
        '获取账户信息'
      );

      console.log('');
      console.log('━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━');
      console.log('账户信息');
      console.log('━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━');
      if (account.data?.user_name) console.log(`用户名: ${account.data.user_name}`);
      if (account.data?.phone_number) console.log(`手机: ${account.data.phone_number}`);
      if (account.data?.email) console.log(`邮箱: ${account.data.email}`);
      console.log('');

      return;
    }

    const options = {
      model: args.model || CONFIG.defaultModel,
      conversationId: args.conversation || null,
      delay: CONFIG.requestDelay,
      retries: CONFIG.maxRetries
    };

    if (args.message) {
      await sendMessageWithRetry(args.message, options);

    } else if (args.file) {
      const content = readFileSync(args.file, 'utf-8').trim();
      await sendMessageWithRetry(content, options);

    } else if (args.batch) {
      const content = readFileSync(args.batch, 'utf-8');
      const messages = content.split('\n')
        .map(line => line.trim())
        .filter(line => line && !line.startsWith('#'));

      await sendBatchMessagesWithRetry(messages, options);

    } else {
      console.error('❌ 请指定 --message, --file 或 --batch');
      console.log('💡 运行 --help 查看使用说明');
      process.exit(1);
    }

  } catch (error) {
    console.error('');
    console.error('❌ 执行失败:', error.message);
    console.error('');
    process.exit(1);
  }
}

// ==================== 带重试的消息发送 ====================

async function sendMessageWithRetry(message, options) {
  await withRetry(
    async () => {
      await ensureKimiSession();
      await sendMessage(message, options);
    },
    '发送消息',
    options.retries || CONFIG.maxRetries
  );
}

async function sendBatchMessagesWithRetry(messages, options) {
  console.log(`📦 批量发送 ${messages.length} 条消息...`);
  console.log('');

  for (let i = 0; i < messages.length; i++) {
    const message = messages[i];
    console.log(`[${i + 1}/${messages.length}] 发送消息...`);

    try {
      await sendMessageWithRetry(message, options);
      
      if (i < messages.length - 1) {
        const delay = options.delay || CONFIG.batchDelay;
        console.log(`⏳ 等待 ${delay}ms...`);
        await new Promise(resolve => setTimeout(resolve, delay));
      }
    } catch (error) {
      console.error(`❌ 第 ${i + 1} 条消息发送失败:`, error.message);
    }
  }

  console.log('');
  console.log('━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━');
  console.log('📊 批量发送完成');
  console.log('━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━');
  console.log('');
}

// ==================== 测试流程 ====================

async function executeTestFlow() {
  const testResults = [];
  const startTime = Date.now();

  console.log('');
  console.log('🧪 开始执行测试流程');
  console.log('━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━');
  console.log('');

  // 步骤 1: 自动登录
  try {
    console.log('步骤 1/5: 自动登录');
    const client = await createClientWithAutoLogin();
    testResults.push({ step: '自动登录', status: 'success', time: Date.now() - startTime });
    console.log('✅ 自动登录成功');
    console.log('');
  } catch (error) {
    testResults.push({ step: '自动登录', status: 'failed', error: error.message });
    console.error('❌ 自动登录失败:', error.message);
    throw error;
  }

  // 步骤 2: 获取模型列表
  await delay(CONFIG.requestDelay);
  try {
    console.log('步骤 2/5: 获取模型列表');
    const client = await createClientWithAutoLogin();
    const models = await withRetry(() => client.getModels(), '获取模型列表');
    testResults.push({ step: '获取模型列表', status: 'success', models: models.length });
    console.log(`✅ 找到 ${models.length} 个模型`);
    console.log('');
  } catch (error) {
    testResults.push({ step: '获取模型列表', status: 'failed', error: error.message });
    console.error('❌ 获取模型列表失败:', error.message);
  }

  // 步骤 3: 发送测试消息
  await delay(CONFIG.requestDelay);
  let conversationId = null;
  try {
    console.log('步骤 3/5: 发送测试消息');
    const testMessage = '你好，这是一个测试消息。请简单回复。';
    await sendMessageWithRetry(testMessage, { model: CONFIG.defaultModel });
    testResults.push({ step: '发送消息', status: 'success', message: testMessage });
    console.log('✅ 消息发送成功');
    console.log('');
  } catch (error) {
    testResults.push({ step: '发送消息', status: 'failed', error: error.message });
    console.error('❌ 发送消息失败:', error.message);
  }

  // 步骤 4: 查询对话历史
  await delay(CONFIG.requestDelay);
  try {
    console.log('步骤 4/5: 查询对话历史');
    const client = await createClientWithAutoLogin();
    const conversations = await withRetry(
      () => client.getConversations({ limit: 10 }),
      '获取对话列表'
    );
    testResults.push({ step: '查询历史', status: 'success', conversations: conversations.items.length });
    console.log(`✅ 找到 ${conversations.items.length} 个对话`);
    
    if (conversations.items.length > 0) {
      console.log('');
      console.log('最近对话:');
      conversations.items.slice(0, 3).forEach((conv, i) => {
        console.log(`  ${i + 1}. ${conv.title || 'Untitled'} (${conv.id})`);
      });
    }
    console.log('');
  } catch (error) {
    testResults.push({ step: '查询历史', status: 'failed', error: error.message });
    console.error('❌ 查询历史失败:', error.message);
  }

  // 步骤 5: 获取账户信息
  await delay(CONFIG.requestDelay);
  try {
    console.log('步骤 5/5: 获取账户信息');
    const client = await createClientWithAutoLogin();
    const account = await withRetry(() => client.getAccountInfo(), '获取账户信息');
    testResults.push({ step: '账户信息', status: 'success', user: account.data?.user_name });
    console.log(`✅ 用户信息: ${account.data?.user_name || 'unknown'}`);
    console.log('');
  } catch (error) {
    testResults.push({ step: '账户信息', status: 'failed', error: error.message });
    console.error('❌ 获取账户信息失败:', error.message);
  }

  // 生成测试报告
  const totalTime = Date.now() - startTime;
  const successCount = testResults.filter(r => r.status === 'success').length;
  const failedCount = testResults.filter(r => r.status === 'failed').length;

  console.log('━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━');
  console.log('📊 测试报告');
  console.log('━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━');
  console.log(`总耗时: ${(totalTime / 1000).toFixed(2)}s`);
  console.log(`成功: ${successCount}/${testResults.length}`);
  console.log(`失败: ${failedCount}/${testResults.length}`);
  console.log('');
  console.log('详细结果:');
  testResults.forEach((result, i) => {
    const icon = result.status === 'success' ? '✅' : '❌';
    console.log(`  ${i + 1}. ${icon} ${result.step}`);
    if (result.error) {
      console.log(`     错误: ${result.error}`);
    }
  });
  console.log('');
  console.log('✅ 测试流程完成');
  console.log('');

  // 写入测试记录文件
  writeTestRecord(testResults, totalTime);
}

// ==================== 写入测试记录 ====================

function writeTestRecord(results, totalTime) {
  try {
    const timestamp = new Date().toISOString();
    const successCount = results.filter(r => r.status === 'success').length;
    const failedCount = results.filter(r => r.status === 'failed').length;

    let record = `# Kimi API 测试执行记录\n\n`;
    record += `**执行时间**: ${timestamp}\n`;
    record += `**总耗时**: ${(totalTime / 1000).toFixed(2)}s\n`;
    record += `**成功率**: ${successCount}/${results.length} (${((successCount / results.length) * 100).toFixed(1)}%)\n\n`;
    record += `## 测试结果\n\n`;
    record += `| 步骤 | 状态 | 详情 |\n`;
    record += `|------|------|------|\n`;
    
    results.forEach(r => {
      const status = r.status === 'success' ? '✅ 成功' : '❌ 失败';
      let detail = '';
      if (r.models) detail = `${r.models} 个模型`;
      else if (r.conversations !== undefined) detail = `${r.conversations} 个对话`;
      else if (r.user) detail = `用户: ${r.user}`;
      else if (r.message) detail = `消息已发送`;
      else if (r.error) detail = `错误: ${r.error}`;
      record += `| ${r.step} | ${status} | ${detail} |\n`;
    });

    record += `\n## 配置信息\n\n`;
    record += `- 请求延迟: ${CONFIG.requestDelay}ms\n`;
    record += `- 批量延迟: ${CONFIG.batchDelay}ms\n`;
    record += `- 最大重试: ${CONFIG.maxRetries} 次\n`;
    record += `- 默认模型: ${CONFIG.defaultModel}\n`;

    writeFileSync(CONFIG.testRecordFile, record, 'utf-8');
    console.log(`📝 测试记录已写入: ${CONFIG.testRecordFile}`);
    console.log('');
  } catch (error) {
    console.warn('⚠️ 写入测试记录失败:', error.message);
  }
}

main();
