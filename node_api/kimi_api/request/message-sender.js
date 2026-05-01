import { KimiClient } from './kimi-client.js';
import { existsSync, mkdirSync, appendFileSync } from 'fs';
import { PATHS } from '../paths.js';

export class MessageSender {
  constructor(options = {}) {
    this.client = new KimiClient(options);
    this.saveHistory = options.saveHistory !== false;
    this.maxRetries = options.retries || 3;
    this.retryDelay = options.retryDelay || 2000;
  }

  async send(message, options = {}) {
    const startTime = Date.now();
    let lastError;

    for (let attempt = 1; attempt <= this.maxRetries; attempt++) {
      try {
        if (attempt > 1) {
          console.log(`🔄 重试发送消息 (尝试 ${attempt}/${this.maxRetries})...`);
          await new Promise(resolve => setTimeout(resolve, this.retryDelay * (attempt - 1)));
        }

        const response = await this.client.sendMessage({
          message,
          ...options
        });

        const duration = Date.now() - startTime;

        console.log('');
        console.log('━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━');
        console.log('📨 Kimi 响应:');
        console.log('━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━');
        console.log(response.content);
        console.log('━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━');
        console.log(`⏱️  耗时: ${(duration / 1000).toFixed(2)}s`);
        console.log(`🤖 模型: ${response.model || options.model || 'unknown'}`);
        console.log(`🆔 对话 ID: ${response.conversationId || 'new'}`);
        console.log('');

        if (this.saveHistory) {
          this.saveToHistory({
            timestamp: new Date().toISOString(),
            message,
            response: response.content,
            model: response.model,
            conversationId: response.conversationId,
            messageId: response.messageId,
            duration
          });
        }

        return response;

      } catch (error) {
        lastError = error;
        console.warn(`⚠️  发送失败 (尝试 ${attempt}/${this.maxRetries}): ${error.message}`);
        
        if (attempt === this.maxRetries) {
          console.error('');
          console.error('━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━');
          console.error('❌ 发送失败 - 已耗尽所有重试次数');
          console.error('━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━');
          console.error(lastError.message);
          console.error('');
          throw lastError;
        }
      }
    }
  }

  async sendBatch(messages, options = {}) {
    const results = [];
    const { delay = 2000 } = options;

    console.log(`📦 批量发送 ${messages.length} 条消息...`);
    console.log('');

    for (let i = 0; i < messages.length; i++) {
      const message = messages[i];
      console.log(`[${i + 1}/${messages.length}] 发送消息...`);

      try {
        const response = await this.send(message, options);
        results.push({ success: true, message, response });

        if (i < messages.length - 1 && delay > 0) {
          console.log(`⏳ 等待 ${delay / 1000}s...`);
          await new Promise(resolve => setTimeout(resolve, delay));
        }

      } catch (error) {
        results.push({ success: false, message, error: error.message });
      }
    }

    const successCount = results.filter(r => r.success).length;
    console.log('');
    console.log('━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━');
    console.log('📊 批量发送完成');
    console.log('━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━');
    console.log(`✅ 成功: ${successCount}/${messages.length}`);
    console.log(`❌ 失败: ${messages.length - successCount}/${messages.length}`);
    console.log('');

    return results;
  }

  saveToHistory(record) {
    try {
      if (!existsSync(PATHS.data)) {
        mkdirSync(PATHS.data, { recursive: true });
      }

      const filename = `history-${new Date().toISOString().split('T')[0]}.jsonl`;
      const filepath = `${PATHS.data}/${filename}`;

      const line = JSON.stringify(record) + '\n';
      appendFileSync(filepath, line, 'utf-8');

    } catch (error) {
      console.warn('⚠️  保存历史记录失败:', error.message);
    }
  }
}

export async function sendMessage(message, options = {}) {
  const sender = new MessageSender(options);
  return await sender.send(message, options);
}

export async function sendBatchMessages(messages, options = {}) {
  const sender = new MessageSender(options);
  return await sender.sendBatch(messages, options);
}
