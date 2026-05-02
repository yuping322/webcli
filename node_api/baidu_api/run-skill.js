#!/usr/bin/env node

/**
 * Baidu ERNIE Bot CLI - 文心一言命令行工具 (v3.0)
 * 
 * 清理版本：自动登录、重试逻辑、速度控制
 * 移除：login/validate 命令、旧版兼容代码
 */

import { readFileSync, writeFileSync, existsSync, mkdirSync, unlinkSync } from 'fs';
import { ensureBaiduSession, loadBaiduSession } from './request/ensure-session.js';
import { sendMessage, sendBatchMessages } from './request/message-sender.js';
import { PATHS } from './paths.js';
import { join } from 'path';

// ==================== 配置 ====================
const CONFIG = {
  defaultModel: process.env.DEFAULT_MODEL || 'EB45T',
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

async function retryWithBackoff(fn, maxRetries = CONFIG.maxRetries, baseDelay = CONFIG.retryDelay) {
  let lastError;
  
  for (let attempt = 1; attempt <= maxRetries; attempt++) {
    try {
      if (attempt > 1) {
        // 指数退避：delay * 2^(attempt-1)，但不超过最大值
        const delay = Math.min(baseDelay * Math.pow(2, attempt - 2), CONFIG.maxBackoff);
        console.log(`⏳ 第 ${attempt}/${maxRetries} 次尝试，等待 ${delay}ms...`);
        await sleep(delay);
      }
      
      return await fn();
    } catch (error) {
      lastError = error;
      console.log(`⚠️  尝试 ${attempt}/${maxRetries} 失败: ${error.message}`);
      
      // 最后一次尝试失败，抛出错误
      if (attempt === maxRetries) {
        throw error;
      }
    }
  }
  
  throw lastError;
}

// ==================== 自动登录包装器 ====================

async function autoLogin() {
  try {
    // 先尝试加载现有 session
    const session = loadBaiduSession();
    if (session && session.cookies && session.cookies.length > 0) {
      console.log(`✅ 使用现有 session (${session.cookies.length} cookies)`);
      return session;
    }
  } catch (e) {
    // 忽略加载错误，继续尝试重新登录
  }
  
  console.log('🔐 自动登录中...');
  const auth = await retryWithBackoff(async () => {
    return await ensureBaiduSession({ forceRefresh: false });
  });
  
  console.log(`✅ 自动登录成功: ${auth.user || 'baidu'}`);
  return auth;
}

// ==================== 参数解析 ====================

function parseCommandArgs(argv) {
  const command = argv[0];
  const args = {};
  const positional = [];
  
  for (let i = 1; i < argv.length; i++) {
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
    } else if (!arg.startsWith('-')) {
      positional.push(arg);
    }
  }
  return { command, args, positional };
}

// ==================== 帮助信息 ====================

function showHelp() {
  console.log(`
Baidu ERNIE Bot CLI v3.0 - 文心一言命令行工具

用法:
  node run-skill.js <command> [选项]

命令:
  # 消息发送
  chat --message <text> [--model <name>] [--conversation <id>]
                          发送单条消息
  chat --file <path>      从文件发送消息
  batch <file>            批量发送消息 (支持 # 注释)

  # 对话历史
  history [--limit <n>] [--all] [--search <q>] [--offset <n>]
                          列出对话历史
  show <id>               查看对话详情
  delete <id>             删除对话
  rename <id> <title>     重命名对话
  clear                   清空所有历史
  continue --message <text> [--conversation <id>]
                          继续对话

  # 模型与账户
  models                  列出可用模型
  account                 显示账户信息

  # 多账户管理
  add-account [name]      添加账号
  list-accounts           列出所有账号
  remove-account <id>     删除账号
  enable-account <id>     启用账号
  disable-account <id>    禁用账号
  set-strategy <name>     设置负载均衡策略
  validate-accounts       验证所有账号

  # 服务
  serve [--port <n>]      启动 OpenAI 兼容服务器

全局选项:
  --model <name>          指定模型 (EB45T, EB35T, ERNIE-X1)
  --conversation <id>     指定对话ID继续对话
  --stream                启用流式输出
  --temperature <v>       设置温度参数
  --max-tokens <n>        设置最大token数
  --thinking              启用深度思考
  --json                  输出JSON格式
  --delay <ms>            设置请求间隔 (默认 ${CONFIG.requestDelay}ms)
  --batch-delay <ms>      批量发送间隔 (默认 ${CONFIG.batchDelay}ms)
  --max-retries <n>       最大重试次数 (默认 ${CONFIG.maxRetries})
  --retry-delay <ms>      重试延迟 (默认 ${CONFIG.retryDelay}ms)
  --help, -h              显示帮助信息

环境变量:
  DEFAULT_MODEL           默认模型
  MAX_RETRIES             最大重试次数
  RETRY_DELAY             重试延迟
  REQUEST_DELAY           请求间隔
  BATCH_DELAY             批量发送间隔
  OPENAI_API_KEY          API Key (用于 serve 命令)
  PORT                    服务端口 (用于 serve 命令)

示例:
  node run-skill.js chat --message "你好" --model EB45T
  node run-skill.js chat --file prompt.txt
  node run-skill.js batch questions.txt --delay 5000
  node run-skill.js history --limit 20 --search "关键词"
  node run-skill.js serve --port 8080
`);
}

// ==================== 历史管理 ====================

function getConversationsFile() {
  return PATHS.conversationsFile || join(PATHS.data, 'conversations.json');
}

function loadConversations() {
  const file = getConversationsFile();
  if (!existsSync(file)) return [];
  try {
    return JSON.parse(readFileSync(file, 'utf-8'));
  } catch {
    return [];
  }
}

function saveConversations(conversations) {
  const file = getConversationsFile();
  if (!existsSync(PATHS.data)) mkdirSync(PATHS.data, { recursive: true });
  writeFileSync(file, JSON.stringify(conversations, null, 2), 'utf-8');
}

function displayConversations(conversations, startIndex = 1) {
  if (conversations.length === 0) {
    console.log('   暂无对话记录');
    return;
  }
  
  conversations.forEach((c, i) => {
    const num = startIndex + i;
    const date = c.updatedAt ? new Date(c.updatedAt).toLocaleString() : '未知时间';
    const title = c.title || '未命名对话';
    console.log(`\n${num}. ${title}`);
    console.log(`   ID: ${c.id}`);
    console.log(`   时间: ${date}`);
    if (c.preview) console.log(`   预览: ${c.preview.slice(0, 50)}${c.preview.length > 50 ? '...' : ''}`);
  });
  console.log('');
}

async function handleHistory(args) {
  const limit = parseInt(args.limit) || 20;
  const offset = parseInt(args.offset) || 0;
  const all = args.all;
  const search = args.search;

  const conversations = loadConversations();
  
  if (search) {
    const filtered = conversations.filter(c => 
      (c.title || '').toLowerCase().includes(search.toLowerCase()) ||
      (c.preview || '').toLowerCase().includes(search.toLowerCase())
    );
    console.log(`\n🔍 搜索结果 (${filtered.length} 个):`);
    displayConversations(filtered.slice(0, limit));
    return;
  }

  const displayLimit = all ? conversations.length : limit;
  const toShow = conversations.slice(offset, offset + displayLimit);
  
  console.log(`\n📜 对话历史 (${conversations.length} 个):`);
  if (offset > 0) console.log(`   (从第 ${offset + 1} 个开始)`);
  displayConversations(toShow, offset + 1);
}

async function handleShow(id) {
  const conversations = loadConversations();
  const conv = conversations.find(c => c.id === id);
  
  if (!conv) {
    console.log(`❌ 未找到对话: ${id}`);
    return;
  }

  console.log('\n━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━');
  console.log(`📋 对话详情: ${conv.title || '未命名'}`);
  console.log('━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━');
  console.log(`ID: ${conv.id}`);
  console.log(`创建时间: ${conv.createdAt ? new Date(conv.createdAt).toLocaleString() : '未知'}`);
  console.log(`更新时间: ${conv.updatedAt ? new Date(conv.updatedAt).toLocaleString() : '未知'}`);
  console.log('');
  
  if (conv.messages && conv.messages.length > 0) {
    conv.messages.forEach((msg, i) => {
      const role = msg.role === 'user' ? '👤 你' : '🤖 AI';
      console.log(`${role}:`);
      console.log(`   ${msg.content}`);
      console.log('');
    });
  } else {
    console.log('暂无消息记录');
  }
  console.log('━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━');
}

async function handleDelete(id) {
  const conversations = loadConversations();
  const index = conversations.findIndex(c => c.id === id);
  
  if (index === -1) {
    console.log(`❌ 未找到对话: ${id}`);
    return;
  }
  
  conversations.splice(index, 1);
  saveConversations(conversations);
  console.log(`✅ 已删除对话: ${id}`);
}

async function handleRename(id, title) {
  const conversations = loadConversations();
  const conv = conversations.find(c => c.id === id);
  
  if (!conv) {
    console.log(`❌ 未找到对话: ${id}`);
    return;
  }
  
  conv.title = title;
  conv.updatedAt = Date.now();
  saveConversations(conversations);
  console.log(`✅ 已重命名对话为: ${title}`);
}

async function handleClear() {
  saveConversations([]);
  console.log('✅ 已清空所有对话历史');
}

async function handleContinue(args) {
  const message = args.message;
  let conversationId = args.conversation;
  
  if (!message) {
    console.error('❌ 请提供 --message 参数');
    process.exit(1);
  }

  // If no conversation ID provided, try to get the most recent one
  if (!conversationId) {
    const conversations = loadConversations();
    if (conversations.length === 0) {
      console.error('❌ 没有可用的对话历史，请使用 --conversation 指定对话ID');
      process.exit(1);
    }
    conversationId = conversations[0].id;
    console.log(`💬 继续最近对话: ${conversations[0].title || conversationId}`);
  }

  const options = buildMessageOptions(args);
  options.conversationId = conversationId;

  await sendMessage(message, options);
}

// ==================== 辅助函数 ====================

function buildMessageOptions(args) {
  return {
    model: args.model || CONFIG.defaultModel,
    stream: args.stream || false,
    temperature: args.temperature ? parseFloat(args.temperature) : undefined,
    maxTokens: args['max-tokens'] ? parseInt(args['max-tokens']) : undefined,
    thinking: args.thinking || false,
    maxRetries: args['max-retries'] ? parseInt(args['max-retries']) : CONFIG.maxRetries,
    retryDelay: args['retry-delay'] ? parseInt(args['retry-delay']) : CONFIG.retryDelay,
    requestDelay: args.delay ? parseInt(args.delay) : CONFIG.requestDelay
  };
}

function checkFileExists(filepath) {
  if (!existsSync(filepath)) {
    console.error(`❌ 文件不存在: ${filepath}`);
    process.exit(1);
  }
}

function readMessagesFromFile(filepath) {
  checkFileExists(filepath);
  const content = readFileSync(filepath, 'utf-8');
  return content.split('\n')
    .map(line => line.trim())
    .filter(line => line && !line.startsWith('#'));
}

// ==================== 主函数 ====================

async function main() {
  const argv = process.argv.slice(2);
  
  if (argv.length === 0 || argv[0] === '--help' || argv[0] === '-h') {
    showHelp();
    return;
  }
  
  const { command, args, positional } = parseCommandArgs(argv);
  
  try {
    // 消息发送命令 - 需要自动登录
    if (command === 'chat') {
      await autoLogin();
      const options = buildMessageOptions(args);

      if (args.message) {
        if (!args.message.trim()) {
          console.error('❌ 消息不能为空');
          process.exit(1);
        }
        await retryWithBackoff(async () => {
          await sendMessage(args.message, options);
        });
      } else if (args.file) {
        checkFileExists(args.file);
        const content = readFileSync(args.file, 'utf-8').trim();
        if (!content) {
          console.error('❌ 文件内容为空');
          process.exit(1);
        }
        await retryWithBackoff(async () => {
          await sendMessage(content, options);
        });
      } else {
        console.error('❌ 请提供 --message 或 --file 参数');
        console.log('💡 用法: node run-skill.js chat --message "你好"');
        process.exit(1);
      }
      return;
    }

    if (command === 'batch') {
      await autoLogin();
      const filePath = positional[0];
      if (!filePath) {
        console.error('❌ 请提供批量消息文件路径');
        console.log('💡 用法: node run-skill.js batch <file> [--model <name>] [--delay <ms>]');
        process.exit(1);
      }
      
      const messages = readMessagesFromFile(filePath);
      
      if (messages.length === 0) {
        console.log('📭 文件中没有有效消息 (空文件或全是注释)');
        return;
      }
      
      const options = buildMessageOptions(args);
      options.delay = args['batch-delay'] ? parseInt(args['batch-delay']) : CONFIG.batchDelay;

      console.log(`📦 从文件 ${filePath} 读取到 ${messages.length} 条消息`);
      await retryWithBackoff(async () => {
        await sendBatchMessages(messages, options);
      });
      return;
    }

    // 历史管理命令 - 不需要登录
    if (command === 'history') {
      await handleHistory(args);
      return;
    }

    if (command === 'show') {
      const id = positional[0];
      if (!id) {
        console.error('❌ 请提供对话 ID');
        console.log('💡 用法: node run-skill.js show <id>');
        process.exit(1);
      }
      await handleShow(id);
      return;
    }

    if (command === 'delete') {
      const id = positional[0];
      if (!id) {
        console.error('❌ 请提供对话 ID');
        process.exit(1);
      }
      await handleDelete(id);
      return;
    }

    if (command === 'rename') {
      const id = positional[0];
      const title = positional[1];
      if (!id || !title) {
        console.error('❌ 用法: node run-skill.js rename <id> <title>');
        process.exit(1);
      }
      await handleRename(id, title);
      return;
    }

    if (command === 'clear') {
      await handleClear();
      return;
    }

    if (command === 'continue') {
      await autoLogin();
      await handleContinue(args);
      return;
    }

    // 模型命令 - 需要登录
    if (command === 'models') {
      await autoLogin();
      const { BaiduClient } = await import('./request/baidu-client.js');
      const client = new BaiduClient();
      console.log('🤖 获取可用模型列表...');
      const models = await retryWithBackoff(async () => {
        return await client.getModels();
      });
      console.log(`\n可用模型 (${models.length} 个):\n`);
      models.forEach((m, i) => {
        console.log(`${i + 1}. ${m.slug}`);
        if (m.title) console.log(`   名称: ${m.title}`);
        console.log('');
      });
      await client.close();
      return;
    }

    // 账户命令 - 需要登录
    if (command === 'account') {
      await autoLogin();
      const { BaiduClient } = await import('./request/baidu-client.js');
      const client = new BaiduClient();
      const account = await retryWithBackoff(async () => {
        return await client.getAccountInfo();
      });
      console.log('\n👤 账户信息:');
      console.log(`用户: ${account.user}`);
      console.log(`Cookies: ${account.cookies} 个`);
      await client.close();
      return;
    }

    // 多账户管理
    const { MultiAccountManager } = await import('./browser/multi-account-manager.js');
    const manager = new MultiAccountManager();

    if (command === 'add-account') {
      const name = positional[0];
      console.log('👤 添加新账号...');
      const account = await retryWithBackoff(async () => {
        return await manager.addAccount({ name });
      });
      console.log(`✅ 账号已添加: ${account.name} (${account.id})`);
      return;
    }

    if (command === 'list-accounts') {
      const stats = manager.getStats();
      console.log(`\n📋 共 ${stats.total} 个账号, ${stats.active} 个活跃`);
      console.log(`策略: ${stats.strategy}\n`);
      stats.accounts.forEach((a, i) => {
        const icon = a.enabled ? '✅' : '⏸️';
        console.log(`${i + 1}. ${icon} ${a.name} (${a.id})`);
        console.log(`   状态: ${a.status} | 权重: ${a.weight} | 请求数: ${a.requestCount}`);
        console.log('');
      });
      return;
    }

    if (command === 'remove-account') {
      const id = positional[0];
      if (!id) {
        console.error('❌ 请提供账号 ID');
        process.exit(1);
      }
      manager.removeAccount(id);
      console.log(`✅ 账号已删除: ${id}`);
      return;
    }

    if (command === 'enable-account') {
      const id = positional[0];
      if (!id) {
        console.error('❌ 请提供账号 ID');
        process.exit(1);
      }
      manager.setAccountEnabled(id, true);
      console.log(`✅ 账号已启用: ${id}`);
      return;
    }

    if (command === 'disable-account') {
      const id = positional[0];
      if (!id) {
        console.error('❌ 请提供账号 ID');
        process.exit(1);
      }
      manager.setAccountEnabled(id, false);
      console.log(`⏸️ 账号已禁用: ${id}`);
      return;
    }

    if (command === 'set-strategy') {
      const strategy = positional[0];
      if (!strategy) {
        console.error('❌ 请提供策略名称 (round-robin, weighted, least-used, least-recent)');
        process.exit(1);
      }
      manager.setStrategy(strategy);
      console.log(`✅ 负载均衡策略已设置为: ${strategy}`);
      return;
    }

    if (command === 'validate-accounts') {
      console.log('🔍 验证所有账号...');
      await retryWithBackoff(async () => {
        await manager.validateAllAccounts();
      });
      const stats = manager.getStats();
      console.log(`✅ ${stats.active} 个活跃, ${stats.expired} 个过期`);
      return;
    }

    // 服务命令
    if (command === 'serve') {
      await autoLogin();
      const port = args.port || process.env.PORT || 8001;
      process.env.PORT = String(port);
      
      const { startServer } = await import('./server/openai-compatible-server.js');
      await startServer();
      return;
    }

    // 未知命令
    console.error(`❌ 未知命令: ${command}`);
    console.log('💡 运行 --help 查看使用说明');
    process.exit(1);

  } catch (error) {
    console.error('\n❌ 执行失败:', error.message, '\n');
    process.exit(1);
  }
}

main();
