import { BaseProvider } from './base-provider.js';
import { VolcengineClient } from '../../../volcengine_api/request/volcengine-client.js';

export class VolcengineProvider extends BaseProvider {
  constructor() {
    super('volcengine');
  }

  async _createClient() {
    return new VolcengineClient({});
  }

  async _sendChat(client, { messages, model, stream }) {
    const content = this.extractLastMessage(messages);
    // Volcengine 底层使用 Playwright 返回完整响应
    const response = await client.sendMessage({
      message: content,
      model,
      stream: false
    });
    return {
      content: response.content || '',
      messageId: response.messageId || `volc-${Date.now()}`,
      model: model || 'volcengine-chat'
    };
  }
}
