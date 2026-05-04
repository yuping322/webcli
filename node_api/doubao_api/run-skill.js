#!/usr/bin/env node

import { readFileSync } from 'fs';
import { ensureDoubaoSession, loadDoubaoSession } from './request/ensure-session.js';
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
Doubao API CLI - 完整的命令行工具

用法:
  node run-skill.js <command> [options]

命令:
  chat <message>       发送聊天消息
    --model <name>       指定模型 (doubao-default, doubao-pro, doubao-1.5)
    --conversation <id>  继续已有对话
    --temperature <v>    设置温度参数
    --max-tokens <n>     设置最大 tokens
    --stream             启用流式输出
    --no-stream          禁用流式输出
    --thinking           启用思考模式
    --json               以 JSON 格式输出

  batch <file>         批量发送消息（每行一条）
    --model <name>       指定模型
    --delay <ms>         设置消息间延迟（默认 2000ms）

  history              查看对话历史
    --limit <n>          限制返回数量
    --all                列出所有对话
    --search <query>     搜索对话
    --offset <n>         设置偏移量

  show <id>            显示特定对话详情

  delete <id>          删除特定对话

  rename <id> <title>  重命名对话

  clear                清除所有对话历史

  continue             继续对话
    --message <text>     要发送的消息
    --conversation <id>  指定对话 ID

  models               列出所有可用模型

  account              显示账户信息

  serve                启动 OpenAI 兼容 HTTP 服务器
    --port <n>           指定端口（默认 8010）

  login                登录到 Doubao
    --force              强制重新登录
    --headed             使用有头模式

  validate             验证 session 是否有效

通用选项:
  --help, -h           显示帮助信息

示例:
  # 登录
  node run-skill.js login

  # 发送消息
  node run-skill.js chat "解释一下量子计算"
  node run-skill.js chat "写个快速排序" --model doubao-pro

  # 批量发送
  node run-skill.js batch questions.txt --delay 1000

  # 管理对话
  node run-skill.js history --limit 5
  node run-skill.js show conv-abc123
  node run-skill.js delete conv-abc123
  node run-skill.js rename conv-abc123 "新标题"

  # 继续对话
  node run-skill.js continue --conversation conv-abc123 --message "继续"

  # 启动服务器
  node run-skill.js serve --port 8080
`);
}

function showLegacyHelp() {
  console.log(`
Doubao API Skill - 程序化提交问题到 Doubao

用法:
  node run-skill.js [选项]

选项:
  --login              打开浏览器进行登录
  --force              强制重新登录（即使 session 有效）
  --headed             使用有头模式（显示浏览器窗口）

  --message <text>     发送单条消息
  --file <path>        从文件读取消息内容
  --batch <path>       批量发送消息（每行一条）

  --model <name>       指定模型 (doubao-default, doubao-pro 等)
  --conversation <id>  继续已有对话

  --validate           验证 session 是否有效
  --list               列出最近的对话
  --list-all           列出所有对话
  --show <id>          显示特定对话的详细内容
  --delete <id>        删除特定对话
  --models             列出可用模型
  --account            显示账户信息

  --add-account [name]     添加多账号
  --list-accounts          列出所有账号
  --remove-account <id>    删除账号
  --enable-account <id>    启用账号
  --disable-account <id>   禁用账号
  --set-weight <id> <val>  设置账号权重
  --set-strategy <name>    设置负载均衡策略
  --validate-accounts      验证所有账号
  --account-stats          查看账号统计

  --help               显示此帮助信息

示例:
  # 首次登录
  node run-skill.js --login

  # 发送单条消息
  node run-skill.js --message "解释一下 JavaScript 的闭包"

  # 从文件读取消息
  node run-skill.js --file prompt.txt

  # 批量发送
  node run-skill.js --batch questions.txt

  # 验证 session
  node run-skill.js --validate

  # 列出对话
  node run-skill.js --list

  # 列出可用模型
  node run-skill.js --models

  # 多账号管理
  node run-skill.js --add-account "账号2"
  node run-skill.js --list-accounts
`);
}

// Detect if using legacy flag-based commands (for backward compatibility)
function isLegacyCommand(argv) {
  if (argv.length === 0) return false;
  const firstArg = argv[0];
  const legacyFlags = ['--login', '--force', '--message', '--file', '--batch', '--validate', 
                       '--list', '--list-all', '--show', '--delete', '--models', '--account',
                       '--add-account', '--list-accounts', '--remove-account', '--enable-account',
                       '--disable-account', '--set-weight', '--set-strategy', '--validate-accounts',
                       '--account-stats', '--help', '-h'];
  return legacyFlags.some(flag => firstArg === flag || firstArg.startsWith(flag));
}

// Parse command and arguments for new subcommand structure
function parseCommand(argv) {
  if (argv.length === 0) return { command: null, args: {} };
  
  const command = argv[0];
  const remainingArgs = argv.slice(1);
  const args = parseArgs(remainingArgs);
  
  // Handle positional arguments based on command
  if (command === 'chat' && remainingArgs.length > 0 && !remainingArgs[0].startsWith('--')) {
    args.message = remainingArgs[0];
  }
  if (command === 'batch' && remainingArgs.length > 0 && !remainingArgs[0].startsWith('--')) {
    args.file = remainingArgs[0];
  }
  if (command === 'show' && remainingArgs.length > 0 && !remainingArgs[0].startsWith('--')) {
    args.id = remainingArgs[0];
  }
  if (command === 'delete' && remainingArgs.length > 0 && !remainingArgs[0].startsWith('--')) {
    args.id = remainingArgs[0];
  }
  if (command === 'rename' && remainingArgs.length > 1) {
    args.id = remainingArgs[0];
    args.title = remainingArgs.slice(1).join(' ');
  }
  
  return { command, args };
}

async function handleChat(args) {
  const options = {
    model: args.model || process.env.DEFAULT_MODEL || 'doubao-default',
    conversationId: args.conversation || null,
    temperature: args.temperature ? parseFloat(args.temperature) : undefined,
    maxTokens: args['max-tokens'] ? parseInt(args['max-tokens'], 10) : undefined,
    stream: args.stream || false,
    thinking: args.thinking || false,
    json: args.json || false
  };

  let message = args.message;
  if (!message && args.file) {
    message = readFileSync(args.file, 'utf-8').trim();
  }

  if (!message) {
    console.error('❌ 请提供消息内容或使用 --file 指定文件');
    process.exit(1);
  }

  const response = await sendMessage(message, options);
  
  if (options.json) {
    console.log(JSON.stringify(response, null, 2));
  }
  
  return response;
}

async function handleBatch(args) {
  const filePath = args.file || args._positional?.[0];
  if (!filePath) {
    console.error('❌ 请指定批量消息文件路径');
    process.exit(1);
  }

  const content = readFileSync(filePath, 'utf-8');
  const messages = content.split('\n')
    .map(line => line.trim())
    .filter(line => line && !line.startsWith('#'));

  const options = {
    model: args.model || process.env.DEFAULT_MODEL || 'doubao-default',
    delay: args.delay ? parseInt(args.delay, 10) : 2000
  };

  return await sendBatchMessages(messages, options);
}

async function handleHistory(args) {
  const { DoubaoClient } = await import('./request/doubao-client.js');
  const client = new DoubaoClient();

  const limit = args.all ? 100 : (args.limit ? parseInt(args.limit, 10) : 20);
  const offset = args.offset ? parseInt(args.offset, 10) : 0;

  console.log('📋 获取对话列表...');
  const result = await client.getConversations({ limit, offset });

  console.log('');
  console.log(`找到 ${result.items.length} 个对话:`);
  console.log('');

  result.items.forEach((conv, i) => {
    console.log(`${i + 1}. ${conv.title || conv.name || 'Untitled'}`);
    console.log(`   ID: ${conv.id || conv.chat_id}`);
    if (conv.create_time) {
      console.log(`   创建: ${new Date(conv.create_time * 1000).toLocaleString('zh-CN')}`);
    }
    console.log('');
  });

  return result;
}

async function handleShow(args) {
  const id = args.id || args.show;
  if (!id) {
    console.error('❌ 请指定对话 ID');
    process.exit(1);
  }

  const { DoubaoClient } = await import('./request/doubao-client.js');
  const client = new DoubaoClient();

  console.log(`📖 获取对话详情: ${id}...`);
  const conv = await client.getConversation(id);

  console.log('');
  console.log('━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━');
  console.log(`标题: ${conv.title || conv.name || 'Untitled'}`);
  console.log(`ID: ${conv.id || conv.chat_id}`);
  console.log('━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━');
  console.log('');
  console.log(JSON.stringify(conv, null, 2));

  return conv;
}

async function handleDelete(args) {
  const id = args.id || args.delete;
  if (!id) {
    console.error('❌ 请指定对话 ID');
    process.exit(1);
  }

  const { DoubaoClient } = await import('./request/doubao-client.js');
  const client = new DoubaoClient();

  console.log(`🗑️  删除对话: ${id}...`);
  await client.deleteConversation(id);

  console.log('✅ 对话已删除');
}

async function handleRename(args) {
  const id = args.id;
  const title = args.title;
  
  if (!id || !title) {
    console.error('❌ 用法: rename <id> <title>');
    process.exit(1);
  }

  const { DoubaoClient } = await import('./request/doubao-client.js');
  const client = new DoubaoClient();

  console.log(`✏️  重命名对话 ${id} 为 "${title}"...`);
  await client.renameConversation(id, title);

  console.log('✅ 对话已重命名');
}

async function handleClear() {
  const { DoubaoClient } = await import('./request/doubao-client.js');
  const client = new DoubaoClient();

  console.log('🧹 清除所有对话历史...');
  await client.clearAllConversations();

  console.log('✅ 所有对话历史已清除');
}

async function handleContinue(args) {
  const message = args.message;
  const conversationId = args.conversation;

  if (!message) {
    console.error('❌ 请使用 --message 指定要发送的消息');
    process.exit(1);
  }

  if (!conversationId) {
    console.error('❌ 请使用 --conversation 指定对话 ID');
    process.exit(1);
  }

  const options = {
    model: args.model || process.env.DEFAULT_MODEL || 'doubao-default',
    conversationId: conversationId,
    stream: false
  };

  return await sendMessage(message, options);
}

async function handleModels() {
  const { DoubaoClient } = await import('./request/doubao-client.js');
  const client = new DoubaoClient();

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

  return models;
}

async function handleAccount() {
  const { DoubaoClient } = await import('./request/doubao-client.js');
  const client = new DoubaoClient();

  console.log('👤 获取账户信息...');
  const account = await client.getAccountInfo();

  console.log('');
  console.log('━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━');
  console.log('账户信息');
  console.log('━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━');
  console.log(`用户: ${account.user}`);
  console.log(`Cookies: ${account.cookies} 个`);
  console.log('');

  return account;
}

async function handleLogin(args) {
  console.log('🔐 开始登录流程...');
  console.log('');

  const auth = await ensureDoubaoSession({ forceRefresh: !!args.force });
  console.log(`✅ 登录完成！用户: ${auth.user || 'doubao'}`);
}

async function handleValidate() {
  const auth = loadDoubaoSession();
  if (!auth) {
    console.log('❌ Session 不存在');
    console.log('💡 请运行: node run-skill.js login');
    process.exit(1);
  }
  console.log(`🍪 Session 文件: ${auth.sessionFile}`);
  console.log(`👤 用户: ${auth.user || 'unknown'}`);
  console.log(`📊 Cookies: ${auth.cookies?.length || 0} 个`);
  console.log('✅ Session 有效');
}

async function handleServe(args) {
  const port = args.port ? parseInt(args.port, 10) : 8010;
  
  // Import and start the server
  const { startServer } = await import('./server/openai-compatible-server.js');
  
  // Override port via environment variable
  process.env.PORT = port.toString();
  
  await startServer();
}

async function handleLegacyCommands(args) {
  // Legacy --login / --force
  if (args.login || args.force) {
    await handleLogin(args);
    return;
  }

  // Legacy --validate
  if (args.validate) {
    await handleValidate();
    return;
  }

  // Legacy --list / --list-all (maps to history)
  if (args.list || args['list-all']) {
    args.all = args['list-all'];
    await handleHistory(args);
    return;
  }

  // Legacy --show <id>
  if (args.show) {
    await handleShow(args);
    return;
  }

  // Legacy --delete <id>
  if (args.delete) {
    await handleDelete(args);
    return;
  }

  // Legacy --models
  if (args.models) {
    await handleModels();
    return;
  }

  // Legacy --account
  if (args.account) {
    await handleAccount();
    return;
  }

  // Multi-account commands
  const multiAccountFlags = ['add-account', 'list-accounts', 'remove-account', 'enable-account',
    'disable-account', 'set-weight', 'set-strategy', 'validate-accounts', 'account-stats'];
  const hasMultiAccountFlag = multiAccountFlags.some(f => args[f] !== undefined);
  
  let manager;
  if (hasMultiAccountFlag) {
    const { MultiAccountManager } = await import('./browser/multi-account-manager.js');
    manager = new MultiAccountManager();
  }

  if (args['add-account']) {
    const name = typeof args['add-account'] === 'string' ? args['add-account'] : undefined;
    console.log('👤 添加新账号...');
    const account = await manager.addAccount({ name });
    console.log(`✅ 账号已添加: ${account.name} (${account.id})`);
    return;
  }

  if (args['list-accounts']) {
    console.log('📋 账号列表:');
    console.log('');
    const stats = manager.getStats();
    console.log(`共 ${stats.total} 个账号, ${stats.active} 个活跃, ${stats.expired} 个过期`);
    console.log(`策略: ${stats.strategy}`);
    console.log('');
    stats.accounts.forEach((a, i) => {
      const icon = a.enabled ? '✅' : '⏸️';
      console.log(`${i + 1}. ${icon} ${a.name} (${a.id})`);
      console.log(`   状态: ${a.status} | 权重: ${a.weight} | 请求数: ${a.requestCount}`);
      console.log(`   最后使用: ${a.lastUsed}`);
      console.log('');
    });
    return;
  }

  if (args['remove-account']) {
    manager.removeAccount(args['remove-account']);
    console.log(`✅ 账号已删除: ${args['remove-account']}`);
    return;
  }

  if (args['enable-account']) {
    manager.setAccountEnabled(args['enable-account'], true);
    console.log(`✅ 账号已启用: ${args['enable-account']}`);
    return;
  }

  if (args['disable-account']) {
    manager.setAccountEnabled(args['disable-account'], false);
    console.log(`⏸️ 账号已禁用: ${args['disable-account']}`);
    return;
  }

  if (args['set-weight']) {
    const parts = args['set-weight'].split(' ');
    const id = parts[0];
    const weight = parseInt(parts[1] || '1', 10);
    manager.setAccountWeight(id, weight);
    console.log(`✅ 账号权重已设置: ${id} = ${weight}`);
    return;
  }

  if (args['set-strategy']) {
    manager.setStrategy(args['set-strategy']);
    console.log(`✅ 负载均衡策略已设置为: ${args['set-strategy']}`);
    return;
  }

  if (args['validate-accounts']) {
    console.log('🔍 验证所有账号...');
    await manager.validateAllAccounts();
    const stats = manager.getStats();
    console.log(`✅ ${stats.active} 个活跃, ${stats.expired} 个过期`);
    return;
  }

  if (args['account-stats']) {
    const stats = manager.getStats();
    console.log('📊 账号统计:');
    console.log('');
    console.log(`总计: ${stats.total}`);
    console.log(`已启用: ${stats.enabled}`);
    console.log(`活跃: ${stats.active}`);
    console.log(`过期: ${stats.expired}`);
    console.log(`总请求数: ${stats.totalRequests}`);
    console.log(`策略: ${stats.strategy}`);
    return;
  }

  // Legacy message sending
  const options = {
    model: args.model || process.env.DEFAULT_MODEL || 'doubao-default',
    conversationId: args.conversation || null,
    stream: false
  };

  if (args.message) {
    await sendMessage(args.message, options);
    return;
  } else if (args.file) {
    const content = readFileSync(args.file, 'utf-8').trim();
    await sendMessage(content, options);
    return;
  } else if (args.batch) {
    const content = readFileSync(args.batch, 'utf-8');
    const messages = content.split('\n')
      .map(line => line.trim())
      .filter(line => line && !line.startsWith('#'));

    await sendBatchMessages(messages, options);
    return;
  } else {
    console.error('❌ 请指定 --message, --file 或 --batch');
    console.log('💡 运行 --help 查看使用说明');
    process.exit(1);
  }
}

async function main() {
  const argv = process.argv.slice(2);
  
  // Check for legacy command style
  if (isLegacyCommand(argv)) {
    const args = parseArgs(argv);
    
    if (args.help || argv.length === 0) {
      showLegacyHelp();
      return;
    }
    
    try {
      await handleLegacyCommands(args);
      return;
    } catch (error) {
      console.error('');
      console.error('❌ 执行失败:', error.message);
      console.error('');

      if (error.message.includes('Authentication failed') || error.message.includes('Cookie')) {
        console.log('💡 请运行: node run-skill.js login');
      }

      process.exit(1);
    }
  }

  // New subcommand style
  const { command, args } = parseCommand(argv);

  if (!command || args.help || args.h) {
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
        await handleAccount();
        break;
      case 'serve':
        await handleServe(args);
        break;
      case 'login':
        await handleLogin(args);
        break;
      case 'validate':
        await handleValidate();
        break;
      default:
        console.error(`❌ 未知命令: ${command}`);
        console.log('💡 运行 --help 查看可用命令');
        process.exit(1);
    }
  } catch (error) {
    console.error('');
    console.error('❌ 执行失败:', error.message);
    console.error('');

    if (error.message.includes('Authentication failed') || error.message.includes('Cookie')) {
      console.log('💡 请运行: node run-skill.js login');
    }

    process.exit(1);
  }
}

main();
