import { BaseProvider } from './base-provider.js';
import { ChatGLMClient } from '../../../chatglm/src/chatglm-client.js';

export class ChatGLMProvider extends BaseProvider {
  constructor() {
    super('chatglm');
  }

  async _createClient() {
    return new ChatGLMClient({ useBrowser: true, headless: false });
  }

  async _sendChat(client, { messages, model, stream }) {
    // ChatGLM 底层 browser 模式返回完整响应
    const response = await client.sendMessage({
      messages,
      model: model || 'glm-5.1',
      stream: false
    });
    return {
      content: response.content || '',
      messageId: response.request_id || `chatglm-${Date.now()}`,
      model: model || 'glm-5.1'
    };
  }
}
