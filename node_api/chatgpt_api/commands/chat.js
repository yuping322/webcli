import { readFileSync } from 'fs';
import { sendMessage, sendBatchMessages } from '../request/message-sender.js';
import { sendMessageWithBrowser, sendBatchMessagesWithBrowser } from '../request/browser-message-sender.js';

/**
 * 发送聊天消息
 * <cli> chat --message "..." [--model <name>] [--conversation <id>] [--temperature <v>] [--max-tokens <n>] [--stream|--no-stream]
 * <cli> chat --file <path> [--model ...]
 */
export async function chatCommand(args) {
  const options = {
    model: args.model || process.env.DEFAULT_MODEL || 'gpt-4',
    conversationId: args.conversation || null,
    temperature: args.temperature ? parseFloat(args.temperature) : undefined,
    maxTokens: args['max-tokens'] ? parseInt(args['max-tokens']) : undefined,
    stream: args.stream !== false && !args['no-stream']
  };

  const useBrowser = args['use-browser'];
  const keepOpen = args['keep-open'];

  if (args.message) {
    // Single message
    if (useBrowser) {
      return await sendMessageWithBrowser(args.message, { keepOpen });
    } else {
      return await sendMessage(args.message, options);
    }
  } else if (args.file) {
    // Message from file (file upload functionality)
    const content = readFileSync(args.file, 'utf-8').trim();
    console.log(`📄 从文件读取消息: ${args.file}`);
    console.log(`📝 内容长度: ${content.length} 字符`);
    
    if (useBrowser) {
      return await sendMessageWithBrowser(content, { keepOpen });
    } else {
      return await sendMessage(content, options);
    }
  } else {
    console.error('❌ 请指定 --message 或 --file');
    console.log('💡 用法: chat --message "你的消息"');
    console.log('💡 或: chat --file path/to/file.txt');
    process.exit(1);
  }
}

/**
 * 批量发送消息
 * <cli> batch <file> [--model ...] [--delay <ms>]
 */
export async function batchCommand(args, filePath) {
  if (!filePath) {
    console.error('❌ 请提供文件路径');
    console.log('💡 用法: batch <file> [--model <name>] [--delay <ms>]');
    process.exit(1);
  }

  const content = readFileSync(filePath, 'utf-8');
  const messages = content.split('\n')
    .map(line => line.trim())
    .filter(line => line && !line.startsWith('#'));

  if (messages.length === 0) {
    console.error('❌ 文件中没有找到有效消息');
    process.exit(1);
  }

  const options = {
    model: args.model || process.env.DEFAULT_MODEL || 'gpt-4',
    delay: args.delay ? parseInt(args.delay) : 2000
  };

  const useBrowser = args['use-browser'];
  const keepOpen = args['keep-open'];

  console.log(`📦 批量发送 ${messages.length} 条消息...`);

  if (useBrowser) {
    return await sendBatchMessagesWithBrowser(messages, { keepOpen, delay: options.delay });
  } else {
    return await sendBatchMessages(messages, options);
  }
}

/**
 * 继续对话
 * <cli> continue --message "..." | --conversation <id> --message "..."
 */
export async function continueCommand(args) {
  if (!args.message) {
    console.error('❌ 请提供 --message 参数');
    console.log('💡 用法: continue --message "你的消息"');
    console.log('💡 或: continue --conversation <id> --message "你的消息"');
    process.exit(1);
  }

  const options = {
    model: args.model || process.env.DEFAULT_MODEL || 'gpt-4',
    conversationId: args.conversation || null
  };

  if (!options.conversationId) {
    console.log('💡 未指定对话 ID，将创建新对话');
  } else {
    console.log(`💬 继续对话: ${options.conversationId}`);
  }

  const useBrowser = args['use-browser'];
  const keepOpen = args['keep-open'];

  if (useBrowser) {
    return await sendMessageWithBrowser(args.message, { keepOpen });
  } else {
    return await sendMessage(args.message, options);
  }
}
