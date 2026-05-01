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
Volcengine API Skill - 火山引擎 ARK 大模型 API

用法:
  node run-skill.js [选项]

认证:
  --login              浏览器登录火山引擎
  --force              强制重新登录（忽略已有 session）
  --headed             有头模式（显示浏览器窗口）

消息发送:
  --message <text>     发送单条消息
  --batch <file>       从文件批量发送（每行一条）
  --file <path>        从文件读取提示词

对话管理:
  --list               列出最近的对话
  --show <id>          查看对话详情
  --delete <id>        删除对话

模型:
  --model <name>       指定模型
  --models             列出可用模型

账户:
  --validate           验证 session 状态
  --account            显示账户信息

多账号管理:
  --add-account        添加新账号（交互式）
  --list-accounts      列出所有账号

通用:
  --help               显示此帮助

示例:
  node run-skill.js --login
  node run-skill.js --message "解释 JS 闭包"
  node run-skill.js --models
  node run-skill.js --list
  node run-skill.js --show <session-id>
  node run-skill.js --delete <session-id>
  node run-skill.js --batch batch-questions.txt --model doubao-1-5-pro-256225
  node run-skill.js --add-account
  `);
}

async function main() {
  const args = parseArgs(process.argv.slice(2));

  if (args.help || Object.keys(args).length === 0) {
    showHelp();
    return;
  }

  try {
    // Account management
    if (args['add-account']) {
      const { MultiAccountManager } = await import('./browser/multi-account-manager.js');
      const manager = new MultiAccountManager('volcengine');
      console.log('adding new volcengine account...');
      console.log('open the login page in your browser and save the session.');
      return;
    }

    if (args['list-accounts']) {
      const { MultiAccountManager } = await import('./browser/multi-account-manager.js');
      const manager = new MultiAccountManager('volcengine');
      const accounts = manager.loadAccounts();
      console.log(`accounts (${accounts.length}):`);
      accounts.forEach((a, i) => {
        console.log(`  ${i + 1}. ${a.name || a.id} ${a.enabled ? 'enabled' : 'disabled'} weight=${a.weight}`);
      });
      return;
    }

    // Login
    if (args.login || args.force) {
      console.log('starting volcengine login...');
      const auth = await ensureVolcengineSession({ forceRefresh: !!args.force, headed: !!args.headed });
      console.log(`logged in as ${auth.user}`);
      return;
    }

    // Validate
    if (args.validate) {
      const auth = loadVolcengineSession();
      if (!auth) {
        console.log('no session found, run --login first');
        process.exit(1);
      }
      console.log(`session file: ${auth.sessionFile}`);
      console.log(`user: ${auth.user}`);
      console.log(`cookies: ${auth.cookies?.length || 0}`);
      console.log('session is valid');
      return;
    }

    // Account info
    if (args.account) {
      const { VolcengineClient } = await import('./request/volcengine-client.js');
      const client = new VolcengineClient();
      const info = await client.getAccountInfo();
      console.log('account info:');
      console.log(`  user: ${info.user}`);
      console.log(`  cookies: ${info.cookieCount}`);
      return;
    }

    // List conversations
    if (args.list) {
      const { VolcengineClient } = await import('./request/volcengine-client.js');
      const client = new VolcengineClient();
      const limit = args['list-all'] ? 100 : 10;
      console.log(`fetching conversations (max ${limit})...`);
      const result = await client.getConversations({ limit });
      console.log(`found ${result.items.length} conversations (total ${result.total}):\n`);
      result.items.forEach((conv, i) => {
        const date = conv.create_time ? new Date(conv.create_time * 1000).toLocaleString('zh-CN') : 'unknown';
        console.log(`${i + 1}. ${conv.title || conv.name || 'untitled'}`);
        console.log(`   id: ${conv.id}`);
        console.log(`   created: ${date}\n`);
      });
      if (result.items.length >= limit) {
        console.log('use --list-all to show more');
      }
      return;
    }

    // Show conversation
    if (args.show) {
      const { VolcengineClient } = await import('./request/volcengine-client.js');
      const client = new VolcengineClient();
      console.log(`fetching conversation: ${args.show}...`);
      const conv = await client.getConversation(args.show);
      console.log(`\ntitle: ${conv.title || conv.name || 'untitled'}`);
      if (conv.messages) {
        conv.messages.forEach((m, i) => {
          const role = m.role === 'user' ? 'user' : 'assistant';
          console.log(`\n[${role.toUpperCase()}]:`);
          console.log(m.content || m.text || '');
        });
      } else {
        console.log(JSON.stringify(conv, null, 2));
      }
      return;
    }

    // Delete conversation
    if (args.delete) {
      const { VolcengineClient } = await import('./request/volcengine-client.js');
      const client = new VolcengineClient();
      console.log(`deleting conversation: ${args.delete}...`);
      await client.deleteConversation(args.delete);
      console.log('deleted');
      return;
    }

    // List models
    if (args.models) {
      const { VolcengineClient } = await import('./request/volcengine-client.js');
      const client = new VolcengineClient();
      const models = await client.getModels();
      console.log(`available models (${models.length}):\n`);
      models.forEach((model, i) => {
        console.log(`${i + 1}. ${model.slug}`);
        if (model.title) console.log(`   name: ${model.title}`);
        if (model.description) console.log(`   desc: ${model.description}`);
        console.log('');
      });
      return;
    }

    // Send message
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
      console.error('specify --message, --file, or --batch');
      console.log('run --help for usage');
      process.exit(1);
    }

  } catch (error) {
    console.error(`\nfailed: ${error.message}\n`);
    if (error.message.includes('Authentication failed') || error.message.includes('Cookie')) {
      console.log('run: node run-skill.js --login');
    }
    process.exit(1);
  }
}

main();
