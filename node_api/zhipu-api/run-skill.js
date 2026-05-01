#!/usr/bin/env node

import { readFileSync, existsSync } from 'fs';
import { ensureZhipuSession } from './request/ensure-session.js';
import { sendMessage, sendBatchMessages } from './request/message-sender.js';
import { createClient } from './request/client.js';

function parseArgs(argv) {
  const args = {
    subcommand: '',
    positional: []
  };
  
  for (let i = 0; i < argv.length; i++) {
    const arg = argv[i];
    if (arg.startsWith('--')) {
      const kebab = arg.slice(2);
      const key = kebab.replace(/-([a-z])/g, (_, c) => c.toUpperCase());
      const value = argv[i + 1];
      if (value && !value.startsWith('--')) {
        args[key] = value;
        i++;
      } else {
        args[key] = true;
      }
    } else if (!arg.startsWith('-')) {
      args.positional.push(arg);
    }
  }
  
  if (args.positional.length > 0) {
    args.subcommand = args.positional[0];
    args.id = args.positional[1] || '';
  }
  
  return args;
}

function showHelp() {
  console.log(`
ZhipuAI CLI - 智谱AI命令行工具

用法:
  node run-skill.js <子命令> [选项]

子命令:

  # 消息类
  chat --message "..." [--model <name>] [--conversation <id>] [--temperature <v>] [--max-tokens <n>] [--stream|--no-stream]
  chat --file <path> [--model ...]
  batch <file> [--model ...] [--delay <ms>]

  # 对话历史
  history [--limit <n>] [--all] [--search <query>] [--offset <n>]
  show <id>
  delete <id>
  rename <id> <title>
  clear

  # 继续对话（便捷）
  continue --message "..." | --conversation <id> --message "..."

  # 模型
  models

  # 账户
  account

  # 服务
  serve [--port <n>]

  # 通用
  login [--force]
  validate
  help

通用选项:
  --help                   显示此帮助信息
  --model <name>           指定模型 (glm-5.1, glm-5, glm-4.7, glm-4.5-air, glm-4.7-flash 等)
  --temperature <v>        设置温度参数 (0-2, 默认 1.0)
  --max-tokens <n>         设置最大 tokens (默认 1024)
  --thinking               启用思考过程
  --json                   以 JSON 格式输出

示例:
  # 登录
  node run-skill.js login
  node run-skill.js login --force

  # 发送单条消息
  node run-skill.js chat --message "解释一下 JavaScript 的闭包"

  # 从文件读取消息
  node run-skill.js chat --file prompt.txt

  # 指定模型发送
  node run-skill.js chat --message "写一个快速排序算法" --model glm-5.1

  # 批量发送
  node run-skill.js batch questions.txt --model glm-5 --delay 3000

  # 查看历史
  node run-skill.js history --limit 10

  # 列出模型
  node run-skill.js models

  # 查看账户
  node run-skill.js account

  # 启动服务
  node run-skill.js serve --port 3000

多账号管理:
  node run-skill.js account --add [name]
  node run-skill.js account --list-accounts
  node run-skill.js account --remove <id>
  node run-skill.js account --enable <id>
  node run-skill.js account --disable <id>
  node run-skill.js account --set-weight <id> <weight>
  node run-skill.js account --set-strategy <strategy>
  node run-skill.js account --validate-all
  node run-skill.js account --stats
`);
}

// Subcommand handlers

async function handleLogin(args) {
  console.log('🔐 开始登录流程...');
  console.log('');

  await ensureZhipuSession({ forceRefresh: !!args.force });

  console.log('');
  console.log('✅ 登录完成！现在可以发送消息了');
}

async function handleValidate() {
  try {
    const auth = await ensureZhipuSession();
    if (auth.cookies && auth.cookies.length > 0) {
      console.log('✅ Session 有效');
      console.log('');
      console.log(`  用户: ${auth.user || 'unknown'}`);
      console.log(`  Cookie 数量: ${auth.cookies.length}`);
      console.log(`  Session 文件: ${auth.sessionFile}`);
    } else {
      console.log('❌ Session 无效（无 cookies）');
      console.log('💡 请运行: node run-skill.js login');
      process.exit(1);
    }
  } catch {
    console.log('❌ 认证已失效');
    console.log('💡 请运行: node run-skill.js login');
    process.exit(1);
  }
}

async function handleChat(args) {
  const options = {
    model: args.model || process.env.DEFAULT_MODEL || 'glm-5.1',
    temperature: args.temperature ? parseFloat(args.temperature) : 1.0,
    max_tokens: args.maxTokens ? parseInt(args.maxTokens) : 1024,
    thinking: args.thinking || null,
    stream: args.stream !== 'false',
  };

  let message = args.message;
  
  if (args.file) {
    if (!existsSync(args.file)) {
      console.error(`❌ 文件不存在: ${args.file}`);
      process.exit(1);
    }
    message = readFileSync(args.file, 'utf-8').trim();
  }

  if (!message) {
    console.error('❌ 请指定 --message 或 --file');
    console.log('💡 运行 --help 查看使用说明');
    process.exit(1);
  }

  await sendMessage(message, options);
}

async function handleBatch(args) {
  const batchFile = args.positional[1] || args.batch;
  
  if (!batchFile) {
    console.error('❌ 请指定批量文件路径');
    console.log('💡 用法: node run-skill.js batch <file> [--model ...] [--delay <ms>]');
    process.exit(1);
  }

  if (!existsSync(batchFile)) {
    console.error(`❌ 文件不存在: ${batchFile}`);
    process.exit(1);
  }

  const content = readFileSync(batchFile, 'utf-8');
  const messages = content.split('\n')
    .map(line => line.trim())
    .filter(line => line && !line.startsWith('#'));

  if (messages.length === 0) {
    console.error('❌ 批量文件为空或没有有效消息');
    process.exit(1);
  }

  console.log(`📦 批量发送 ${messages.length} 条消息...`);
  console.log('');

  const options = {
    model: args.model || process.env.DEFAULT_MODEL || 'glm-5.1',
    temperature: args.temperature ? parseFloat(args.temperature) : 1.0,
    max_tokens: args.maxTokens ? parseInt(args.maxTokens) : 1024,
    thinking: args.thinking || null,
    delay: args.delay ? parseInt(args.delay) : 2000,
  };

  await sendBatchMessages(messages, options);
}

async function handleHistory(args) {
  const limit = args.limit ? parseInt(args.limit) : 20;
  const offset = args.offset ? parseInt(args.offset) : 0;
  const search = args.search || null;

  console.log('📋 智谱AI对话历史请前往 https://chatglm.cn/ 查看');
  console.log('');
  console.log('查询参数:');
  console.log(`  limit: ${limit}`);
  console.log(`  offset: ${offset}`);
  if (search) console.log(`  search: ${search}`);
}

async function handleShow(args) {
  const id = args.id || args.positional[1];
  
  if (!id) {
    console.error('❌ 请指定对话ID');
    console.log('💡 用法: node run-skill.js show <id>');
    process.exit(1);
  }

  console.log('⚠️  智谱AI暂不支持远程查看对话详情');
  console.log(`� 请访问 https://chatglm.cn/ 查看对话 ${id}`);
}

async function handleDelete(args) {
  const id = args.id || args.positional[1];
  
  if (!id) {
    console.error('❌ 请指定对话ID');
    console.log('💡 用法: node run-skill.js delete <id>');
    process.exit(1);
  }

  console.log('⚠️  智谱AI暂不支持远程删除对话');
  console.log(`💡 请访问 https://chatglm.cn/ 管理对话 ${id}`);
}

async function handleRename(args) {
  const id = args.id || args.positional[1];
  const title = args.positional[2];
  
  if (!id || !title) {
    console.error('❌ 请指定对话ID和新标题');
    console.log('💡 用法: node run-skill.js rename <id> <title>');
    process.exit(1);
  }

  console.log('⚠️  智谱AI暂不支持远程重命名对话');
  console.log(`💡 请访问 https://chatglm.cn/ 重命名对话 ${id}`);
}

async function handleClear() {
  console.log('⚠️  智谱AI暂不支持批量清除对话');
  console.log('💡 请访问 https://chatglm.cn/ 管理对话');
}

async function handleContinue(args) {
  const message = args.message;
  const conversationId = args.conversation;

  if (!message) {
    console.error('❌ 请指定 --message');
    console.log('💡 用法: node run-skill.js continue --message "..." [--conversation <id>]');
    process.exit(1);
  }

  const options = {
    model: args.model || process.env.DEFAULT_MODEL || 'glm-5.1',
    temperature: args.temperature ? parseFloat(args.temperature) : 1.0,
    max_tokens: args.maxTokens ? parseInt(args.maxTokens) : 1024,
    thinking: args.thinking || null,
  };

  if (conversationId) {
    console.log(`📝 继续对话: ${conversationId}`);
  }

  await sendMessage(message, options);
}

async function handleModels() {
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
  const { MultiAccountManager } = await import('./browser/multi-account-manager.js');
  const manager = new MultiAccountManager();

  // Handle account sub-subcommands
  if (args.add !== undefined || args['add-account']) {
    const name = typeof args.add === 'string' ? args.add : 
                 typeof args['add-account'] === 'string' ? args['add-account'] : undefined;
    await manager.addAccount({ name, headless: !args.headed });
    return;
  }

  if (args.listAccounts || args['list-accounts']) {
    manager.listAccounts();
    return;
  }

  if (args.remove || args['remove-account']) {
    const id = args.remove || args['remove-account'];
    manager.removeAccount(id);
    return;
  }

  if (args.enable || args['enable-account']) {
    const id = args.enable || args['enable-account'];
    manager.setAccountEnabled(id, true);
    return;
  }

  if (args.disable || args['disable-account']) {
    const id = args.disable || args['disable-account'];
    manager.setAccountEnabled(id, false);
    return;
  }

  if (args.setWeight || args['set-weight']) {
    const accountId = args.setWeight || args['set-weight'];
    const weightStr = args.positional[2] || process.argv[process.argv.indexOf('--set-weight') + 2];
    const weight = parseInt(weightStr);

    if (isNaN(weight) || weight < 1) {
      console.error('❌ 权重必须是大于 0 的整数');
      console.log('💡 用法: node run-skill.js account --set-weight <id> <weight>');
      process.exit(1);
    }

    manager.setAccountWeight(accountId, weight);
    return;
  }

  if (args.setStrategy || args['set-strategy']) {
    manager.setStrategy(args.setStrategy || args['set-strategy']);
    return;
  }

  if (args.validateAll || args['validate-accounts']) {
    await manager.validateAllAccounts();
    return;
  }

  if (args.stats || args['account-stats']) {
    const stats = manager.getStats();

    console.log('');
    console.log('━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━');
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
  try {
    const auth = await ensureZhipuSession();
    console.log('');
    console.log('━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━');
    console.log('账户信息');
    console.log('━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━');
    console.log(`提供商: zhipu`);
    console.log(`用户:   ${auth.user || 'unknown'}`);
    console.log(`Cookie 数量: ${auth.cookies?.length || 0}`);
    console.log('');
  } catch {
    console.log('⚠️  无法获取账户信息，请先登录');
    console.log('💡 请运行: node run-skill.js login');
  }
}

async function handleServe(args) {
  const port = args.port || process.env.PORT || 8001;
  
  // Import and start OpenAI-compatible server
  const { startServer } = await import('../openai_proxy/server.js');
  
  // Set provider to zhipu for the proxy
  process.env.PROVIDER = 'zhipu';
  
  console.log('🚀 启动 ZhipuAI OpenAI 兼容服务...');
  console.log(`📡 端口: ${port}`);
  console.log('');
  
  try {
    await startServer();
  } catch (error) {
    console.error('❌ 启动服务失败:', error.message);
    process.exit(1);
  }
}

// Main function

export async function main() {
  const args = parseArgs(process.argv.slice(2));

  if (args.help || args.subcommand === 'help' || (!args.subcommand && Object.keys(args).length <= 2)) {
    showHelp();
    return;
  }

  try {
    switch (args.subcommand) {
      case 'login':
        await handleLogin(args);
        break;
      case 'validate':
        await handleValidate();
        break;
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
      default:
        console.error(`❌ 未知子命令: ${args.subcommand}`);
        console.log('💡 运行 --help 查看使用说明');
        process.exit(1);
    }
  } catch (error) {
    console.error('');
    console.error('❌ 执行失败:', error.message);
    console.error('');

    if (error.message.includes('API Key')) {
      console.log('💡 请设置 ZHIPUAI_API_KEY 环境变量');
    } else if (error.message.includes('Authentication failed') || error.message.includes('session')) {
      console.log('💡 请运行: node run-skill.js login');
    }

    process.exit(1);
  }
}

main();