import { BaseProvider } from './base-provider.js';
import { DeepSeekClient } from '../../../deepseek-js-api/src/deepseek-client.js';

export class DeepSeekProvider extends BaseProvider {
  constructor() {
    super('deepseek');
  }

  async _createClient() {
    return new DeepSeekClient({});
  }

  async _sendChat(client, { messages, model, stream }) {
    const content = this.extractLastMessage(messages);
    // DeepSeek stream=true 返回 axios stream，由上层统一模拟 SSE
    const response = await client.sendMessage({
      message: content,
      model: model || 'deepseek-chat',
      stream: false   // 始终获取完整响应
    });
    return {
      content: response.content || '',
      reasoningContent: response.thinkingContent || '',
      messageId: response.messageId || `ds-${Date.now()}`,
      model: model || 'deepseek-chat'
    };
  }
}
