#!/usr/bin/env node

import { readFileSync } from 'fs';
import { ensureDeepSeekSession, loadDeepSeekSession } from './request/ensure-session.js';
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
DeepSeek API Skill - 命令行工具，程序化提交问题到 DeepSeek

用法:
  node run-skill.js [选项]

选项:
  --message <text>     发送单条消息
  --file <path>        从文件读取消息内容
  --batch <path>       批量发送消息（每行一条）

  --model <name>       指定模型 (deepseek-default, deepseek-reasoner, deepseek-search)

  --login              打开浏览器进行 DeepSeek 登录（--force 强制重新登录）
  --validate           验证 session 是否有效

  --list               列出最近的对话
  --search <text>      搜索对话
  --show <id>          显示特定对话的详细内容
  --delete <id>        删除特定对话

  --add-account        添加多账号
  --list-accounts      列出所有账号

  --server             启动 OpenAI 兼容服务器
  --port <number>      指定服务器端口（默认 8000）

  --help               显示此帮助信息

示例:
  # 首次登录
  node run-skill.js --login

  # 发送单条消息
  node run-skill.js --message "解释一下 JavaScript 的闭包"

  # 从文件读取消息
  node run-skill.js --file prompt.txt

  # 指定模型
  node run-skill.js --message "写一个快速排序算法" --model deepseek-reasoner

  # 批量发送
  node run-skill.js --batch questions.txt

  # 验证 session
  node run-skill.js --validate

  # 列出对话
  node run-skill.js --list
`);
}

async function main() {
  const args = parseArgs(process.argv.slice(2));

  if (args.help || Object.keys(args).length === 0) {
    showHelp();
    return;
  }

  try {
    // Login
    if (args.login || args.force) {
      console.log('🔐 开始登录流程...');
      console.log('');
      await ensureDeepSeekSession({ forceRefresh: !!args.force });
      console.log('');
      console.log('✅ 登录完成！现在可以发送消息了');
      return;
    }

    // Validate session
    if (args.validate) {
      const auth = await ensureDeepSeekSession();

      if (auth.cookies && auth.cookies.length > 0) {
        console.log('✅ Session 有效');
        console.log('');
        console.log('  用户: ' + (auth.user || 'unknown'));
        console.log('  Cookie 数量: ' + auth.cookies.length);
        if (auth.token) {
          console.log('  Token: ' + auth.token.substring(0, 30) + '...');
        }
      } else {
        console.log('❌ Session 已失效');
        console.log('💡 请运行: node run-skill.js --login');
        process.exit(1);
      }
      return;
    }

    // Add account
    if (args['add-account']) {
      console.log('📝 添加新账号...');
      console.log('💡 请在 .env 文件中设置以下环境变量:');
      console.log('  DEEPSEEK_USERNAME=your-email');
      console.log('  DEEPSEEK_PASSWORD=your-password');
      return;
    }

    // List accounts
    if (args['list-accounts']) {
      console.log('📋 已配置的账号:');
      console.log('💡 使用 common_auth 多账号管理功能');
      return;
    }

    // List conversations
    if (args.list) {
      const auth = loadDeepSeekSession();
      if (!auth) {
        console.log('❌ 未找到 session，请先运行: node run-skill.js --login');
        process.exit(1);
      }
      console.log('📋 获取对话列表...');
      console.log('💡 DeepSeek 对话管理通过 --search 参数支持');
      return;
    }

    // Search conversations
    if (args.search) {
      const auth = loadDeepSeekSession();
      if (!auth) {
        console.log('❌ 未找到 session，请先运行: node run-skill.js --login');
        process.exit(1);
      }
      console.log('🔍 搜索: ' + args.search + '...');
      console.log('💡 搜索功能需要通过 API 支持');
      return;
    }

    // Show conversation
    if (args.show) {
      console.log('📖 获取对话详情: ' + args.show + '...');
      console.log('💡 对话查看功能需要通过 API 支持');
      return;
    }

    // Delete conversation
    if (args.delete) {
      console.log('🗑️ 删除对话: ' + args.delete + '...');
      console.log('💡 删除功能需要通过 API 支持');
      return;
    }

    // Start server
    if (args.server) {
      const { startServer } = await import('./server/openai-compatible-server.js');
      await startServer(parseInt(args.port) || undefined);
      return;
    }

    // Send message
    const options = {
      model: args.model || process.env.DEFAULT_MODEL || 'deepseek-default',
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
    console.error('❌ 执行失败: ' + error.message);
    console.error('');

    if (error.message.includes('Authentication failed')) {
      console.log('💡 请运行: node run-skill.js --login');
    }

    process.exit(1);
  }
}

main();
