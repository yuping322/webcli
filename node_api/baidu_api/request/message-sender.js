import { BaiduClient } from './baidu-client.js';
import { writeFileSync, existsSync, mkdirSync, appendFileSync } from 'fs';
import { PATHS } from '../paths.js';

export class MessageSender {
  constructor(options = {}) {
    this.client = options.client || new BaiduClient(options);
    this.saveHistory = options.saveHistory !== false;
    this.maxRetries = options.maxRetries || 3;
    this.retryDelay = options.retryDelay || 2000;
    this.requestDelay = options.requestDelay || 1000;
  }

  async sleep(ms) {
    return new Promise(resolve => setTimeout(resolve, ms));
  }

  async sendWithRetry(message, options = {}) {
    let lastError;
    
    for (let attempt = 1; attempt <= this.maxRetries; attempt++) {
      try {
        if (attempt > 1) {
          console.log(`🔄 第 ${attempt}/${this.maxRetries} 次尝试...`);
          await this.sleep(this.retryDelay * (attempt - 1));
        }
        
        const response = await this.client.sendMessage({
          message,
          ...options
        });
        
        return response;
      } catch (error) {
        lastError = error;
        console.warn(`⚠️  尝试 ${attempt} 失败: ${error.message}`);
        
        if (attempt < this.maxRetries) {
          console.log(`⏳ ${this.retryDelay * attempt}ms 后重试...`);
        }
      }
    }
    
    throw lastError;
  }

  async send(message, options = {}) {
    const startTime = Date.now();
    
    // Rate limiting - wait before request
    if (this.requestDelay > 0) {
      await this.sleep(this.requestDelay);
    }

    try {
      const response = await this.sendWithRetry(message, options);
      const duration = Date.now() - startTime;

      console.log('');
      console.log('━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━');
      console.log('📨 文心一言 响应:');
      console.log('━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━');
      console.log(response.content);
      console.log('━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━');
      console.log(`⏱️  耗时: ${(duration / 1000).toFixed(2)}s`);
      console.log(`🤖 模型: ${response.model || options.model || 'unknown'}`);
      console.log(`🆔 消息 ID: ${response.messageId || 'unknown'}`);
      console.log('');

      if (this.saveHistory) {
        this.saveToHistory({
          timestamp: new Date().toISOString(),
          message,
          response: response.content,
          model: response.model,
          messageId: response.messageId,
          duration
        });
      }

      return response;

    } catch (error) {
      console.error('');
      console.error('━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━');
      console.error('❌ 发送失败 (已重试所有次数)');
      console.error('━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━');
      console.error(error.message);
      console.error('');
      throw error;
    }
  }

  async sendBatch(messages, options = {}) {
    const results = [];
    const { delay = 3000, continueOnError = true } = options;

    if (messages.length === 0) {
      console.log('📭 没有消息需要发送');
      return results;
    }

    console.log(`📦 批量发送 ${messages.length} 条消息...`);
    console.log(`⏱️  请求间隔: ${this.requestDelay}ms, 批次间隔: ${delay}ms, 最大重试: ${this.maxRetries}`);
    console.log('');

    for (let i = 0; i < messages.length; i++) {
      const message = messages[i];
      console.log(`\n[${i + 1}/${messages.length}] 📝 ${message.slice(0, 50)}${message.length > 50 ? '...' : ''}`);

      try {
        const response = await this.send(message, options);
        results.push({ success: true, message, response, index: i });
        console.log(`✅ [${i + 1}] 发送成功`);

        if (i < messages.length - 1 && delay > 0) {
          console.log(`⏳ 等待 ${delay / 1000}s 后继续...`);
          await this.sleep(delay);
        }

      } catch (error) {
        results.push({ success: false, message, error: error.message, index: i });
        console.error(`❌ [${i + 1}] 发送失败: ${error.message}`);
        
        if (!continueOnError) {
          console.error('🛑 遇到错误，停止批量发送');
          break;
        }
        
        if (i < messages.length - 1 && delay > 0) {
          console.log(`⏳ 等待 ${delay / 1000}s 后继续...`);
          await this.sleep(delay);
        }
      }
    }

    const successCount = results.filter(r => r.success).length;
    const failCount = results.length - successCount;
    
    console.log('');
    console.log('━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━');
    console.log('📊 批量发送完成');
    console.log('━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━');
    console.log(`✅ 成功: ${successCount}/${results.length}`);
    if (failCount > 0) {
      console.log(`❌ 失败: ${failCount}/${results.length}`);
      const failedIndices = results.filter(r => !r.success).map(r => r.index + 1);
      console.log(`   失败项: [${failedIndices.join(', ')}]`);
    }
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
  try {
    return await sender.send(message, options);
  } finally {
    await sender.client.close().catch(() => {});
  }
}

export async function sendBatchMessages(messages, options = {}) {
  const sender = new MessageSender(options);
  try {
    return await sender.sendBatch(messages, options);
  } finally {
    await sender.client.close().catch(() => {});
  }
}
