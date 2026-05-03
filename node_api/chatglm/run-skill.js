#!/usr/bin/env node

/**
 * ChatGLM CLI - 智谱AI命令行工具 (v2.0)
 * 
 * 清理版本：自动登录、重试逻辑、速度控制
 * 移除：login/validate 命令，仅保留自动登录
 */

import { readFileSync, existsSync, mkdirSync, writeFileSync, readdirSync, unlinkSync, appendFileSync } from 'fs';
import { ensureChatGLMSession } from './request/ensure-session.js';
import { sendMessage, sendBatchMessages } from './request/message-sender.js';
import { PATHS } from './paths.js';
import { dirname, join } from 'path';
import { fileURLToPath } from 'url';

const __dirname = dirname(fileURLToPath(import.meta.url));

// ==================== 配置 ====================
const CONFIG = {
  defaultModel: process.env.CHATGLM_DEFAULT_MODEL || process.env.DEFAULT_MODEL || 'glm-5.1',
  maxRetries: parseInt(process.env.MAX_RETRIES) || 3,
  retryDelay: parseInt(process.env.RETRY_DELAY) || 2000,
  requestDelay: parseInt(process.env.REQUEST_DELAY) || 1000,
  batchDelay: parseInt(process.env.BATCH_DELAY) || 3000,
  maxBackoff: 30000 // 最大退避时间 30 秒
};

// ==================== 重试工具函数 ====================

function sleep(ms) {
  return new Promise(resolve => setTimeout(resolve, ms));
}

function calculateBackoff(attempt, baseDelay) {
  // 指数退避：2^attempt * baseDelay，但不超过 maxBackoff
  const backoff = Math.min(
    Math.pow(2, attempt) * baseDelay,
    CONFIG.maxBackoff
  );
  // 添加随机抖动 (±20%)
  const jitter = backoff * 0.2 * (Math.random() - 0.5);
  return Math.floor(backoff + jitter);
}

async function withRetry(operation, options = {}) {
  const maxRetries = options.maxRetries || CONFIG.maxRetries;
  const baseDelay = options.retryDelay || CONFIG.retryDelay;
  const operationName = options.name || '操作';
  
  let lastError;
  
  for (let attempt = 0; attempt <= maxRetries; attempt++) {
    try {
      if (attempt > 0) {
        console.log(`🔄 ${operationName} - 第 ${attempt}/${maxRetries} 次重试...`);
      }
      
      const result = await operation();
      
      if (attempt > 0) {
        console.log(`✅ ${operationName} - 重试成功！`);
      }
      
      return result;
    } catch (error) {
      lastError = error;
      
      if (attempt < maxRetries) {
        const delay = calculateBackoff(attempt, baseDelay);
        console.log(`⚠️ ${operationName} 失败: ${error.message}`);
        console.log(`⏱️  ${delay}ms 后重试...`);
        await sleep(delay);
      }
    }
  }
  
  console.log(`❌ ${operationName} - 已达最大重试次数 (${maxRetries})`);
  throw lastError;
}

async function withSpeedControl(operation, delayMs = CONFIG.requestDelay) {
  const startTime = Date.now();
  const result = await operation();
  const elapsed = Date.now() - startTime;
  const remainingDelay = Math.max(0, delayMs - elapsed);
  
  if (remainingDelay > 0) {
    console.log(`⏱️  速度控制: 等待 ${remainingDelay}ms...`);
    await sleep(remainingDelay);
  }
  
  return result;
}

// ==================== 支持的模型 ====================
const SUPPORTED_MODELS = [
  { slug: 'glm-5.1', title: 'GLM-5.1 最新旗舰' },
  { slug: 'glm-5', title: 'GLM-5 高智能基座' },
  { slug: 'glm-5-turbo', title: 'GLM-5-Turbo' },
  { slug: 'glm-4.7', title: 'GLM-4.7 高智能' },
  { slug: 'glm-4.6', title: 'GLM-4.6 超强性能' },
  { slug: 'glm-4.5-air', title: 'GLM-4.5-Air 高性价比' },
  { slug: 'glm-4.5-airx', title: 'GLM-4.5-AirX 高性价比极速' },
  { slug: 'glm-5v-turbo', title: 'GLM-5V-Turbo 多模态' },
  { slug: 'glm-4.6v', title: 'GLM-4.6V 视觉推理' },
  { slug: 'glm-4.7-flash', title: 'GLM-4.7-Flash 免费' },
  { slug: 'glm-4-flash-250414', title: 'GLM-4-Flash-250414 免费' },
  { slug: 'glm-4v-flash', title: 'GLM-4V-Flash 免费' },
];

function parseArgs(argv) {
  const args = { _commands: [], _options: {} };
  for (let i = 0; i < argv.length; i++) {
    const arg = argv[i];
    if (arg.startsWith('--')) {
      const key = arg.slice(2);
      const value = argv[i + 1];
      if (value && !value.startsWith('--') && !value.startsWith('-')) {
        args._options[key] = value;
        i++;
      } else {
        args._options[key] = true;
      }
    } else if (arg.startsWith('-')) {
      const key = arg.slice(1);
      const value = argv[i + 1];
      if (value && !value.startsWith('--') && !value.startsWith('-')) {
        args._options[key] = value;
        i++;
      } else {
        args._options[key] = true;
      }
    } else {
      args._commands.push(arg);
    }
  }
  return args;
}

function showHelp() {
  console.log(`
ChatGLM CLI - ChatGLM AI 命令行工具

用法:
  chatglm <command> [options]

命令:
  # 消息类
  chat                      发送消息
    --message <text>        直接输入消息内容
    --file <path>           从文件读取消息
    --model <name>          指定模型 (默认: glm-5.1)
    --conversation <id>     继续指定对话
    --temperature <v>       温度参数 0-2 (默认: 1.0)
    --max-tokens <n>        最大 tokens (默认: 1024)
    --stream                启用流式输出
    --no-stream             禁用流式输出
    --thinking              启用思考过程
    --json                  以 JSON 格式输出

  batch <file>              批量发送消息
    --model <name>          指定模型
    --delay <ms>            消息间隔 (默认: 2000ms)

  # 对话历史
  history                   列出对话历史
    --limit <n>             限制返回数量
    --offset <n>            起始偏移
    --all                   显示所有对话
    --search <query>        搜索对话

  show <id>                 显示指定对话详情
  delete <id>               删除指定对话
  rename <id> <title>       重命名对话
  clear                     清除所有对话历史

  # 继续对话
  continue                  继续上次对话
    --message <text>        要发送的消息
    --conversation <id>     指定对话 ID

  # 模型和账户
  models                    列出可用模型
  account                   显示账户信息

  # 多账户管理
  account add [name]        添加新账号
  account list              列出所有账号
  account remove <id>       删除账号
  account enable <id>       启用账号
  account disable <id>      禁用账号
  account set-weight <id> <w>  设置账号权重
  account set-strategy <s>  设置负载均衡策略
  account stats             显示账号统计

  # 服务
  serve [--port <n>]        启动 OpenAI 兼容 HTTP 服务器

  # 通用
  --help, -h                显示此帮助信息
  --version, -v             显示版本

自动登录:
  所有需要认证的操作都会自动尝试登录，无需手动执行 login 命令。

示例:
  # 发送单条消息（自动登录）
  chatglm chat --message "解释一下 JavaScript 的闭包"

  # 指定模型
  chatglm chat --message "写个排序算法" --model glm-5.1

  # 从文件读取
  chatglm chat --file prompt.txt

  # 批量发送
  chatglm batch questions.txt --model glm-5

  # 查看历史
  chatglm history --limit 10

  # 继续对话
  chatglm continue --conversation abc123 --message "继续解释"

  # 启动服务器
  chatglm serve --port 8002

环境变量:
  MAX_RETRIES      最大重试次数 (默认: 3)
  RETRY_DELAY      重试延迟基数 (默认: 2000ms)
  REQUEST_DELAY    请求间隔 (默认: 1000ms)
  BATCH_DELAY      批量发送间隔 (默认: 3000ms)
`);
}

function showVersion() {
  console.log('ChatGLM CLI v1.0.0');
}

async function handleChat(args) {
  const options = {
    model: args._options.model || args._options.m || process.env.DEFAULT_MODEL || 'glm-5.1',
    temperature: parseFloat(args._options.temperature || args._options.t || '1.0'),
    max_tokens: parseInt(args._options['max-tokens'] || args._options.maxTokens || '1024'),
    thinking: args._options.thinking || false,
    stream: args._options.stream !== false && !args._options['no-stream'],
    json: args._options.json || false,
  };

  let message = null;

  if (args._options.message || args._options.m) {
    message = args._options.message || args._options.m;
  } else if (args._options.file || args._options.f) {
    const filePath = args._options.file || args._options.f;
    message = readFileSync(filePath, 'utf-8').trim();
  }

  if (!message) {
    console.error('❌ 请提供 --message 或 --file 参数');
    process.exit(1);
  }

  // 使用重试和速度控制发送消息
  const response = await withRetry(
    () => withSpeedControl(() => sendMessage(message, options)),
    { name: '发送消息' }
  );
  
  if (options.json) {
    console.log(JSON.stringify(response, null, 2));
  }
}

async function handleBatch(args) {
  const filePath = args._commands[1];
  if (!filePath) {
    console.error('❌ 请指定批量文件路径');
    process.exit(1);
  }

  const content = readFileSync(filePath, 'utf-8');
  const messages = content.split('\n')
    .map(line => line.trim())
    .filter(line => line && !line.startsWith('#'));

  const options = {
    model: args._options.model || process.env.DEFAULT_MODEL || 'glm-5.1',
    temperature: parseFloat(args._options.temperature || '1.0'),
    max_tokens: parseInt(args._options['max-tokens'] || '1024'),
    delay: parseInt(args._options.delay || '2000'),
  };

  // 批量发送每条消息，带重试和速度控制
  console.log(`📦 批量发送 ${messages.length} 条消息...\n`);
  
  const results = [];
  for (let i = 0; i < messages.length; i++) {
    const msg = messages[i];
    console.log(`[${i + 1}/${messages.length}] 发送: ${msg.substring(0, 50)}${msg.length > 50 ? '...' : ''}`);
    
    try {
      const response = await withRetry(
        () => withSpeedControl(() => sendMessage(msg, options), CONFIG.batchDelay),
        { name: `批量发送 [${i + 1}/${messages.length}]` }
      );
      results.push({ success: true, message: msg, response });
      console.log(`✅ 成功\n`);
    } catch (error) {
      results.push({ success: false, message: msg, error: error.message });
      console.log(`❌ 失败: ${error.message}\n`);
    }
    
    // 批量间隔延迟
    if (i < messages.length - 1 && options.delay > 0) {
      console.log(`⏱️  等待 ${options.delay}ms...\n`);
      await sleep(options.delay);
    }
  }
  
  // 统计结果
  const successCount = results.filter(r => r.success).length;
  const failCount = results.filter(r => !r.success).length;
  
  console.log(`📊 批量发送完成:`);
  console.log(`  成功: ${successCount}`);
  console.log(`  失败: ${failCount}`);
}

function loadAllHistoryRecords() {
  if (!existsSync(PATHS.data)) return [];

  const files = readdirSync(PATHS.data).filter(f => f.startsWith('history-') && f.endsWith('.jsonl'));
  if (files.length === 0) return [];

  let allRecords = [];
  for (const file of files.sort().reverse()) {
    const content = readFileSync(join(PATHS.data, file), 'utf-8');
    const lines = content.split('\n').filter(Boolean);
    for (const line of lines) {
      try {
        allRecords.push(JSON.parse(line));
      } catch {}
    }
  }
  return allRecords;
}

async function handleHistory(args) {
  const limit = parseInt(args._options.limit || '10');
  const offset = parseInt(args._options.offset || '0');
  const search = args._options.search;

  let allRecords = loadAllHistoryRecords();
  if (allRecords.length === 0) {
    console.log('📭 暂无对话历史');
    return;
  }

  if (search) {
    allRecords = allRecords.filter(r =>
      r.message?.includes(search) || r.response?.includes(search)
    );
  }

  const paginated = allRecords.slice(offset, offset + limit);

  console.log(`\n📋 对话历史 (${Math.min(paginated.length, limit)}/${allRecords.length}):\n`);

  paginated.forEach((record, i) => {
    const date = new Date(record.timestamp).toLocaleString();
    const preview = record.message?.substring(0, 50) + (record.message?.length > 50 ? '...' : '');
    console.log(`${i + 1}. [${date}] ${preview}`);
    console.log(`   模型: ${record.model || 'unknown'}`);
    console.log('');
  });
}

async function handleShow(args) {
  const id = args._commands[1];
  if (!id) {
    console.error('❌ 请指定对话 ID（序号或关键词）');
    process.exit(1);
  }

  const records = loadAllHistoryRecords();
  if (records.length === 0) {
    console.log('📭 暂无历史记录');
    return;
  }

  // Try to match by index (1-based) first, then by content
  let record = null;
  const idx = parseInt(id, 10);
  if (!isNaN(idx) && idx >= 1 && idx <= records.length) {
    record = records[idx - 1];
  } else {
    record = records.find(r =>
      r.message?.includes(id) ||
      r.response?.includes(id) ||
      r.timestamp?.includes(id)
    );
  }

  if (!record) {
    console.error(`❌ 未找到匹配的记录: ${id}`);
    console.log('💡 请使用 chatglm history 查看可用记录序号');
    process.exit(1);
  }

  const date = new Date(record.timestamp).toLocaleString();
  console.log('');
  console.log('━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━');
  console.log('对话详情');
  console.log('━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━');
  console.log(`时间: ${date}`);
  console.log(`模型: ${record.model || 'unknown'}`);
  console.log(`消息: ${record.message}`);
  console.log('');
  console.log('响应:');
  console.log(record.response || '(无响应内容)');
  console.log('━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━');
  console.log('');
}

async function handleDelete(args) {
  const id = args._commands[1];
  if (!id) {
    console.error('❌ 请指定对话 ID（序号或关键词）');
    process.exit(1);
  }

  const records = loadAllHistoryRecords();
  if (records.length === 0) {
    console.log('📭 暂无历史记录可删除');
    return;
  }

  const idx = parseInt(id, 10);
  let targetIdx = -1;
  if (!isNaN(idx) && idx >= 1 && idx <= records.length) {
    targetIdx = idx - 1;
  } else {
    targetIdx = records.findIndex(r =>
      r.message?.includes(id) ||
      r.response?.includes(id) ||
      r.timestamp?.includes(id)
    );
  }

  if (targetIdx === -1) {
    console.error(`❌ 未找到匹配的记录: ${id}`);
    console.log('💡 请使用 chatglm history 查看可用记录序号');
    process.exit(1);
  }

  const record = records[targetIdx];
  const date = new Date(record.timestamp).toLocaleString();
  const preview = record.message?.substring(0, 50) || '(空消息)';

  // Filter out the target record and rewrite all history files
  const newRecords = records.filter((_, i) => i !== targetIdx);

  // Rewrite files by grouping back by date
  if (!existsSync(PATHS.data)) {
    mkdirSync(PATHS.data, { recursive: true });
  }

  // Clear existing history files
  const files = readdirSync(PATHS.data).filter(f => f.startsWith('history-') && f.endsWith('.jsonl'));
  for (const file of files) {
    unlinkSync(join(PATHS.data, file));
  }

  // Rewrite records grouped by date
  for (const rec of newRecords) {
    const dateStr = rec.timestamp ? rec.timestamp.split('T')[0] : new Date().toISOString().split('T')[0];
    const filename = `history-${dateStr}.jsonl`;
    const filepath = join(PATHS.data, filename);
    appendFileSync(filepath, JSON.stringify(rec) + '\n', 'utf-8');
  }

  console.log(`✅ 已删除记录: [${date}] ${preview}`);
  console.log(`   剩余 ${newRecords.length} 条记录`);
}

async function handleRename(args) {
  const id = args._commands[1];
  const title = args._commands.slice(2).join(' ');

  if (!id || !title) {
    console.error('❌ 用法: rename <id> <title>');
    process.exit(1);
  }

  const records = loadAllHistoryRecords();
  if (records.length === 0) {
    console.log('📭 暂无历史记录');
    return;
  }

  const idx = parseInt(id, 10);
  let targetIdx = -1;
  if (!isNaN(idx) && idx >= 1 && idx <= records.length) {
    targetIdx = idx - 1;
  } else {
    targetIdx = records.findIndex(r =>
      r.message?.includes(id) ||
      r.response?.includes(id) ||
      r.timestamp?.includes(id)
    );
  }

  if (targetIdx === -1) {
    console.error(`❌ 未找到匹配的记录: ${id}`);
    console.log('💡 请使用 chatglm history 查看可用记录序号');
    process.exit(1);
  }

  const record = records[targetIdx];
  const oldPreview = record.message?.substring(0, 50) || '(空消息)';

  // Add title field to the record
  record.title = title;

  // Rewrite all files
  const files = readdirSync(PATHS.data).filter(f => f.startsWith('history-') && f.endsWith('.jsonl'));
  for (const file of files) {
    unlinkSync(join(PATHS.data, file));
  }

  for (const rec of records) {
    const dateStr = rec.timestamp ? rec.timestamp.split('T')[0] : new Date().toISOString().split('T')[0];
    const filename = `history-${dateStr}.jsonl`;
    const filepath = join(PATHS.data, filename);
    appendFileSync(filepath, JSON.stringify(rec) + '\n', 'utf-8');
  }

  console.log(`✅ 已重命名记录 ${targetIdx + 1}:`);
  console.log(`   原标题: ${oldPreview}`);
  console.log(`   新标题: ${title}`);
}

async function handleClear() {
  if (!existsSync(PATHS.data)) {
    console.log('📭 无历史记录可清除');
    return;
  }

  const files = readdirSync(PATHS.data).filter(f => f.startsWith('history-') && f.endsWith('.jsonl'));
  
  for (const file of files) {
    unlinkSync(join(PATHS.data, file));
  }

  console.log(`✅ 已清除 ${files.length} 个历史文件`);
}

async function handleContinue(args) {
  const message = args._options.message || args._options.m;
  const conversationId = args._options.conversation || args._options.c;

  if (!message) {
    console.error('❌ 请提供 --message 参数');
    process.exit(1);
  }

  const options = {
    model: args._options.model || process.env.DEFAULT_MODEL || 'glm-5.1',
    temperature: parseFloat(args._options.temperature || '1.0'),
    max_tokens: parseInt(args._options['max-tokens'] || '1024'),
  };

  if (conversationId) {
    console.log(`📝 继续对话: ${conversationId}`);
  } else {
    console.log('📝 继续上次对话');
  }

  // 使用重试和速度控制发送消息
  const response = await withRetry(
    () => withSpeedControl(() => sendMessage(message, options)),
    { name: '继续对话' }
  );
  
  if (options.json) {
    console.log(JSON.stringify(response, null, 2));
  }
}

async function handleModels() {
  console.log('');
  console.log(`🤖 可用模型 (${SUPPORTED_MODELS.length} 个):`);
  console.log('');

  SUPPORTED_MODELS.forEach((model, i) => {
    console.log(`${i + 1}. ${model.slug}`);
    if (model.title) console.log(`   名称: ${model.title}`);
    console.log('');
  });
}

async function handleAccount(args) {
  const subCommand = args._commands[1];

  if (subCommand === 'stats' || subCommand === 'info' || !subCommand) {
    try {
      const auth = await ensureChatGLMSession();
      console.log('');
      console.log('━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━');
      console.log('账户信息');
      console.log('━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━');
      console.log(`提供商: chatglm`);
      console.log(`用户:   ${auth.user || 'unknown'}`);
      console.log(`Cookie 数量: ${auth.cookies?.length || 0}`);
      console.log('');
    } catch {
      console.log('⚠️  无法获取账户信息，请先登录');
      console.log('💡 请确保浏览器已登录 ChatGLM，或运行: node common_auth/login.js chatglm');
    }
    return;
  }

  if (subCommand === 'list') {
    try {
      const auth = await ensureChatGLMSession();
      console.log('');
      console.log('━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━');
      console.log('账号列表');
      console.log('━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━');
      console.log(`1. ${auth.user || '当前账号'} (已登录)`);
      console.log(`   提供商: chatglm`);
      console.log(`   Cookie: ${auth.cookies?.length || 0} 个`);
      console.log('');
    } catch {
      console.log('⚠️  未检测到已登录账号');
      console.log('💡 请确保浏览器已登录 ChatGLM');
    }
    return;
  }

  if (subCommand === 'add') {
    const name = args._commands[2] || '新账号';
    console.log('');
    console.log('━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━');
    console.log('添加账号');
    console.log('━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━');
    console.log(`账号名称: ${name}`);
    console.log('');
    console.log('💡 ChatGLM CLI 当前仅支持单一浏览器 Session。');
    console.log('   如需切换账号，请运行:');
    console.log('   node common_auth/login.js chatglm');
    console.log('');
    return;
  }

  if (subCommand === 'remove') {
    const id = args._commands[2];
    if (!id) {
      console.error('❌ 请指定要删除的账号 ID');
      process.exit(1);
    }
    console.log('');
    console.log(`⚠️  删除账号 ${id} 暂不可用`);
    console.log('💡 如需清除当前登录状态，请删除 .sessions/chatglm.json');
    console.log('');
    return;
  }

  if (subCommand === 'enable' || subCommand === 'disable') {
    const id = args._commands[2];
    if (!id) {
      console.error(`❌ 请指定要${subCommand === 'enable' ? '启用' : '禁用'}的账号 ID`);
      process.exit(1);
    }
    console.log('');
    console.log(`⚠️  ${subCommand === 'enable' ? '启用' : '禁用'}账号 ${id} 暂不可用`);
    console.log('💡 ChatGLM CLI 当前为单账户模式，不支持多账户启禁用');
    console.log('');
    return;
  }

  if (subCommand === 'set-weight') {
    const id = args._commands[2];
    const weight = args._commands[3];
    if (!id || !weight) {
      console.error('❌ 用法: account set-weight <id> <weight>');
      process.exit(1);
    }
    console.log('');
    console.log(`⚠️  设置账号 ${id} 权重为 ${weight} 暂不可用`);
    console.log('💡 ChatGLM CLI 当前为单账户模式，不支持权重设置');
    console.log('');
    return;
  }

  if (subCommand === 'set-strategy') {
    const strategy = args._commands[2];
    if (!strategy) {
      console.error('❌ 请指定负载均衡策略 (round-robin | weighted | random)');
      process.exit(1);
    }
    console.log('');
    console.log(`⚠️  设置负载均衡策略为 ${strategy} 暂不可用`);
    console.log('💡 ChatGLM CLI 当前为单账户模式，不支持负载均衡策略');
    console.log('');
    return;
  }

  console.log(`⚠️  未知 account 子命令: ${subCommand}`);
  console.log('💡 可用子命令: list, add, remove, enable, disable, set-weight, set-strategy, stats');
}

async function handleServe(args) {
  const port = args._options.port || args._options.p || 8002;
  process.env.PORT = port.toString();
  
  const { startServer } = await import('./src/index.js');
  await startServer();
}

async function main() {
  const args = parseArgs(process.argv.slice(2));
  const command = args._commands[0];

  if (args._options.version || args._options.v) {
    showVersion();
    return;
  }

  if (!command || args._options.help || args._options.h) {
    showHelp();
    return;
  }

  try {
    switch (command) {
      case 'chat':
        await handleChat(args);
        break;
      case 'batch':
        await handleBatch(args);
        break;
      case 'history':
        await handleHistory(args);
        break;
      case 'show':
        await handleShow(args);
        break;
      case 'delete':
        await handleDelete(args);
        break;
      case 'rename':
        await handleRename(args);
        break;
      case 'clear':
        await handleClear();
        break;
      case 'continue':
        await handleContinue(args);
        break;
      case 'models':
        await handleModels();
        break;
      case 'account':
        await handleAccount(args);
        break;
      case 'serve':
        await handleServe(args);
        break;
      // case 'validate':
      //   await handleValidate();
      //   break;
      // validate command removed in v2.0 cleanup
      default:
        console.error(`❌ 未知命令: ${command}`);
        console.log('💡 运行 chatglm --help 查看使用说明');
        process.exit(1);
    }
  } catch (error) {
    console.error('');
    console.error('❌ 执行失败:', error.message);
    console.error('');

    if (error.message.includes('Authentication failed') || error.message.includes('session') || error.message.includes('登录')) {
      console.log('💡 请确保浏览器已登录 ChatGLM，或运行: node common_auth/login.js chatglm');
    }

    process.exit(1);
  }
}

main();
