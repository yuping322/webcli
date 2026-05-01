#!/usr/bin/env node

import { readFileSync } from 'fs';
import { ensureGeminiSession } from './request/ensure-session.js';
import { sendMessage, sendBatchMessages } from './request/message-sender.js';
import { MultiAccountManager } from './browser/multi-account-manager.js';

/**
 * 解析命令行参数 - 支持子命令风格
 */
function parseArgs(argv) {
  const args = { flags: {} };
  let i = 0;
  
  // First argument could be a subcommand
  if (argv.length > 0 && !argv[0].startsWith('--')) {
    args.subcommand = argv[0];
    i = 1;
  }
  
  for (; i < argv.length; i++) {
    const arg = argv[i];
    if (arg.startsWith('--')) {
      const key = arg.slice(2);
      const value = argv[i + 1];
      if (value && !value.startsWith('--')) {
        args.flags[key] = value;
        i++;
      } else {
        args.flags[key] = true;
      }
    } else if (!args.subcommand) {
      args.subcommand = arg;
    }
  }
  return args;
}

/**
 * 显示帮助信息
 */
function showHelp() {
  console.log(`
Google Gemini CLI - 完整的 Gemini API 命令行工具

用法:
  node run-skill.js <子命令> [选项]

子命令:
  # 认证登录
  login                 登录 Google 账号

  # 消息类
  chat                  发送消息到 Gemini
  batch                 批量发送消息

  # 对话历史
  history               列出对话历史
  show <id>             查看特定对话详情
  delete <id>           删除特定对话
  rename <id> <title>   重命名对话
  clear                 清空所有对话历史

  # 继续对话
  continue              继续已有对话

  # 模型
  models                列出可用模型

  # 账户
  account               显示账户信息
  account list          列出所有账号（多账户模式）
  account add [name]    添加新账号
  account remove <id>   删除账号

  # 服务
  serve                 启动 OpenAI 兼容 HTTP 服务器

选项:
  --message <text>      要发送的消息内容
  --file <path>         从文件读取消息
  --model <name>        指定模型 (gemini-pro, gemini-pro-vision)
  --conversation <id>   继续已有对话
  --temperature <v>     温度参数 (0-1)
  --max-tokens <n>      最大生成 token 数
  --stream              启用流式输出
  --no-stream           禁用流式输出
  --json                以 JSON 格式输出
  --limit <n>           限制结果数量
  --offset <n>          偏移量（分页）
  --search <query>      搜索对话
  --port <n>            服务器端口 (默认: 3000)
  --delay <ms>          批量发送间隔 (默认: 2000ms)
  --force               强制重新登录
  --headed              使用有头模式（显示浏览器窗口）
  --help                显示此帮助信息

示例:
  # 登录
  node run-skill.js login

  # 发送消息
  node run-skill.js chat --message "解释一下 JavaScript 的闭包"

  # 使用特定模型
  node run-skill.js chat --message "写个排序算法" --model gemini-pro

  # 从文件读取
  node run-skill.js chat --file prompt.txt

  # 继续对话
  node run-skill.js chat --message "继续" --conversation conv-abc123
  node run-skill.js continue --conversation conv-abc123 --message "继续解释"

  # 批量发送
  node run-skill.js batch questions.txt --model gemini-pro --delay 3000

  # 对话历史
  node run-skill.js history
  node run-skill.js history --limit 20
  node run-skill.js history --search "JavaScript"

  # 对话管理
  node run-skill.js show conv-abc123
  node run-skill.js delete conv-abc123
  node run-skill.js rename conv-abc123 "新的对话标题"
  node run-skill.js clear

  # 模型和账户
  node run-skill.js models
  node run-skill.js account

  # 多账户管理
  node run-skill.js account list
  node run-skill.js account add work-account
  node run-skill.js account remove account-123

  # 启动服务器
  node run-skill.js serve
  node run-skill.js serve --port 8080
`);
}

// Command handlers

async function cmdLogin(args) {
  console.log('🔐 开始登录流程...');
  console.log('');
  
  await ensureGeminiSession({ forceRefresh: !!args.flags.force });
  
  console.log('');
  console.log('✅ 登录完成！现在可以发送消息了');
}

async function cmdChat(args) {
  const { GeminiClient } = await import('./request/gemini-client.js');
  
  const options = {
    model: args.flags.model || process.env.DEFAULT_MODEL || 'gemini-pro',
    conversationId: args.flags.conversation || null
  };

  let message = args.flags.message;
  
  if (args.flags.file) {
    message = readFileSync(args.flags.file, 'utf-8').trim();
  }

  if (!message) {
    console.error('❌ 请指定 --message 或 --file');
    process.exit(1);
  }

  // Handle stream output
  if (args.flags.stream) {
    console.log('� 发送消息到 Gemini (流式输出)...');
    console.log(`📝 消息: ${message.substring(0, 100)}${message.length > 100 ? '...' : ''}`);
    console.log('');
    console.log('━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━');
    
    // Simulate streaming for now (Gemini API doesn't natively support streaming in this client)
    const client = new GeminiClient(options);
    const response = await client.sendMessage({ message, ...options });
    
    // Stream the content word by word
    const words = response.content.split(' ');
    for (let i = 0; i < words.length; i++) {
      process.stdout.write(words[i] + (i < words.length - 1 ? ' ' : ''));
      await new Promise(r => setTimeout(r, 20));
    }
    console.log('\n━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━');
    console.log(`⏱️  模型: ${response.model || options.model}`);
    console.log(`🆔 对话 ID: ${response.conversationId || 'new'}`);
  } else {
    await sendMessage(message, options);
  }
}

async function cmdBatch(args) {
  const filePath = args.subcommand === 'batch' && process.argv[3] && !process.argv[3].startsWith('--') 
    ? process.argv[3] 
    : args.flags.file;
  
  if (!filePath) {
    console.error('❌ 请指定批量消息文件路径');
    console.log('💡 用法: node run-skill.js batch <file>');
    process.exit(1);
  }

  const content = readFileSync(filePath, 'utf-8');
  const messages = content.split('\n')
    .map(line => line.trim())
    .filter(line => line && !line.startsWith('#'));

  const options = {
    model: args.flags.model || process.env.DEFAULT_MODEL || 'gemini-pro',
    delay: parseInt(args.flags.delay) || 2000
  };

  await sendBatchMessages(messages, options);
}

async function cmdHistory(args) {
  const { GeminiClient } = await import('./request/gemini-client.js');
  const client = new GeminiClient();
  
  const limit = parseInt(args.flags.limit) || (args.flags.all ? 100 : 10);
  const offset = parseInt(args.flags.offset) || 0;
  
  console.log(`📋 获取对话列表 (最多 ${limit} 个)...`);
  
  const result = await client.getConversations({ limit, offset });
  
  console.log('');
  console.log(`找到 ${result.items.length} 个对话 (总共 ${result.total} 个):`);
  console.log('');
  
  result.items.forEach((conv, i) => {
    const date = new Date(conv.create_time * 1000).toLocaleString('zh-CN');
    const updateDate = new Date(conv.update_time * 1000).toLocaleString('zh-CN');
    console.log(`${i + 1}. ${conv.title || 'Untitled'}`);
    console.log(`   ID: ${conv.id}`);
    console.log(`   创建: ${date}`);
    console.log(`   更新: ${updateDate}`);
    console.log('');
  });
  
  if (result.items.length < result.total) {
    console.log(`💡 还有更多对话，使用 --offset ${offset + limit} 查看更多`);
  }
}

async function cmdShow(args) {
  const conversationId = process.argv[3];
  
  if (!conversationId || conversationId.startsWith('--')) {
    console.error('❌ 请指定对话 ID');
    console.log('💡 用法: node run-skill.js show <conversation-id>');
    process.exit(1);
  }

  const { GeminiClient } = await import('./request/gemini-client.js');
  const client = new GeminiClient();
  
  console.log(`📖 获取对话详情: ${conversationId}...`);
  const conv = await client.getConversation(conversationId);
  
  console.log('');
  console.log('━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━');
  console.log(`标题: ${conv.title || 'Untitled'}`);
  console.log(`ID: ${conv.id}`);
  console.log(`创建时间: ${new Date(conv.create_time * 1000).toLocaleString('zh-CN')}`);
  console.log(`更新时间: ${new Date(conv.update_time * 1000).toLocaleString('zh-CN')}`);
  console.log('━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━');
  console.log('');
  
  if (conv.mapping) {
    const messages = Object.values(conv.mapping)
      .filter(m => m.message && m.message.content && m.message.content.parts)
      .sort((a, b) => (a.message.create_time || 0) - (b.message.create_time || 0));
    
    console.log(`消息数量: ${messages.length}`);
    console.log('');
    
    messages.forEach((m, i) => {
      const role = m.message.author.role;
      const content = m.message.content.parts.join('');
      const icon = role === 'user' ? '👤' : '🤖';
      
      console.log(`${icon} ${role.toUpperCase()}:`);
      console.log(content);
      console.log('');
    });
  }
}

async function cmdDelete(args) {
  const conversationId = process.argv[3];
  
  if (!conversationId || conversationId.startsWith('--')) {
    console.error('❌ 请指定对话 ID');
    console.log('💡 用法: node run-skill.js delete <conversation-id>');
    process.exit(1);
  }

  const { GeminiClient } = await import('./request/gemini-client.js');
  const client = new GeminiClient();
  
  console.log(`🗑️  删除对话: ${conversationId}...`);
  await client.deleteConversation(conversationId);
  
  console.log('✅ 对话已删除');
}

async function cmdRename(args) {
  const conversationId = process.argv[3];
  const newTitle = process.argv.slice(4).join(' ');
  
  if (!conversationId || conversationId.startsWith('--')) {
    console.error('❌ 请指定对话 ID');
    console.log('💡 用法: node run-skill.js rename <conversation-id> <new-title>');
    process.exit(1);
  }

  if (!newTitle) {
    console.error('❌ 请指定新标题');
    console.log('💡 用法: node run-skill.js rename <conversation-id> <new-title>');
    process.exit(1);
  }

  const { GeminiClient } = await import('./request/gemini-client.js');
  const client = new GeminiClient();
  
  console.log(`✏️  重命名对话: ${conversationId} -> "${newTitle}"...`);
  
  // Note: Gemini API may not support rename, this is a placeholder
  console.log('⚠️  Gemini API 暂不支持重命名对话');
}

async function cmdClear(args) {
  console.log('🗑️  清空所有对话...');
  console.log('⚠️  Gemini API 暂不支持清空所有对话');
  console.log('💡 请使用 delete 命令逐个删除');
}

async function cmdContinue(args) {
  const conversationId = args.flags.conversation;
  const message = args.flags.message;

  if (!conversationId) {
    console.error('❌ 请使用 --conversation 指定对话 ID');
    process.exit(1);
  }

  if (!message) {
    console.error('❌ 请使用 --message 指定消息内容');
    process.exit(1);
  }

  const options = {
    model: args.flags.model || process.env.DEFAULT_MODEL || 'gemini-pro',
    conversationId: conversationId
  };

  await sendMessage(message, options);
}

async function cmdModels(args) {
  const { GeminiClient } = await import('./request/gemini-client.js');
  const client = new GeminiClient();
  
  console.log('🤖 获取可用模型列表...');
  const models = await client.getModels();
  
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
}

async function cmdAccount(args) {
  const subAction = process.argv[3];
  
  if (subAction === 'list') {
    const manager = new MultiAccountManager();
    manager.listAccounts();
    return;
  }
  
  if (subAction === 'add') {
    const name = process.argv[4];
    const manager = new MultiAccountManager();
    await manager.addAccount({ name });
    return;
  }
  
  if (subAction === 'remove') {
    const accountId = process.argv[4];
    if (!accountId) {
      console.error('❌ 请指定账号 ID');
      process.exit(1);
    }
    const manager = new MultiAccountManager();
    manager.removeAccount(accountId);
    return;
  }
  
  // Default: show account info
  const { GeminiClient } = await import('./request/gemini-client.js');
  const client = new GeminiClient();
  
  console.log('👤 获取账户信息...');
  const account = await client.getAccountInfo();
  
  console.log('');
  console.log('━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━');
  console.log('账户信息');
  console.log('━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━');
  if (account.email) console.log(`邮箱: ${account.email}`);
  if (account.name) console.log(`名称: ${account.name}`);
  if (account.picture) console.log(`头像: ${account.picture}`);
  if (account.plan_type) console.log(`计划类型: ${account.plan_type}`);
  console.log('');
}

async function cmdServe(args) {
  const port = args.flags.port || 3000;
  
  console.log('🚀 启动 OpenAI 兼容服务器...');
  console.log(`📡 端口: ${port}`);
  
  // Set the port in environment
  process.env.PORT = port;
  process.env.PROVIDER = 'gemini';
  
  // Import and start the server from openai_proxy
  const { startServer } = await import('../openai_proxy/server.js');
  await startServer();
}

async function cmdValidate(args) {
  const auth = await ensureGeminiSession();
  
  if (auth.cookies && auth.cookies.length > 0) {
    console.log('✅ Session 有效');
    console.log('');
    console.log(`  用户: ${auth.user || 'unknown'}`);
    console.log(`  Cookie 数量: ${auth.cookies.length}`);
  } else {
    console.log('❌ Session 已失效');
    console.log('💡 请运行: node run-skill.js login');
    process.exit(1);
  }
}

/**
 * 主函数
 */
async function main() {
  const args = parseArgs(process.argv.slice(2));

  // Show help
  if (args.flags.help || (!args.subcommand && Object.keys(args.flags).length === 0)) {
    showHelp();
    return;
  }

  try {
    // Route to appropriate command handler
    switch (args.subcommand) {
      case 'login':
        await cmdLogin(args);
        break;
      case 'chat':
        await cmdChat(args);
        break;
      case 'batch':
        await cmdBatch(args);
        break;
      case 'history':
        await cmdHistory(args);
        break;
      case 'show':
        await cmdShow(args);
        break;
      case 'delete':
        await cmdDelete(args);
        break;
      case 'rename':
        await cmdRename(args);
        break;
      case 'clear':
        await cmdClear(args);
        break;
      case 'continue':
        await cmdContinue(args);
        break;
      case 'models':
        await cmdModels(args);
        break;
      case 'account':
        await cmdAccount(args);
        break;
      case 'serve':
        await cmdServe(args);
        break;
      case 'validate':
        await cmdValidate(args);
        break;
      default:
        // Backwards compatibility: handle old-style flags
        if (args.flags.login || args.flags.force) {
          await cmdLogin(args);
        } else if (args.flags.validate) {
          await cmdValidate(args);
        } else if (args.flags.list || args.flags['list-all']) {
          await cmdHistory(args);
        } else if (args.flags.show) {
          process.argv[3] = args.flags.show;
          await cmdShow(args);
        } else if (args.flags.delete) {
          process.argv[3] = args.flags.delete;
          await cmdDelete(args);
        } else if (args.flags.models) {
          await cmdModels(args);
        } else if (args.flags.account) {
          await cmdAccount(args);
        } else if (args.flags.message || args.flags.file || args.flags.batch) {
          await cmdChat(args);
        } else {
          console.error(`❌ 未知子命令: ${args.subcommand}`);
          console.log('💡 运行 --help 查看使用说明');
          process.exit(1);
        }
    }

  } catch (error) {
    console.error('');
    console.error('❌ 执行失败:', error.message);
    console.error('');
    
    if (error.message.includes('Authentication failed')) {
      console.log('💡 请运行: node run-skill.js login');
    }
    
    process.exit(1);
  }
}

// Run
main();
