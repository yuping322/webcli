#!/usr/bin/env node

import { readFileSync } from 'fs';
import { ensureZhipuSession } from './request/ensure-session.js';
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
ZhipuAI API Skill - 程序化提交问题到智谱AI

用法:
  node run-skill.js [选项]

认证:
  --login                  登录智谱AI账号（浏览器）
  --force                  强制重新登录（与 --login 配合）

消息发送:
  --message <text>         发送单条消息
  --file <path>            从文件读取消息内容
  --batch <path>           批量发送消息（每行一条）

模型参数:
  --model <name>           指定模型 (glm-5.1, glm-5, glm-4.7, glm-4.5-air, glm-4.7-flash 等)
  --temperature <val>      设置温度参数 (0-2, 默认 1.0)
  --max-tokens <num>       设置最大 tokens (默认 1024)
  --thinking               启用思考过程（若模型支持）

会话管理:
  --validate               验证 session 是否有效
  --list                   列出最近的对话
  --show <id>              显示特定对话的详细内容
  --delete <id>            删除特定对话
  --search <query>         搜索对话

模型和账户:
  --models                 列出可用模型
  --account                显示账户信息

多账号管理:
  --add-account [name]     添加新账号
  --list-accounts          列出所有账号
  --remove-account <id>   删除账号
  --enable-account <id>    启用账号
  --disable-account <id>   禁用账号
  --set-weight <id> <w>    设置账号权重
  --set-strategy <s>       设置负载均衡策略 (round-robin, weighted, least-used, least-recent)
  --validate-accounts      验证所有账号
  --account-stats          显示账号统计

帮助:
  --help                   显示此帮助信息

示例:
  # 登录
  node run-skill.js --login

  # 强制重新登录
  node run-skill.js --login --force

  # 发送单条消息
  node run-skill.js --message "解释一下 JavaScript 的闭包"

  # 从文件读取消息
  node run-skill.js --file prompt.txt

  # 指定模型
  node run-skill.js --message "写一个快速排序算法" --model glm-5.1

  # 启用思考过程
  node run-skill.js --message "1+1等于几" --thinking

  # 批量发送
  node run-skill.js --batch questions.txt

  # 验证 session
  node run-skill.js --validate

  # 列出可用模型
  node run-skill.js --models

  # 多账号管理
  node run-skill.js --add-account "工作账号"
  node run-skill.js --list-accounts
  node run-skill.js --set-weight account-xxx 2
  node run-skill.js --set-strategy weighted
  node run-skill.js --validate-accounts
  node run-skill.js --account-stats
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

      await ensureZhipuSession({ forceRefresh: !!args.force });

      console.log('');
      console.log('✅ 登录完成！现在可以发送消息了');
      return;
    }

    if (args.validate) {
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
          console.log('💡 请运行: node run-skill.js --login');
          process.exit(1);
        }
      } catch {
        console.log('❌ 认证已失效');
        console.log('💡 请运行: node run-skill.js --login');
        process.exit(1);
      }
      return;
    }

    if (args.models) {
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

      return;
    }

    if (args.account) {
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
        console.log('💡 请运行: node run-skill.js --login');
      }
      return;
    }

    if (args.list) {
      console.log('📋 智谱AI 对话历史请前往 https://chatglm.cn/ 查看');
      return;
    }

    if (args.show) {
      console.log('⚠️  智谱AI 暂不支持远程查看对话详情');
      console.log('💡 请访问 https://chatglm.cn/ 查看对话');
      return;
    }

    if (args.delete) {
      console.log('⚠️  智谱AI 暂不支持远程删除对话');
      console.log('💡 请访问 https://chatglm.cn/ 管理对话');
      return;
    }

    if (args.search) {
      console.log('⚠️  智谱AI 暂不支持搜索对话');
      console.log('💡 请访问 https://chatglm.cn/ 搜索对话');
      return;
    }

    if (args['add-account'] !== undefined) {
      const { MultiAccountManager } = await import('./browser/multi-account-manager.js');
      const manager = new MultiAccountManager();

      const name = typeof args['add-account'] === 'string' ? args['add-account'] : undefined;

      await manager.addAccount({ name, headless: !args.headed });
      return;
    }

    if (args['list-accounts']) {
      const { MultiAccountManager } = await import('./browser/multi-account-manager.js');
      const manager = new MultiAccountManager();

      manager.listAccounts();
      return;
    }

    if (args['remove-account']) {
      const { MultiAccountManager } = await import('./browser/multi-account-manager.js');
      const manager = new MultiAccountManager();

      manager.removeAccount(args['remove-account']);
      return;
    }

    if (args['enable-account']) {
      const { MultiAccountManager } = await import('./browser/multi-account-manager.js');
      const manager = new MultiAccountManager();

      manager.setAccountEnabled(args['enable-account'], true);
      return;
    }

    if (args['disable-account']) {
      const { MultiAccountManager } = await import('./browser/multi-account-manager.js');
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

      const { MultiAccountManager } = await import('./browser/multi-account-manager.js');
      const manager = new MultiAccountManager();

      manager.setAccountWeight(accountId, weight);
      return;
    }

    if (args['set-strategy']) {
      const { MultiAccountManager } = await import('./browser/multi-account-manager.js');
      const manager = new MultiAccountManager();

      manager.setStrategy(args['set-strategy']);
      return;
    }

    if (args['validate-accounts']) {
      const { MultiAccountManager } = await import('./browser/multi-account-manager.js');
      const manager = new MultiAccountManager();

      await manager.validateAllAccounts();
      return;
    }

    if (args['account-stats']) {
      const { MultiAccountManager } = await import('./browser/multi-account-manager.js');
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
      model: args.model || process.env.DEFAULT_MODEL || 'glm-5.1',
      temperature: args.temperature ? parseFloat(args.temperature) : 1.0,
      max_tokens: args['max-tokens'] ? parseInt(args['max-tokens']) : 1024,
      thinking: args.thinking || null,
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

    if (error.message.includes('API Key')) {
      console.log('💡 请设置 ZHIPUAI_API_KEY 环境变量');
    } else if (error.message.includes('Authentication failed') || error.message.includes('session')) {
      console.log('💡 请运行: node run-skill.js --login');
    }

    process.exit(1);
  }
}

main();