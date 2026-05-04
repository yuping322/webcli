#!/usr/bin/env node

/**
 * DeepSeek CLI Tool
 * 完整的命令行接口，支持聊天、批量处理、历史管理和 OpenAI 兼容服务器
 * 认证由 common_auth 统一管理，无需手动登录
 */

import { readFileSync, existsSync } from 'fs';
import { parseArgs, outputJSON, exitError } from '../common/skill-cli.js';
import { sendMessage, sendBatchMessages } from './request/message-sender.js';
import { ConversationManager } from './request/conversation-manager.js';

function showHelp() {
  console.log(`
DeepSeek CLI - 完整的 DeepSeek 命令行工具

用法:
  deepseek <子命令> [选项]

子命令:
  # 消息类
  chat <message>          发送单条消息
  batch <file>            批量发送消息（每行一条）

  # 对话历史
  history                 列出最近的对话
  show <id>               显示特定对话详情
  delete <id>             删除特定对话
  rename <id> <title>     重命名对话
  clear                   清除所有对话历史

  # 继续对话
  continue <message>      继续上次对话或指定对话

  # 模型
  models                  列出可用模型

  # 账户管理
  login                   登录 DeepSeek
  account                 显示当前账户信息

  # 服务
  serve                   启动 OpenAI 兼容 HTTP 服务器

选项:
  # 通用选项
  --help, -h              显示帮助信息
  --json                  以 JSON 格式输出

  # 消息选项
  --model <name>          指定模型 (deepseek-default, deepseek-reasoner, deepseek-search)
  --conversation <id>     指定对话 ID
  --temperature <v>       温度参数 (0.0-2.0)
  --max-tokens <n>        最大生成 token 数
  --thinking              启用思考模式
  --stream                使用流式输出
  --no-stream             禁用流式输出

  # 批量选项
  --delay <ms>            批量发送间隔 (默认 2000ms)

  # 历史选项
  --limit <n>             限制返回数量 (默认 20)
  --offset <n>            跳过前 n 条
  --all                   显示所有历史
  --search <query>        搜索历史

  # 服务选项
  --port <n>              服务器端口 (默认 8000)

示例:
  # 登录
  deepseek login

  # 发送消息
  deepseek chat "解释一下 JavaScript 的闭包" --model deepseek-reasoner

  # 批量发送
  deepseek batch questions.txt --model deepseek-default --delay 3000

  # 查看历史
  deepseek history --limit 10
  deepseek history --search "算法"

  # 管理对话
  deepseek show conv-123456
  deepseek rename conv-123456 "新的对话标题"
  deepseek delete conv-123456
  deepseek clear

  # 继续对话
  deepseek continue "继续刚才的话题" --conversation conv-123456

  # 查看账户
  deepseek account

  # 启动服务器
  deepseek serve --port 8000
`);
}

async function handleChat(args) {
  const message = args.subcommand === 'chat' ? args.message || args._[1] : args.message;

  if (!message && !args.file) {
    return { status: 'error', message: '请提供消息内容: deepseek chat "消息内容" 或 --file <path>' };
  }

  // Auto-authenticate via common_auth (no manual login needed)

  let content = message;
  if (args.file) {
    if (!existsSync(args.file)) {
      return { status: 'error', message: `文件不存在: ${args.file}` };
    }
    content = readFileSync(args.file, 'utf-8').trim();
  }

  const options = {
    model: args.model || process.env.DEFAULT_MODEL || 'deepseek-default',
    thinking: args.thinking || false,
    stream: args.noStream ? false : (args.stream !== undefined ? args.stream : false),
    temperature: args.temperature ? parseFloat(args.temperature) : undefined,
    maxTokens: args.maxTokens ? parseInt(args.maxTokens) : undefined,
    conversationId: args.conversation
  };

  try {
    const result = await sendMessage(content, options);
    return {
      status: 'success',
      message: content.substring(0, 100) + (content.length > 100 ? '...' : ''),
      model: options.model,
      response: result.content,
      thinking: result.thinkingContent,
      messageId: result.messageId,
      conversationId: result.conversationId
    };
  } catch (error) {
    return { status: 'error', message: error.message };
  }
}

async function handleBatch(args) {
  const filePath = args.subcommand === 'batch' ? args.file || args._[1] : args.batch;

  if (!filePath) {
    return { status: 'error', message: '请提供文件路径: deepseek batch <file>' };
  }

  if (!existsSync(filePath)) {
    return { status: 'error', message: `文件不存在: ${filePath}` };
  }

  const content = readFileSync(filePath, 'utf-8');
  const messages = content.split('\n')
    .map(line => line.trim())
    .filter(line => line && !line.startsWith('#'));

  if (messages.length === 0) {
    return { status: 'error', message: '文件中没有有效消息' };
  }

  const options = {
    model: args.model || process.env.DEFAULT_MODEL || 'deepseek-default',
    delay: parseInt(args.delay) || 2000,
    thinking: args.thinking || false
  };

  try {
    const results = await sendBatchMessages(messages, options);
    const successCount = results.filter(r => r.success).length;

    return {
      status: 'success',
      total: messages.length,
      success: successCount,
      failed: messages.length - successCount,
      results: args.json ? results : undefined
    };
  } catch (error) {
    return { status: 'error', message: error.message };
  }
}

async function handleHistory(args) {
  const manager = new ConversationManager();

  try {
    let conversations = await manager.listConversations();

    if (args.search) {
      conversations = conversations.filter(c =>
        c.title?.toLowerCase().includes(args.search.toLowerCase())
      );
    }

    const limit = args.all ? conversations.length : (parseInt(args.limit) || 20);
    const offset = parseInt(args.offset) || 0;
    conversations = conversations.slice(offset, offset + limit);

    return {
      status: 'success',
      count: conversations.length,
      total: conversations.length,
      conversations: conversations.map(c => ({
        id: c.id,
        title: c.title,
        model: c.model,
        createdAt: c.createdAt,
        updatedAt: c.updatedAt,
        messageCount: c.messageCount || 0
      }))
    };
  } catch (error) {
    return { status: 'error', message: error.message };
  }
}

async function handleShow(args) {
  const id = args.subcommand === 'show' ? args.id || args._[1] : args.show;

  if (!id) {
    return { status: 'error', message: '请提供对话 ID: deepseek show <id>' };
  }

  // Validate conversation ID format before authentication
  if (!id.startsWith('conv-')) {
    return { status: 'error', message: `无效的对话 ID 格式: ${id} (应以 'conv-' 开头)` };
  }

  const manager = new ConversationManager();

  try {
    const conversation = await manager.getConversation(id);
    if (!conversation) {
      return { status: 'error', message: `对话不存在: ${id}` };
    }

    return {
      status: 'success',
      conversation: {
        id: conversation.id,
        title: conversation.title,
        model: conversation.model,
        createdAt: conversation.createdAt,
        updatedAt: conversation.updatedAt,
        messages: conversation.messages || []
      }
    };
  } catch (error) {
    return { status: 'error', message: error.message };
  }
}

async function handleDelete(args) {
  const id = args.subcommand === 'delete' ? args.id || args._[1] : args.delete;

  if (!id) {
    return { status: 'error', message: '请提供对话 ID: deepseek delete <id>' };
  }

  // Validate conversation ID format before authentication
  if (!id.startsWith('conv-')) {
    return { status: 'error', message: `无效的对话 ID 格式: ${id} (应以 'conv-' 开头)` };
  }

  const manager = new ConversationManager();

  try {
    await manager.deleteConversation(id);
    return { status: 'success', message: `对话已删除: ${id}` };
  } catch (error) {
    return { status: 'error', message: error.message };
  }
}

async function handleRename(args) {
  const id = args.subcommand === 'rename' ? args._[1] : args.id;
  const title = args.subcommand === 'rename' ? args._[2] : args.title;

  if (!id || !title) {
    return { status: 'error', message: '请提供对话 ID 和新标题: deepseek rename <id> <title>' };
  }

  // Validate conversation ID format before authentication
  if (!id.startsWith('conv-')) {
    return { status: 'error', message: `无效的对话 ID 格式: ${id} (应以 'conv-' 开头)` };
  }

  const manager = new ConversationManager();

  try {
    await manager.renameConversation(id, title);
    return { status: 'success', message: `对话已重命名: ${id} -> "${title}"` };
  } catch (error) {
    return { status: 'error', message: error.message };
  }
}

async function handleClear() {
  const manager = new ConversationManager();

  try {
    await manager.clearConversations();
    return { status: 'success', message: '所有对话历史已清除' };
  } catch (error) {
    return { status: 'error', message: error.message };
  }
}

async function handleContinue(args) {
  const message = args.subcommand === 'continue' ? args.message || args._[1] : args.message;

  if (!message) {
    return { status: 'error', message: '请提供消息内容: deepseek continue "消息内容"' };
  }

  const manager = new ConversationManager();

  try {
    let conversationId = args.conversation;

    if (!conversationId) {
      const recent = await manager.getMostRecentConversation();
      if (!recent) {
        return { status: 'error', message: '没有可继续的对话，请先开始新对话或使用 --conversation 指定' };
      }
      conversationId = recent.id;
    }

    const options = {
      model: args.model || process.env.DEFAULT_MODEL || 'deepseek-default',
      thinking: args.thinking || false,
      stream: args.stream !== undefined ? args.stream : true,
      conversationId
    };

    const result = await sendMessage(message, options);

    return {
      status: 'success',
      conversationId,
      response: result.content,
      thinking: result.thinkingContent,
      messageId: result.messageId
    };
  } catch (error) {
    return { status: 'error', message: error.message };
  }
}

async function handleLogin() {
  try {
    const { ensureAuth } = await import('../common_auth/auto-login.js');
    const auth = await ensureAuth('deepseek');
    return {
      status: 'success',
      message: '登录成功',
      user: auth.user || 'deepseek-user',
      token: auth.token ? '已获取' : '未获取',
      cookiesCount: auth.cookies?.length || 0
    };
  } catch (error) {
    return { status: 'error', message: error.message };
  }
}

async function handleAccount() {
  try {
    const { loadAuth } = await import('../common_auth/auto-login.js');
    const auth = loadAuth('deepseek');
    if (!auth || !auth.cookies || auth.cookies.length === 0) {
      return { status: 'error', message: '未找到有效 session，请先运行: deepseek login' };
    }
    return {
      status: 'success',
      account: {
        user: auth.user || 'deepseek-user',
        token: auth.token || null,
        cookiesCount: auth.cookies.length,
        sessionFile: auth.sessionFile
      }
    };
  } catch (error) {
    return { status: 'error', message: error.message };
  }
}

async function handleModels() {
  const { DeepSeekClient } = await import('./src/deepseek-client.js');
  const client = new DeepSeekClient();

  try {
    const models = await client.getModels();
    return {
      status: 'success',
      models: models.map(m => ({
        id: m.slug,
        name: m.title,
        description: getModelDescription(m.slug)
      }))
    };
  } catch (error) {
    return {
      status: 'success',
      models: [
        { id: 'deepseek-default', name: 'DeepSeek Default', description: '通用对话模型' },
        { id: 'deepseek-reasoner', name: 'DeepSeek Reasoner', description: '深度推理模型，适用于复杂问题' },
        { id: 'deepseek-search', name: 'DeepSeek Search', description: '支持联网搜索' }
      ]
    };
  }
}

function getModelDescription(slug) {
  const descriptions = {
    'deepseek-default': '通用对话模型，平衡性能与速度',
    'deepseek-reasoner': '深度推理模型，适用于复杂问题和数学推理',
    'deepseek-search': '联网搜索模型，支持实时信息检索'
  };
  return descriptions[slug] || 'DeepSeek 模型';
}

async function handleServe(args) {
  const port = parseInt(args.port) || 8000;

  try {
    const { startServer } = await import('./server/deepseek-server.js');
    await startServer(port);
    return { status: 'success', message: `服务器已启动，端口: ${port}` };
  } catch (error) {
    return { status: 'error', message: error.message };
  }
}

async function main() {
  const rawArgs = process.argv.slice(2);
  const args = parseArgs(rawArgs);

  args._ = rawArgs.filter(arg => !arg.startsWith('--'));

  if (args.help || args.h || rawArgs.length === 0) {
    showHelp();
    if (!process.env.VITEST) {
      process.exit(0);
    }
    return;
  }

  const subcommand = args.subcommand || args._[0];

  if (!subcommand) {
    showHelp();
    if (!process.env.VITEST) {
      process.exit(1);
    }
    return;
  }

  let result;

  try {
    switch (subcommand) {
      case 'chat':
        result = await handleChat(args);
        break;
      case 'batch':
        result = await handleBatch(args);
        break;
      case 'history':
        result = await handleHistory(args);
        break;
      case 'show':
        result = await handleShow(args);
        break;
      case 'delete':
        result = await handleDelete(args);
        break;
      case 'rename':
        result = await handleRename(args);
        break;
      case 'clear':
        result = await handleClear();
        break;
      case 'continue':
        result = await handleContinue(args);
        break;
      case 'models':
        result = await handleModels();
        break;
      case 'login':
        result = await handleLogin();
        break;
      case 'account':
        result = await handleAccount();
        break;
      case 'serve':
        result = await handleServe(args);
        break;
      default:
        if (args.message) {
          result = await handleChat(args);
        } else {
          exitError(`未知子命令: ${subcommand}`);
        }
    }

    if (args.json) {
      outputJSON(result);
    } else {
      console.log(formatOutput(result));
    }

    if (result.status === 'error') {
      if (!process.env.VITEST) {
        process.exit(1);
      }
    }
  } catch (error) {
    if (args.json) {
      outputJSON({ status: 'error', message: error.message });
    } else {
      console.error(`❌ 错误: ${error.message}`);
    }
    if (!process.env.VITEST) {
      process.exit(1);
    }
  }
}

function formatOutput(result) {
  if (result.status === 'error') {
    return `❌ ${result.message}`;
  }

  if (result.models) {
    return result.models.map(m => `• ${m.id}\n  ${m.name} - ${m.description}`).join('\n\n');
  }

  if (result.conversations) {
    return result.conversations.map(c =>
      `[${c.id}] ${c.title || '未命名'}\n  模型: ${c.model} | 消息: ${c.messageCount} | 更新时间: ${c.updatedAt || 'N/A'}`
    ).join('\n\n');
  }

  if (result.conversation) {
    const c = result.conversation;
    let output = `📖 ${c.title || '未命名'} [${c.id}]\n`;
    output += `模型: ${c.model}\n`;
    output += `创建: ${c.createdAt || 'N/A'}\n`;
    output += `更新: ${c.updatedAt || 'N/A'}\n\n`;
    if (c.messages && c.messages.length > 0) {
      output += '消息:\n';
      c.messages.forEach((m, i) => {
        output += `  ${i + 1}. [${m.role}] ${m.content.substring(0, 50)}...\n`;
      });
    }
    return output;
  }

  if (result.response) {
    let output = '';
    if (result.thinking) {
      output += '🧠 思考过程:\n' + result.thinking + '\n\n';
    }
    output += '💬 回复:\n' + result.response;
    if (result.conversationId) {
      output += `\n\n📝 对话 ID: ${result.conversationId}`;
    }
    return output;
  }

  if (result.account) {
    const a = result.account;
    let output = '👤 账户信息\n';
    output += `━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━\n`;
    output += `用户: ${a.user}\n`;
    output += `Token: ${a.token || '未设置'}\n`;
    output += `Cookies: ${a.cookiesCount}\n`;
    if (a.sessionFile) output += `Session: ${a.sessionFile}\n`;
    return output;
  }

  if (result.message) {
    return `✅ ${result.message}`;
  }

  return JSON.stringify(result, null, 2);
}

main();
