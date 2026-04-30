#!/usr/bin/env node

import { readFileSync } from 'fs';
import { ensureKimiSession } from './request/ensure-session.js';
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

选项:
  --login              打开浏览器进行登录
  --force              强制重新登录（即使 session 有效）
  --headed             使用有头模式（显示浏览器窗口）

  --message <text>     发送单条消息
  --file <path>        从文件读取消息内容
  --batch <path>       批量发送消息（每行一条）

  --model <name>       指定模型 (moonshot-v1-8k, moonshot-v1-32k, moonshot-v1-128k)
  --conversation <id> 继续已有对话

  --validate           验证 session 是否有效
  --list               列出最近的对话
  --show <id>          显示特定对话的详细内容
  --delete <id>        删除特定对话
  --models             列出可用模型
  --account            显示账户信息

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
      await ensureKimiSession({ forceRefresh: !!args.force });
      console.log('✅ 登录完成！现在可以发送消息了');
      return;
    }

    if (args.validate) {
      const auth = await ensureKimiSession();
      if (auth.cookies && auth.cookies.length > 0) {
        console.log('✅ Session 有效');
        console.log(`  用户: ${auth.user || 'unknown'}`);
        console.log(`  Cookie 数量: ${auth.cookies.length}`);
      } else {
        console.log('❌ Session 已失效');
        console.log('💡 请运行: node run-skill.js --login');
        process.exit(1);
      }
      return;
    }

    if (args.list) {
      const client = new KimiClient();
      console.log('📋 获取对话列表...');
      const result = await client.getConversations({ limit: 10 });
      console.log(JSON.stringify(result, null, 2));
      return;
    }

    if (args.show) {
      const client = new KimiClient();
      console.log(`📖 获取对话详情: ${args.show}...`);
      const conv = await client.getConversation(args.show);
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
      models.forEach((model, i) => {
        console.log(`${i + 1}. ${model.id}`);
        console.log(`   名称: ${model.name}`);
        console.log(`   描述: ${model.description}`);
        console.log('');
      });
      return;
    }

    if (args.account) {
      const client = new KimiClient();
      console.log('👤 获取账户信息...');
      const account = await client.getAccountInfo();
      console.log(JSON.stringify(account, null, 2));
      return;
    }

    const options = {
      model: args.model || 'moonshot-v1-8k',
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
    if (error.message.includes('Authentication failed')) {
      console.log('💡 请运行: node run-skill.js --login');
    }
    process.exit(1);
  }
}

main();