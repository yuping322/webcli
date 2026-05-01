#!/usr/bin/env node

import { readFileSync } from 'fs';
import { ensureKimiSession, loadKimiSession } from './request/ensure-session.js';
import { sendMessage, sendBatchMessages } from './request/message-sender.js';
import { KimiClient } from './request/kimi-client.js';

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
Kimi API Skill - 程序化提交问题到 Kimi

用法:
  node run-skill.js [选项]

认证:
  --login              打开浏览器进行登录
  --force              强制重新登录（即使 session 有效）
  --headed             使用有头模式（显示浏览器窗口）
  --use-profile <path> 使用现有的 Chrome profile

消息:
  --message <text>     发送单条消息
  --file <path>        从文件读取消息内容
  --batch <path>       批量发送消息（每行一条）
  --model <name>       指定模型 (moonshot-v1-8k, moonshot-v1-32k, moonshot-v1-128k)
  --conversation <id>  继续已有对话

Session:
  --validate           验证 session 是否有效

对话管理:
  --list               列出最近的对话（最多 10 个）
  --list-all           列出所有对话（分页，最多 100 个）
  --search <query>     搜索对话
  --show <id>          显示特定对话的详细内容
  --delete <id>        删除特定对话

模型和账户:
  --models             列出可用模型
  --account            显示账户信息

多账号管理:
  --add-account [name]    添加新账号
  --list-accounts         列出所有账号
  --remove-account <id>   删除账号
  --enable-account <id>   启用账号
  --disable-account <id>  禁用账号
  --set-weight <id> <weight>  设置账号权重
  --set-strategy <strategy>   设置负载均衡策略
  --validate-accounts     验证所有账号
  --account-stats         显示账号统计

  --help               显示此帮助信息

示例:
  # 首次登录
  node run-skill.js --login

  # 发送单条消息
  node run-skill.js --message "解释一下量子计算"

  # 指定模型
  node run-skill.js --message "写一个快速排序算法" --model moonshot-v1-32k

  # 批量发送
  node run-skill.js --batch questions.txt

  # 验证 session
  node run-skill.js --validate

  # 列出对话
  node run-skill.js --list

  # 查看对话详情
  node run-skill.js --show conv-abc123

  # 删除对话
  node run-skill.js --delete conv-abc123

  # 列出可用模型
  node run-skill.js --models

  # 查看账户信息
  node run-skill.js --account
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
      console.log('🔐 开始登录流程...');
      console.log('');

      await ensureKimiSession({ forceRefresh: !!args.force });

      console.log('');
      console.log('✅ 登录完成！现在可以发送消息了');
      return;
    }

    if (args.validate) {
      const auth = await ensureKimiSession();

      if (auth.cookies && auth.cookies.length > 0) {
        console.log('✅ Session 有效');
        console.log('');
        console.log(`  用户: ${auth.user || 'unknown'}`);
        console.log(`  Cookie 数量: ${auth.cookies.length}`);
      } else {
        console.log('❌ Session 已失效');
        console.log('💡 请运行: node run-skill.js --login');
        process.exit(1);
      }
      return;
    }

    if (args.list || args['list-all']) {
      const client = new KimiClient();

      const limit = args['list-all'] ? 100 : 10;
      console.log(`📋 获取对话列表 (最多 ${limit} 个)...`);

      const result = await client.getConversations({ limit });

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
      const client = new KimiClient();

      console.log(`🔍 搜索对话: "${args.search}"...`);
      const results = await client.searchConversations(args.search);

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
      const client = new KimiClient();

      console.log(`📖 获取对话详情: ${args.show}...`);
      const conv = await client.getConversation(args.show);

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
      const client = new KimiClient();

      console.log(`🗑️  删除对话: ${args.delete}...`);
      await client.deleteConversation(args.delete);

      console.log('✅ 对话已删除');
      return;
    }

    if (args.models) {
      const client = new KimiClient();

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

      return;
    }

    if (args.account) {
      const client = new KimiClient();

      console.log('👤 获取账户信息...');

      try {
        const account = await client.getAccountInfo();

        console.log('');
        console.log('━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━');
        console.log('账户信息');
        console.log('━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━');
        if (account.data?.user_name) console.log(`用户名: ${account.data.user_name}`);
        if (account.data?.phone_number) console.log(`手机: ${account.data.phone_number}`);
        if (account.data?.email) console.log(`邮箱: ${account.data.email}`);
        console.log('');
      } catch (error) {
        console.log('');
        console.log('⚠️  无法获取账户信息，但这不影响发送消息');
        console.log('💡 可以尝试直接发送消息测试');
        console.log('');
      }

      return;
    }

    if (args['add-account'] !== undefined) {
      const { MultiAccountManager } = await import('../chatgpt_api/browser/multi-account-manager.js');
      const manager = new MultiAccountManager();

      const name = typeof args['add-account'] === 'string' ? args['add-account'] : undefined;

      await manager.addAccount({
        name,
        headless: !args.headed,
        useStealth: true
      });

      return;
    }

    if (args['list-accounts']) {
      const { MultiAccountManager } = await import('../chatgpt_api/browser/multi-account-manager.js');
      const manager = new MultiAccountManager();

      manager.listAccounts();
      return;
    }

    if (args['remove-account']) {
      const { MultiAccountManager } = await import('../chatgpt_api/browser/multi-account-manager.js');
      const manager = new MultiAccountManager();

      manager.removeAccount(args['remove-account']);
      return;
    }

    if (args['enable-account']) {
      const { MultiAccountManager } = await import('../chatgpt_api/browser/multi-account-manager.js');
      const manager = new MultiAccountManager();

      manager.setAccountEnabled(args['enable-account'], true);
      return;
    }

    if (args['disable-account']) {
      const { MultiAccountManager } = await import('../chatgpt_api/browser/multi-account-manager.js');
      const manager = new MultiAccountManager();

      manager.setAccountEnabled(args['disable-account'], false);
      return;
    }

    if (args['set-weight']) {
      const accountId = args['set-weight'];
      const weightIdx = process.argv.indexOf('--set-weight') + 2;
      const weight = weightIdx < process.argv.length ? parseInt(process.argv[weightIdx]) : NaN;

      if (isNaN(weight) || weight < 1) {
        console.error('❌ 权重必须是大于 0 的整数');
        console.log('💡 用法: node run-skill.js --set-weight <id> <weight>');
        process.exit(1);
      }

      const { MultiAccountManager } = await import('../chatgpt_api/browser/multi-account-manager.js');
      const manager = new MultiAccountManager();

      manager.setAccountWeight(accountId, weight);
      return;
    }

    if (args['set-strategy']) {
      const { MultiAccountManager } = await import('../chatgpt_api/browser/multi-account-manager.js');
      const manager = new MultiAccountManager();

      manager.setStrategy(args['set-strategy']);
      return;
    }

    if (args['validate-accounts']) {
      const { MultiAccountManager } = await import('../chatgpt_api/browser/multi-account-manager.js');
      const manager = new MultiAccountManager();

      await manager.validateAllAccounts();
      return;
    }

    if (args['account-stats']) {
      const { MultiAccountManager } = await import('../chatgpt_api/browser/multi-account-manager.js');
      const manager = new MultiAccountManager();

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

    const options = {
      model: args.model || process.env.DEFAULT_MODEL || 'moonshot-v1-8k',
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
    console.error('');
    console.error('❌ 执行失败:', error.message);
    console.error('');

    if (error.message.includes('Authentication failed')) {
      console.log('💡 请运行: node run-skill.js --login');
    }

    process.exit(1);
  }
}

main();
