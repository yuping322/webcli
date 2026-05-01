#!/usr/bin/env node

import { readFileSync } from 'fs';
import { ensureBaiduSession, loadBaiduSession } from './request/ensure-session.js';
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
      } else { args[key] = true; }
    }
  }
  return args;
}

function showHelp() {
  console.log(`
Baidu ERNIE Bot API Skill - 程序化提交问题到文心一言

用法:
  node run-skill.js [选项]

选项:
  --login              打开浏览器进行登录
  --force              强制重新登录

  --message <text>     发送单条消息
  --file <path>        从文件读取消息内容
  --batch <path>       批量发送消息（每行一条）

  --model <name>       指定模型 (EB45T, EB35T, ERNIE-X1 等)
  --conversation <id>  继续已有对话

  --validate           验证 session 是否有效
  --list               列出最近的对话
  --delete <id>        删除特定对话
  --models             列出可用模型
  --account            显示账户信息

  --add-account [name]     添加多账号
  --list-accounts          列出所有账号
  --remove-account <id>    删除账号
  --enable-account <id>    启用账号
  --disable-account <id>   禁用账号
  --set-strategy <name>    设置负载均衡策略
  --validate-accounts      验证所有账号
  --account-stats          查看账号统计

  --help               显示此帮助信息

示例:
  # 首次登录
  node run-skill.js --login

  # 发送单条消息
  node run-skill.js --message "解释一下量子计算"

  # 批量发送
  node run-skill.js --batch questions.txt

  # 验证 session
  node run-skill.js --validate

  # 列出可用模型
  node run-skill.js --models

  # 多账号管理
  node run-skill.js --add-account "账号2"
  node run-skill.js --list-accounts
`);
}

async function main() {
  const args = parseArgs(process.argv.slice(2));

  if (args.help || Object.keys(args).length === 0) {
    showHelp();
    return;
  }

  try {
    if (args.login || args.force) {
      console.log('🔐 开始登录流程...\n');
      const auth = await ensureBaiduSession({ forceRefresh: !!args.force });
      console.log(`✅ 登录完成！用户: ${auth.user || 'baidu'}`);
      return;
    }

    if (args.validate) {
      const auth = loadBaiduSession();
      if (!auth) {
        console.log('❌ Session 不存在');
        console.log('💡 请运行: node run-skill.js --login');
        process.exit(1);
      }
      console.log(`👤 用户: ${auth.user || 'unknown'}`);
      console.log(`📊 Cookies: ${auth.cookies?.length || 0} 个`);
      console.log('✅ Session 有效');
      return;
    }

    if (args.list) {
      const { BaiduClient } = await import('./request/baidu-client.js');
      const client = new BaiduClient();
      console.log('📋 获取对话列表...');
      const result = await client.getConversations({ limit: 10 });
      console.log(`找到 ${result.items.length} 个对话`);
      return;
    }

    if (args.delete) {
      const { BaiduClient } = await import('./request/baidu-client.js');
      const client = new BaiduClient();
      console.log(`🗑️  删除对话: ${args.delete}...`);
      await client.deleteConversation(args.delete);
      console.log('✅ 对话已删除');
      return;
    }

    if (args.models) {
      const { BaiduClient } = await import('./request/baidu-client.js');
      const client = new BaiduClient();
      console.log('🤖 获取可用模型列表...');
      const models = await client.getModels();
      console.log(`\n可用模型 (${models.length} 个):\n`);
      models.forEach((m, i) => {
        console.log(`${i + 1}. ${m.slug}`);
        if (m.title) console.log(`   名称: ${m.title}`);
        console.log('');
      });
      return;
    }

    if (args.account) {
      const { BaiduClient } = await import('./request/baidu-client.js');
      const client = new BaiduClient();
      const account = await client.getAccountInfo();
      console.log('\n👤 账户信息:');
      console.log(`用户: ${account.user}`);
      console.log(`Cookies: ${account.cookies} 个`);
      return;
    }

    // Multi-account commands
    const { MultiAccountManager } = await import('./browser/multi-account-manager.js');
    const manager = new MultiAccountManager();

    if (args['add-account']) {
      const name = typeof args['add-account'] === 'string' ? args['add-account'] : undefined;
      console.log('👤 添加新账号...');
      const account = await manager.addAccount({ name });
      console.log(`✅ 账号已添加: ${account.name} (${account.id})`);
      return;
    }

    if (args['list-accounts']) {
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

    if (args['remove-account']) {
      manager.removeAccount(args['remove-account']);
      console.log(`✅ 账号已删除: ${args['remove-account']}`);
      return;
    }

    if (args['enable-account']) { manager.setAccountEnabled(args['enable-account'], true); console.log('✅ 账号已启用'); return; }
    if (args['disable-account']) { manager.setAccountEnabled(args['disable-account'], false); console.log('⏸️ 账号已禁用'); return; }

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
      console.log('\n📊 账号统计:');
      console.log(`总计: ${stats.total}`);
      console.log(`已启用: ${stats.enabled}`);
      console.log(`活跃: ${stats.active}`);
      console.log(`过期: ${stats.expired}`);
      console.log(`总请求数: ${stats.totalRequests}`);
      console.log(`策略: ${stats.strategy}`);
      return;
    }

    // Send message
    const options = {
      model: args.model || process.env.DEFAULT_MODEL || 'EB45T',
      conversationId: args.conversation || null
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
      console.error('❌ 请指定 --message, --file 或 --batch');
      console.log('💡 运行 --help 查看使用说明');
      process.exit(1);
    }

  } catch (error) {
    console.error('\n❌ 执行失败:', error.message, '\n');
    if (error.message.includes('Authentication') || error.message.includes('Cookie')) {
      console.log('💡 请运行: node run-skill.js --login');
    }
    process.exit(1);
  }
}

main();
