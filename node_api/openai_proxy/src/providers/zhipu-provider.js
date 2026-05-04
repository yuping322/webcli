import { BaseProvider } from './base-provider.js';
import { ZhipuClient } from '../../../zhipu-api/src/zhipu-client.js';

export class ZhipuProvider extends BaseProvider {
  constructor() {
    super('zhipu');
  }

  async _createClient() {
    return new ZhipuClient({ useBrowser: true, headless: false });
  }

  async _sendChat(client, { messages, model, stream }) {
    // Zhipu 底层 browser 模式返回完整响应
    const response = await client.sendMessage({
      messages,
      model: model || 'glm-5.1',
      stream: false
    });
    return {
      content: response.content || '',
      messageId: response.request_id || `zhipu-${Date.now()}`,
      model: model || 'glm-5.1'
    };
  }
}
