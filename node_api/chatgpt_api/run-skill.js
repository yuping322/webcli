#!/usr/bin/env node

import minimist from 'minimist';
import { chatCommand, batchCommand, continueCommand } from './commands/chat.js';
import { historyCommand, showCommand, deleteCommand, renameCommand, clearCommand } from './commands/history.js';
import { modelsCommand } from './commands/models.js';
import { accountCommand, accountListCommand, accountAddCommand, accountRemoveCommand, accountEnableCommand, accountDisableCommand, accountSetWeightCommand, accountSetStrategyCommand, accountValidateCommand, accountStatsCommand } from './commands/account.js';
import { serveCommand } from './commands/serve.js';
import { loginCommand, validateCommand, importCookiesCommand } from './commands/login.js';

/**
 * 显示帮助信息
 */
function showHelp() {
  console.log(`
ChatGPT CLI - 完整的 ChatGPT 命令行工具

用法:
  node run-skill.js <command> [options]

命令:
  # 认证登录
  login              登录到 ChatGPT
  validate           验证 session 是否有效

  # 发送消息
  chat               发送单条消息
  batch <file>       批量发送消息
  continue           继续已有对话

  # 对话历史
  history            列出对话历史
  show <id>          显示对话详情
  delete <id>        删除对话
  rename <id> <title> 重命名对话
  clear              清空所有对话

  # 模型
  models             列出可用模型

  # 账户
  account            显示账户信息
  account list       列出所有账号
  account add [name] 添加新账号
  account remove <id> 删除账号
  account enable <id> 启用账号
  account disable <id> 禁用账号
  account set-weight <id> <weight> 设置账号权重
  account set-strategy <strategy> 设置负载均衡策略
  account validate   验证所有账号
  account stats      显示账号统计

  # 服务
  serve              启动 OpenAI 兼容 HTTP 服务器

  # 其他
  import-cookies [name] 手动导入 cookies
  help               显示此帮助信息

选项:
  --message, -m      消息内容
  --file, -f         从文件读取消息
  --model            指定模型 (gpt-4, gpt-3.5-turbo)
  --conversation, -c 继续已有对话
  --temperature      设置温度参数
  --max-tokens       设置最大 tokens
  --stream           启用流式输出
  --no-stream        禁用流式输出
  --delay            批量发送时的延迟 (ms)
  --limit            限制返回数量
  --offset           偏移量
  --search           搜索关键词
  --all              显示所有
  --port             服务器端口 (默认 3000)
  --force            强制重新登录
  --headed           使用有头模式
  --use-browser      使用浏览器模式
  --keep-open        保持浏览器打开
  --json             以 JSON 格式输出

示例:
  # 登录
  node run-skill.js login

  # 发送消息
  node run-skill.js chat -m "解释一下 JavaScript 的闭包"
  node run-skill.js chat -f prompt.txt
  node run-skill.js chat -m "写代码" --model gpt-4

  # 批量发送
  node run-skill.js batch questions.txt --delay 3000

  # 继续对话
  node run-skill.js continue -c conv-abc123 -m "继续"

  # 对话历史
  node run-skill.js history
  node run-skill.js history --all
  node run-skill.js history --search "JavaScript"
  node run-skill.js show conv-abc123
  node run-skill.js delete conv-abc123
  node run-skill.js rename conv-abc123 "新标题"

  # 模型和账户
  node run-skill.js models
  node run-skill.js account

  # 多账号管理
  node run-skill.js account add work-account
  node run-skill.js account list
  node run-skill.js account set-strategy weighted

  # 启动服务器
  node run-skill.js serve --port 3000

  # 旧版兼容 (flag 风格)
  node run-skill.js --login
  node run-skill.js --message "测试" --model gpt-4
`);
}

/**
 * 解析命令行参数
 */
function parseArgs(argv) {
  return minimist(argv, {
    alias: {
      m: 'message',
      f: 'file',
      c: 'conversation',
      h: 'help',
      p: 'port'
    },
    boolean: ['help', 'version', 'force', 'headed', 'use-browser', 'keep-open', 'stream', 'all', 'json'],
    default: {
      stream: true
    }
  });
}

/**
 * 主函数
 */
async function main() {
  const argv = process.argv.slice(2);
  const args = parseArgs(argv);
  const command = args._[0];

  // Show help
  if (args.help || (!command && Object.keys(args).filter(k => !k.startsWith('_')).length === 0)) {
    showHelp();
    return;
  }

  try {
    // Handle subcommand structure
    if (command) {
      switch (command) {
        // Auth commands
        case 'login':
          await loginCommand(args);
          return;

        case 'validate':
          await validateCommand(args);
          return;

        // Message commands
        case 'chat':
          await chatCommand(args);
          return;

        case 'batch':
          await batchCommand(args, args._[1]);
          return;

        case 'continue':
          await continueCommand(args);
          return;

        // History commands
        case 'history':
          await historyCommand(args);
          return;

        case 'show':
          await showCommand(args, args._[1]);
          return;

        case 'delete':
          await deleteCommand(args, args._[1]);
          return;

        case 'rename':
          await renameCommand(args, args._[1], args._[2]);
          return;

        case 'clear':
          await clearCommand(args);
          return;

        // Model commands
        case 'models':
          await modelsCommand(args);
          return;

        // Account commands
        case 'account':
          const subcommand = args._[1];
          switch (subcommand) {
            case 'list':
              await accountListCommand(args);
              break;
            case 'add':
              await accountAddCommand(args, args._[2]);
              break;
            case 'remove':
              await accountRemoveCommand(args, args._[2]);
              break;
            case 'enable':
              await accountEnableCommand(args, args._[2]);
              break;
            case 'disable':
              await accountDisableCommand(args, args._[2]);
              break;
            case 'set-weight':
              await accountSetWeightCommand(args, args._[2], args._[3]);
              break;
            case 'set-strategy':
              await accountSetStrategyCommand(args, args._[2]);
              break;
            case 'validate':
              await accountValidateCommand(args);
              break;
            case 'stats':
              await accountStatsCommand(args);
              break;
            default:
              await accountCommand(args);
          }
          return;

        // Serve command
        case 'serve':
          await serveCommand(args);
          return;

        // Import cookies
        case 'import-cookies':
          await importCookiesCommand(args, args._[1]);
          return;

        case 'help':
          showHelp();
          return;

        default:
          console.error(`❌ 未知命令: ${command}`);
          console.log('💡 运行 "help" 查看可用命令');
          process.exit(1);
      }
    }

    // Legacy flag-based commands (for backward compatibility)
    await handleLegacyCommands(args);

  } catch (error) {
    console.error('');
    console.error('❌ 执行失败:', error.message);
    console.error('');

    if (error.message.includes('Authentication failed') || error.message.includes('认证')) {
      console.log('💡 请运行: node run-skill.js login');
    }

    process.exit(1);
  }
}

/**
 * 处理旧版 flag-based 命令（向后兼容）
 */
async function handleLegacyCommands(args) {
  // Import legacy modules dynamically
  const { ensureChatGPTSession, loadChatGPTSession } = await import('./request/ensure-session.js');
  const { importCookies } = await import('./import-cookies.js');
  const { sendMessage, sendBatchMessages } = await import('./request/message-sender.js');
  const { sendMessageWithBrowser, sendBatchMessagesWithBrowser } = await import('./request/browser-message-sender.js');
  const { ChatGPTClient } = await import('./request/chatgpt-client.js');
  const { MultiAccountManager } = await import('./browser/multi-account-manager.js');
  const { readFileSync } = await import('fs');

  // Login
  if (args.login || args.force) {
    console.log('🔐 开始登录流程...');
    console.log('');
    const auth = await ensureChatGPTSession({ forceRefresh: args.force });
    console.log(`✅ 登录完成！用户: ${auth.user}`);
    return;
  }

  // Validate session
  if (args.validate) {
    const auth = loadChatGPTSession();
    if (!auth) {
      console.log('❌ Session 不存在');
      console.log('💡 请运行: node run-skill.js --login');
      process.exit(1);
    }
    console.log(`🍪 Session 文件: ${auth.sessionFile}`);
    console.log(`👤 用户: ${auth.user}`);
    console.log(`📊 Cookies: ${auth.cookies?.length || 0} 个`);
    console.log('✅ Session 有效');
    return;
  }

  // Import cookies
  if (args['import-cookies']) {
    const accountName = args['import-cookies'];
    await importCookies(accountName);
    return;
  }

  // List/Search conversations
  if (args.list || args['list-all'] || args.search) {
    const client = new ChatGPTClient();

    if (args.search) {
      console.log(`🔍 搜索对话: "${args.search}"...`);
      const results = await client.searchConversations(args.search);
      console.log(`\n找到 ${results.length} 个匹配的对话:\n`);
      results.forEach((conv, i) => {
        const date = new Date(conv.create_time * 1000).toLocaleString('zh-CN');
        console.log(`${i + 1}. ${conv.title || 'Untitled'}`);
        console.log(`   ID: ${conv.id}`);
        console.log(`   创建: ${date}\n`);
      });
    } else {
      const limit = args['list-all'] ? 100 : 10;
      console.log(`📋 获取对话列表 (最多 ${limit} 个)...`);
      const result = await client.getConversations({ limit });
      console.log(`\n找到 ${result.items.length} 个对话 (总共 ${result.total} 个):\n`);
      result.items.forEach((conv, i) => {
        const date = new Date(conv.create_time * 1000).toLocaleString('zh-CN');
        const updateDate = new Date(conv.update_time * 1000).toLocaleString('zh-CN');
        console.log(`${i + 1}. ${conv.title || 'Untitled'}`);
        console.log(`   ID: ${conv.id}`);
        console.log(`   创建: ${date}`);
        console.log(`   更新: ${updateDate}\n`);
      });
      if (result.hasMore) {
        console.log('💡 还有更多对话，使用 --list-all 查看更多');
      }
    }
    return;
  }

  // Show conversation
  if (args.show) {
    const client = new ChatGPTClient();
    console.log(`📖 获取对话详情: ${args.show}...`);
    const conv = await client.getConversation(args.show);
    console.log('\n━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━');
    console.log(`标题: ${conv.title || 'Untitled'}`);
    console.log(`ID: ${conv.id}`);
    console.log(`创建时间: ${new Date(conv.create_time * 1000).toLocaleString('zh-CN')}`);
    console.log(`更新时间: ${new Date(conv.update_time * 1000).toLocaleString('zh-CN')}`);
    console.log('━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━\n');

    if (conv.mapping) {
      const messages = Object.values(conv.mapping)
        .filter(m => m.message && m.message.content && m.message.content.parts)
        .sort((a, b) => (a.message.create_time || 0) - (b.message.create_time || 0));

      console.log(`消息数量: ${messages.length}\n`);
      messages.forEach((m) => {
        const role = m.message.author.role;
        const content = m.message.content.parts.join('');
        const icon = role === 'user' ? '👤' : '🤖';
        console.log(`${icon} ${role.toUpperCase()}:`);
        console.log(content + '\n');
      });
    }
    return;
  }

  // Delete conversation
  if (args.delete) {
    const client = new ChatGPTClient();
    console.log(`🗑️  删除对话: ${args.delete}...`);
    await client.deleteConversation(args.delete);
    console.log('✅ 对话已删除');
    return;
  }

  // Rename conversation
  if (args.rename) {
    const client = new ChatGPTClient();
    const titleIdx = process.argv.indexOf('--rename') + 2;
    const title = titleIdx < process.argv.length && !process.argv[titleIdx].startsWith('--') ? process.argv[titleIdx] : null;
    if (!title) {
      console.error('❌ 请提供新标题');
      console.log('💡 用法: node run-skill.js --rename <id> <新标题>');
      process.exit(1);
    }
    console.log(`✏️  重命名对话: ${args.rename} -> "${title}"...`);
    await client.renameConversation(args.rename, title);
    console.log('✅ 对话已重命名');
    return;
  }

  // Clear conversations
  if (args.clear) {
    const client = new ChatGPTClient();
    console.log('🗑️  清空所有对话...');
    await client.clearConversations();
    console.log('✅ 所有对话已清空');
    return;
  }

  // List models
  if (args.models) {
    const client = new ChatGPTClient();
    console.log('🤖 获取可用模型列表...');
    const models = await client.getModels();
    console.log(`\n可用模型 (${models.length} 个):\n`);
    models.forEach((model, i) => {
      console.log(`${i + 1}. ${model.slug}`);
      if (model.title) console.log(`   名称: ${model.title}`);
      if (model.description) console.log(`   描述: ${model.description}`);
      if (model.max_tokens) console.log(`   最大 tokens: ${model.max_tokens}`);
      console.log('');
    });
    return;
  }

  // Account info
  if (args.account) {
    const client = new ChatGPTClient();
    console.log('👤 获取账户信息...');
    try {
      const account = await client.getAccountInfo();
      console.log('\n━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━');
      console.log('账户信息');
      console.log('━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━');
      if (account.email) console.log(`邮箱: ${account.email}`);
      if (account.name) console.log(`名称: ${account.name}`);
      if (account.picture) console.log(`头像: ${account.picture}`);
      if (account.plan_type) console.log(`计划类型: ${account.plan_type}`);
      console.log('');
    } catch (error) {
      console.log('\n⚠️  无法获取账户信息，但这不影响发送消息');
      console.log('💡 可以尝试直接发送消息测试\n');
    }
    return;
  }

  // Multi-account management
  if (args['add-account'] !== undefined) {
    const manager = new MultiAccountManager();
    const name = typeof args['add-account'] === 'string' ? args['add-account'] : undefined;
    await manager.addAccount({ name, headless: !args.headed, useStealth: true });
    return;
  }

  if (args['list-accounts']) {
    const manager = new MultiAccountManager();
    manager.listAccounts();
    return;
  }

  if (args['remove-account']) {
    const manager = new MultiAccountManager();
    manager.removeAccount(args['remove-account']);
    return;
  }

  if (args['enable-account']) {
    const manager = new MultiAccountManager();
    manager.setAccountEnabled(args['enable-account'], true);
    return;
  }

  if (args['disable-account']) {
    const manager = new MultiAccountManager();
    manager.setAccountEnabled(args['disable-account'], false);
    return;
  }

  if (args['set-weight']) {
    const manager = new MultiAccountManager();
    const weightIdx = process.argv.indexOf('--set-weight') + 2;
    const weight = weightIdx < process.argv.length ? parseInt(process.argv[weightIdx]) : NaN;
    if (isNaN(weight) || weight < 1) {
      console.error('❌ 权重必须是大于 0 的整数');
      console.log('💡 用法: node run-skill.js --set-weight <id> <weight>');
      process.exit(1);
    }
    manager.setAccountWeight(args['set-weight'], weight);
    return;
  }

  if (args['set-strategy']) {
    const manager = new MultiAccountManager();
    manager.setStrategy(args['set-strategy']);
    return;
  }

  if (args['validate-accounts']) {
    const manager = new MultiAccountManager();
    await manager.validateAllAccounts();
    return;
  }

  if (args['account-stats']) {
    const manager = new MultiAccountManager();
    const stats = manager.getStats();
    console.log('\n━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━');
    console.log('账号统计');
    console.log('━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━');
    console.log(`总账号数: ${stats.total}`);
    console.log(`启用账号: ${stats.enabled}`);
    console.log(`有效账号: ${stats.active}`);
    console.log(`失效账号: ${stats.expired}`);
    console.log(`总请求数: ${stats.totalRequests}`);
    console.log(`负载均衡策略: ${stats.strategy}\n`);
    console.log('账号详情:');
    stats.accounts.forEach((acc, i) => {
      const status = acc.enabled ? (acc.status === 'active' ? '✅' : '❌') : '⏸️';
      console.log(`  ${i + 1}. ${status} ${acc.name}`);
      console.log(`     请求数: ${acc.requestCount}`);
      console.log(`     权重: ${acc.weight}`);
      console.log(`     最后使用: ${acc.lastUsed}`);
    });
    console.log('');
    return;
  }

  // Send message (legacy)
  const options = {
    model: args.model || process.env.DEFAULT_MODEL || 'gpt-4',
    conversationId: args.conversation || null
  };
  const useBrowser = args['use-browser'];
  const keepOpen = args['keep-open'];

  if (args.message) {
    if (useBrowser) {
      await sendMessageWithBrowser(args.message, { keepOpen });
    } else {
      await sendMessage(args.message, options);
    }
  } else if (args.file) {
    const content = readFileSync(args.file, 'utf-8').trim();
    if (useBrowser) {
      await sendMessageWithBrowser(content, { keepOpen });
    } else {
      await sendMessage(content, options);
    }
  } else if (args.batch) {
    const content = readFileSync(args.batch, 'utf-8');
    const messages = content.split('\n').map(line => line.trim()).filter(line => line && !line.startsWith('#'));
    if (useBrowser) {
      await sendBatchMessagesWithBrowser(messages, { keepOpen });
    } else {
      await sendBatchMessages(messages, options);
    }
  } else {
    console.error('❌ 请指定命令或选项');
    console.log('💡 运行 "help" 查看使用说明');
    process.exit(1);
  }
}

// Run
main();
