#!/usr/bin/env node

import { readFileSync } from 'fs';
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
Volcengine API Skill - 程序化提交问题到火山引擎 ARK

用法:
  node run-skill.js [选项]

选项:
  --login              打开浏览器进行登录
  --force              强制重新登录（即使 session 有效）
  --headed             使用有头模式（显示浏览器窗口）

  --message <text>     发送单条消息
  --file <path>        从文件读取消息内容
  --batch <path>       批量发送消息（每行一条）

  --model <name>       指定模型 (doubao-seed-2-0-pro-260215 等)
  --capture            抓包分析 ARK API（需先登录, 会打开浏览器）

  --validate           验证 session 是否有效
  --models             列出可用模型

  --help               显示此帮助信息

示例:
  # 首次登录
  node run-skill.js --login

  # 发送单条消息
  node run-skill.js --message "解释一下 JavaScript 的闭包"

  # 从文件读取消息
  node run-skill.js --file prompt.txt

  # 验证 session
  node run-skill.js --validate

  # 抓包分析 ARK API
  node run-skill.js --capture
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

      const auth = await ensureVolcengineSession({ forceRefresh: !!args.force });
      console.log(`✅ 登录完成！用户: ${auth.user}`);
      return;
    }

    if (args.validate) {
      const auth = loadVolcengineSession();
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

    if (args.capture) {
      console.log('🔍 启动 API 抓包分析...');
      console.log('');
      const { captureArkAPI } = await import('./capture-ark-api.js');
      await captureArkAPI();
      return;
    }

    if (args.models) {
      const { VolcengineClient } = await import('./src/volcengine-client.js');
      const client = new VolcengineClient();

      console.log('🤖 获取可用模型列表...');
      const models = await client.getModels();

      console.log('');
      console.log(`可用模型 (${models.length} 个):`);
      console.log('');

      models.forEach((model, i) => {
        console.log(`${i + 1}. ${model.slug}`);
        if (model.title) console.log(`   名称: ${model.title}`);
        console.log('');
      });

      return;
    }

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
      console.error('❌ 请指定 --message, --file 或 --batch');
      console.log('💡 运行 --help 查看使用说明');
      process.exit(1);
    }

  } catch (error) {
    console.error('');
    console.error('❌ 执行失败:', error.message);
    console.error('');

    if (error.message.includes('Authentication failed') || error.message.includes('Cookie')) {
      console.log('💡 请运行: node run-skill.js --login');
    }

    process.exit(1);
  }
}

main();
