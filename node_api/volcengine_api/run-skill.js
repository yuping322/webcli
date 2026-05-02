#!/usr/bin/env node

import { readFileSync, existsSync, mkdirSync } from 'fs';
import { ensureVolcengineSession, loadVolcengineSession } from './request/ensure-session.js';
import { sendMessage, sendBatchMessages } from './request/message-sender.js';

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
Volcengine API Skill - 火山引擎 ARK 大模型 API

用法:
  node run-skill.js <command> [options]

Commands:

  chat [options]              发送消息
    --message <text>          发送单条消息
    --file <path>             从文件读取消息内容
    --model <name>            指定模型 (默认: doubao-seed-2-0-pro-260215)
    --conversation <id>       继续已有对话
    --temperature <v>         温度参数
    --max-tokens <n>          最大token数
    --stream                  启用流式输出
    --no-stream               禁用流式输出
    --thinking                启用思考模式
    --json                    JSON格式输出

  batch <file> [options]      批量发送消息
    --model <name>            指定模型
    --delay <ms>              延迟间隔(毫秒)

  history [options]           查看对话历史
    --limit <n>               限制数量
    --offset <n>              偏移量
    --all                     显示全部
    --search <query>          搜索对话

  show <id>                   显示对话详情
  delete <id>                 删除对话
  rename <id> <title>         重命名对话
  clear                       清空所有对话历史

  continue [options]          继续对话
    --message <text>          继续消息内容
    --conversation <id>       指定对话ID

  models                      列出可用模型
  account                     显示账户信息

  serve [options]             启动OpenAI兼容服务器
    --port <n>                指定端口 (默认: 8020)

  login [options]             登录火山引擎
    --force                   强制重新登录
    --headed                  有头模式

  account [options]           账号管理
    --add-account [name]      添加新账号
    --list-accounts           列出所有账号
    --remove-account <id>     删除账号
    --enable-account <id>     启用账号
    --disable-account <id>    禁用账号
    --set-weight <id> <w>     设置账号权重
    --set-strategy <strategy> 设置负载策略
    --validate-accounts       验证所有账号
    --account-stats           显示账号统计

Options:
  --help                      显示帮助

环境变量:
  DEFAULT_MODEL               默认模型
  API_KEY                     API密钥(用于serve)
  PORT                        服务器端口

Examples:
  node run-skill.js login
  node run-skill.js chat --message "解释 JS 闭包"
  node run-skill.js chat --file prompt.txt --model doubao-1-5-pro-256225
  node run-skill.js batch questions.txt --delay 1000
  node run-skill.js history --limit 20
  node run-skill.js show <conversation-id>
  node run-skill.js continue --conversation <id> --message "继续"
  node run-skill.js serve --port 8080
  `);
}

function showChatHelp() {
  console.log(`
Usage: node run-skill.js chat [options]

Options:
  --message <text>      发送单条消息
  --file <path>         从文件读取消息内容
  --model <name>        指定模型
  --conversation <id>   继续已有对话
  --temperature <v>     温度参数
  --max-tokens <n>      最大token数
  --stream              启用流式输出
  --no-stream           禁用流式输出
  --thinking            启用思考模式
  --json                JSON格式输出
  --help                显示此帮助
`);
}

function showBatchHelp() {
  console.log(`
Usage: node run-skill.js batch <file> [options]

Options:
  --model <name>        指定模型
  --delay <ms>          延迟间隔(毫秒)
  --help                显示此帮助
`);
}

function showHistoryHelp() {
  console.log(`
Usage: node run-skill.js history [options]

Options:
  --limit <n>           限制数量 (默认: 10)
  --offset <n>          偏移量
  --all                 显示全部
  --search <query>      搜索对话
  --help                显示此帮助
`);
}

function showServeHelp() {
  console.log(`
Usage: node run-skill.js serve [options]

Options:
  --port <n>            指定端口 (默认: 8020)
  --help                显示此帮助

Environment:
  API_KEY               API密钥 (默认: sk-volcengine)
  USE_MULTI_ACCOUNT     启用多账号模式

Endpoints:
  POST /v1/chat/completions
  GET  /v1/models
  GET  /health
`);
}

function showContinueHelp() {
  console.log(`
Usage: node run-skill.js continue [options]

Options:
  --message <text>      继续消息内容
  --conversation <id>   指定对话ID (必需)
  --model <name>        指定模型
  --help                显示此帮助
`);
}

async function handleChatCommand(commandArgs) {
  const args = parseArgs(commandArgs);
  
  if (args.help) {
    showChatHelp();
    return;
  }

  const options = {
    model: args.model || process.env.DEFAULT_MODEL || 'doubao-seed-2-0-pro-260215',
    conversationId: args.conversation || null,
    stream: args.stream || false,
    temperature: args.temperature ? parseFloat(args.temperature) : undefined,
    maxTokens: args['max-tokens'] ? parseInt(args['max-tokens']) : undefined,
    thinking: args.thinking || false,
  };

  if (args.message) {
    const result = await sendMessage(args.message, options);
    if (args.json) {
      console.log(JSON.stringify(result, null, 2));
    }
  } else if (args.file) {
    const content = readFileSync(args.file, 'utf-8').trim();
    const result = await sendMessage(content, options);
    if (args.json) {
      console.log(JSON.stringify(result, null, 2));
    }
  } else {
    console.error('❌ 请指定 --message 或 --file');
    console.log('💡 使用 --help 查看帮助');
    process.exit(1);
  }
}

async function handleBatchCommand(commandArgs) {
  const args = parseArgs(commandArgs);
  const filePath = commandArgs[0];

  if (!filePath || args.help) {
    showBatchHelp();
    return;
  }

  const options = {
    model: args.model || process.env.DEFAULT_MODEL || 'doubao-seed-2-0-pro-260215',
    delay: args.delay ? parseInt(args.delay) : 2000,
  };

  const content = readFileSync(filePath, 'utf-8');
  const messages = content.split('\n')
    .map(line => line.trim())
    .filter(line => line && !line.startsWith('#'));

  if (messages.length === 0) {
    console.error('❌ 文件为空或没有有效消息');
    process.exit(1);
  }

  await sendBatchMessages(messages, options);
}

async function handleHistoryCommand(commandArgs) {
  const args = parseArgs(commandArgs);
  
  if (args.help) {
    showHistoryHelp();
    return;
  }

  const { VolcengineClient } = await import('./request/volcengine-client.js');
  const client = new VolcengineClient();

  const limit = args.all ? 100 : (args.limit ? parseInt(args.limit) : 10);
  const offset = args.offset ? parseInt(args.offset) : 0;

  if (args.search) {
    console.log(`🔍 搜索对话: "${args.search}"...`);
    const allConvs = await client.getConversations({ limit: 50 });
    const query = args.search.toLowerCase();
    const results = allConvs.items.filter(conv => {
      const title = (conv.title || conv.name || '').toLowerCase();
      return title.includes(query);
    });

    console.log(`\n找到 ${results.length} 个匹配的对话:\n`);
    results.forEach((conv, i) => {
      const date = conv.create_time ? new Date(conv.create_time * 1000).toLocaleString('zh-CN') : 'unknown';
      console.log(`${i + 1}. ${conv.title || conv.name || 'untitled'}`);
      console.log(`   id: ${conv.id}`);
      console.log(`   created: ${date}\n`);
    });
  } else {
    console.log(`📋 获取对话列表 (最多 ${limit} 个)...`);
    const result = await client.getConversations({ limit, offset });

    console.log(`\n找到 ${result.items.length} 个对话 (总共 ${result.total} 个):\n`);
    result.items.forEach((conv, i) => {
      const date = conv.create_time ? new Date(conv.create_time * 1000).toLocaleString('zh-CN') : 'unknown';
      console.log(`${i + 1}. ${conv.title || conv.name || 'untitled'}`);
      console.log(`   id: ${conv.id}`);
      console.log(`   created: ${date}\n`);
    });

    if (result.items.length >= limit && result.total > limit) {
      console.log('💡 还有更多对话，使用 --all 或增加 --limit 查看更多');
    }
  }
}

async function handleShowCommand(commandArgs) {
  const args = parseArgs(commandArgs);
  const conversationId = commandArgs[0] || args.show;

  if (!conversationId) {
    console.error('❌ 请指定对话ID');
    console.log('💡 用法: node run-skill.js show <id>');
    process.exit(1);
  }

  const { VolcengineClient } = await import('./request/volcengine-client.js');
  const client = new VolcengineClient();
  console.log(`📖 获取对话详情: ${conversationId}...`);
  const conv = await client.getConversation(conversationId);
  
  console.log('\n━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━');
  console.log(`标题: ${conv.title || conv.name || 'untitled'}`);
  console.log(`ID: ${conv.id || conversationId}`);
  console.log('━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━\n');
  
  if (conv.messages && Array.isArray(conv.messages)) {
    conv.messages.forEach((m, i) => {
      const role = m.role === 'user' ? 'user' : 'assistant';
      console.log(`\n[${role.toUpperCase()}]:`);
      console.log(m.content || m.text || m.message || '');
    });
  } else {
    console.log(JSON.stringify(conv, null, 2));
  }
}

async function handleDeleteCommand(commandArgs) {
  const args = parseArgs(commandArgs);
  const conversationId = commandArgs[0] || args.delete;

  if (!conversationId) {
    console.error('❌ 请指定对话ID');
    console.log('💡 用法: node run-skill.js delete <id>');
    process.exit(1);
  }

  const { VolcengineClient } = await import('./request/volcengine-client.js');
  const client = new VolcengineClient();
  console.log(`🗑️  删除对话: ${conversationId}...`);
  await client.deleteConversation(conversationId);
  console.log('✅ 对话已删除');
}

async function handleRenameCommand(commandArgs) {
  const conversationId = commandArgs[0];
  const newTitle = commandArgs[1];

  if (!conversationId || !newTitle) {
    console.error('❌ 请指定对话ID和新标题');
    console.log('💡 用法: node run-skill.js rename <id> <title>');
    process.exit(1);
  }

  const { VolcengineClient } = await import('./request/volcengine-client.js');
  const client = new VolcengineClient();
  console.log(`✏️  重命名对话: ${conversationId} -> "${newTitle}"...`);
  
  // Note: Rename API may not be available, this is a placeholder
  console.log('⚠️  重命名功能需要API支持，当前为占位实现');
}

async function handleClearCommand() {
  console.log('🗑️  清空所有对话历史...');
  const { VolcengineClient } = await import('./request/volcengine-client.js');
  const client = new VolcengineClient();
  
  const result = await client.getConversations({ limit: 100 });
  console.log(`找到 ${result.items.length} 个对话，准备删除...`);
  
  let deleted = 0;
  for (const conv of result.items) {
    try {
      await client.deleteConversation(conv.id);
      deleted++;
      console.log(`  ✅ 已删除: ${conv.id}`);
    } catch (e) {
      console.log(`  ❌ 删除失败: ${conv.id} - ${e.message}`);
    }
  }
  
  console.log(`\n✅ 完成: 删除了 ${deleted}/${result.items.length} 个对话`);
}

async function handleContinueCommand(commandArgs) {
  const args = parseArgs(commandArgs);
  
  if (args.help) {
    showContinueHelp();
    return;
  }

  const conversationId = args.conversation;
  const message = args.message;

  if (!conversationId) {
    console.error('❌ 请指定 --conversation <id>');
    process.exit(1);
  }

  if (!message) {
    console.error('❌ 请指定 --message <text>');
    process.exit(1);
  }

  const options = {
    model: args.model || process.env.DEFAULT_MODEL || 'doubao-seed-2-0-pro-260215',
    conversationId: conversationId,
  };

  await sendMessage(message, options);
}

async function handleModelsCommand() {
  const { VolcengineClient } = await import('./request/volcengine-client.js');
  const client = new VolcengineClient();
  const models = await client.getModels();
  
  console.log(`🤖 可用模型 (${models.length} 个):\n`);
  models.forEach((model, i) => {
    console.log(`${i + 1}. ${model.slug}`);
    if (model.title) console.log(`   名称: ${model.title}`);
    if (model.description) console.log(`   描述: ${model.description}`);
    if (model.max_tokens) console.log(`   最大Tokens: ${model.max_tokens}`);
    console.log('');
  });
}

async function handleAccountCommand(commandArgs) {
  const args = parseArgs(commandArgs);
  const { MultiAccountManager } = await import('./browser/multi-account-manager.js');
  const manager = new MultiAccountManager('volcengine');

  // Account management subcommands
  if (args['add-account'] !== undefined) {
    const name = typeof args['add-account'] === 'string' ? args['add-account'] : undefined;
    await manager.addAccount({ name });
    return;
  }

  if (args['list-accounts']) {
    manager.listAccounts();
    return;
  }

  if (args['remove-account']) {
    manager.removeAccount(args['remove-account']);
    return;
  }

  if (args['enable-account']) {
    manager.setAccountEnabled(args['enable-account'], true);
    return;
  }

  if (args['disable-account']) {
    manager.setAccountEnabled(args['disable-account'], false);
    return;
  }

  if (args['set-weight']) {
    const accountId = args['set-weight'];
    const weightIdx = commandArgs.indexOf('--set-weight') + 2;
    const weight = weightIdx < commandArgs.length ? parseInt(commandArgs[weightIdx]) : NaN;
    
    if (isNaN(weight) || weight < 1) {
      console.error('❌ 权重必须是大于0的整数');
      process.exit(1);
    }
    
    manager.setAccountWeight(accountId, weight);
    return;
  }

  if (args['set-strategy']) {
    manager.setStrategy(args['set-strategy']);
    return;
  }

  if (args['validate-accounts']) {
    await manager.validateAllAccounts();
    return;
  }

  if (args['account-stats']) {
    const stats = manager.getStats();
    
    console.log('\n━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━');
    console.log('账号统计');
    console.log('━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━');
    console.log(`总账号数: ${stats.total}`);
    console.log(`启用账号: ${stats.enabled}`);
    console.log(`有效账号: ${stats.active}`);
    console.log(`失效账号: ${stats.expired}`);
    console.log(`总请求数: ${stats.totalRequests}`);
    console.log(`负载均衡策略: ${stats.strategy}`);
    console.log('');
    console.log('账号详情:');
    stats.accounts.forEach((acc, i) => {
      const status = acc.enabled ?
        (acc.status === 'active' ? '✅' : '❌') : '⏸️';
      console.log(`  ${i + 1}. ${status} ${acc.name}`);
      console.log(`     请求数: ${acc.requestCount}`);
      console.log(`     权重: ${acc.weight}`);
      console.log(`     最后使用: ${acc.lastUsed}`);
    });
    console.log('');
    return;
  }

  // Default: show account info
  const { VolcengineClient } = await import('./request/volcengine-client.js');
  const client = new VolcengineClient();
  const info = await client.getAccountInfo();
  
  console.log('\n━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━');
  console.log('账户信息');
  console.log('━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━');
  console.log(`用户: ${info.user}`);
  console.log(`Cookies: ${info.cookieCount}`);
  console.log('');
}

async function handleLoginCommand(commandArgs) {
  const args = parseArgs(commandArgs);
  
  console.log('🔐 开始登录流程...');
  const auth = await ensureVolcengineSession({ 
    forceRefresh: !!args.force, 
    headed: !!args.headed 
  });
  console.log(`\n✅ 登录成功: ${auth.user || 'unknown'}`);
}

async function handleValidateCommand() {
  const auth = loadVolcengineSession();
  
  if (!auth) {
    console.log('❌ 未找到有效session，请先登录');
    console.log('💡 运行: node run-skill.js login');
    process.exit(1);
  }
  
  console.log('✅ Session有效');
  console.log(`  用户: ${auth.user || 'unknown'}`);
  console.log(`  Cookie数量: ${auth.cookies?.length || 0}`);
  console.log(`  Session文件: ${auth.sessionFile}`);
}

async function handleServeCommand(commandArgs) {
  const args = parseArgs(commandArgs);
  
  if (args.help) {
    showServeHelp();
    return;
  }

  const port = args.port || process.env.PORT || 8020;
  
  // Set environment variables for the server
  process.env.PORT = port.toString();
  if (!process.env.API_KEY) {
    process.env.API_KEY = 'sk-volcengine';
  }

  console.log('🚀 启动OpenAI兼容服务器...\n');
  
  // Import and start the server
  const { startServer } = await import('./server/openai-compatible-server.js');
  await startServer();
}

async function main() {
  const argv = process.argv.slice(2);
  
  // Handle legacy mode (--flags) and new mode (command --flags)
  const firstArg = argv[0];
  
  // Check if first arg is a command or flag
  if (!firstArg || firstArg.startsWith('--') || firstArg === 'help' || firstArg === '-h') {
    // Legacy flag-based mode or help
    const args = parseArgs(argv);
    
    if (args.help || Object.keys(args).length === 0) {
      showHelp();
      return;
    }

    try {
      // Legacy --login support
      if (args.login || args.force) {
        await handleLoginCommand(argv);
        return;
      }

      // Legacy --validate support
      if (args.validate) {
        await handleValidateCommand();
        return;
      }

      // Legacy --account support
      if (args.account) {
        await handleAccountCommand([]);
        return;
      }

      // Legacy --list support
      if (args.list || args['list-all']) {
        await handleHistoryCommand(argv);
        return;
      }

      // Legacy --show support
      if (args.show) {
        await handleShowCommand([args.show]);
        return;
      }

      // Legacy --delete support
      if (args.delete) {
        await handleDeleteCommand([args.delete]);
        return;
      }

      // Legacy --models support
      if (args.models) {
        await handleModelsCommand();
        return;
      }

      // Legacy multi-account support
      if (args['add-account']) {
        const { MultiAccountManager } = await import('./browser/multi-account-manager.js');
        const manager = new MultiAccountManager('volcengine');
        const name = typeof args['add-account'] === 'string' ? args['add-account'] : undefined;
        await manager.addAccount({ name });
        return;
      }

      if (args['list-accounts']) {
        const { MultiAccountManager } = await import('./browser/multi-account-manager.js');
        const manager = new MultiAccountManager('volcengine');
        manager.listAccounts();
        return;
      }

      // Legacy message sending (backward compatible)
      const options = {
        model: args.model || process.env.DEFAULT_MODEL || 'doubao-seed-2-0-pro-260215',
      };

      if (args.message) {
        await sendMessage(args.message, options);
      } else if (args.file) {
        const content = readFileSync(args.file, 'utf-8').trim();
        await sendMessage(content, options);
      } else if (args.batch) {
        const content = readFileSync(args.batch, 'utf-8');
        const messages = content.split('\n')
          .map(line => line.trim())
          .filter(line => line && !line.startsWith('#'));
        await sendBatchMessages(messages, options);
      } else {
        console.error('❌ 请指定 --message, --file, --batch 或使用子命令');
        console.log('💡 运行 --help 查看使用说明');
        process.exit(1);
      }
    } catch (error) {
      console.error(`\n❌ 失败: ${error.message}\n`);
      if (error.message.includes('Authentication failed') || error.message.includes('Cookie') || error.message.includes('Session expired') || error.message.includes('login')) {
        console.log('💡 请运行: node run-skill.js login --force');
      }
      process.exit(1);
    }
    
    return;
  }

  // New subcommand-based mode
  const command = firstArg;
  const commandArgs = argv.slice(1);

  try {
    switch (command) {
      case 'chat':
        await handleChatCommand(commandArgs);
        break;

      case 'batch':
        await handleBatchCommand(commandArgs);
        break;

      case 'history':
        await handleHistoryCommand(commandArgs);
        break;

      case 'show':
        await handleShowCommand(commandArgs);
        break;

      case 'delete':
        await handleDeleteCommand(commandArgs);
        break;

      case 'rename':
        await handleRenameCommand(commandArgs);
        break;

      case 'clear':
        await handleClearCommand();
        break;

      case 'continue':
        await handleContinueCommand(commandArgs);
        break;

      case 'models':
        await handleModelsCommand();
        break;

      case 'account':
        await handleAccountCommand(commandArgs);
        break;

      case 'login':
        await handleLoginCommand(commandArgs);
        break;

      case 'validate':
        await handleValidateCommand();
        break;

      case 'serve':
        await handleServeCommand(commandArgs);
        break;

      default:
        console.error(`❌ 未知命令: ${command}`);
        console.log('💡 运行 --help 查看可用命令');
        process.exit(1);
    }
  } catch (error) {
    console.error(`\n❌ 失败: ${error.message}\n`);
    if (error.message.includes('Authentication failed') || error.message.includes('Cookie') || error.message.includes('Session expired') || error.message.includes('login')) {
      console.log('💡 请运行: node run-skill.js login --force');
    }
    process.exit(1);
  }
}

main();
