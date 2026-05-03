import { ChatGLMClient } from '../src/chatglm-client.js';
import { existsSync, mkdirSync, appendFileSync } from 'fs';
import { PATHS } from '../paths.js';

export class MessageSender {
  constructor(options = {}) {
    this.client = new ChatGLMClient(options);
    this.saveHistory = options.saveHistory !== false;
  }

  async send(message, options = {}) {
    const startTime = Date.now();

    try {
      const response = await this.client.sendMessage({
        messages: [{ role: 'user', content: message }],
        model: options.model || process.env.DEFAULT_MODEL || 'glm-5.1',
        stream: false,
        temperature: options.temperature ?? 1.0,
        max_tokens: options.max_tokens ?? 1024,
        thinking: options.thinking || null,
      });

      const duration = Date.now() - startTime;

      console.log('');
      console.log('━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━');
      console.log('📨 ChatGLM 响应:');
      console.log('━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━');
      console.log(response.content);
      if (response.reasoning_content) {
        console.log('');
        console.log('💭 思考过程:');
        console.log(response.reasoning_content);
      }
      console.log('━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━');
      console.log(`⏱️  耗时: ${(duration / 1000).toFixed(2)}s`);
      console.log(`🤖 模型: ${response.model || options.model || 'unknown'}`);
      console.log(`🆔 请求 ID: ${response.request_id || 'N/A'}`);
      console.log('');

      if (this.saveHistory) {
        this.saveToHistory({
          timestamp: new Date().toISOString(),
          message,
          response: response.content,
          reasoning_content: response.reasoning_content,
          model: response.model,
          requestId: response.request_id,
          duration
        });
      }

      return response;

    } catch (error) {
      console.error('');
      console.error('━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━');
      console.error('❌ 发送失败');
      console.error('━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━');
      console.error(error.message);
      console.error('');
      throw error;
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
