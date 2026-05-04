import { BaseProvider } from './base-provider.js';
import { KimiClient } from '../../../kimi_api/request/kimi-client.js';

export class KimiProvider extends BaseProvider {
  constructor() {
    super('kimi');
  }

  async _createClient() {
    return new KimiClient({});
  }

  async _sendChat(client, { messages, model, stream }) {
    const content = this.extractLastMessage(messages);
    // Kimi 底层 stream=true 时内部读取完整 buffer 并解析为完整响应
    const response = await client.sendMessage({
      message: content,
      stream: false   // 始终获取完整响应，由上层模拟 SSE
    });
    return {
      content: response.content || '',
      messageId: response.messageId || `kimi-${Date.now()}`,
      model: model || 'moonshot-v1-8k'
    };
  }
}
