import { BaseProvider } from './base-provider.js';
import { ensureAuth } from '../../../common_auth/auto-login.js';
import { ChatGPTClient } from '../../../chatgpt_api/request/chatgpt-client.js';

export class ChatGPTProvider extends BaseProvider {
  constructor() {
    super('chatgpt');
  }

  async _createClient() {
    const auth = await ensureAuth('chatgpt');
    return new ChatGPTClient({
      cookies: auth.cookies,
      userAgent: auth.userAgent
    });
  }

  async _sendChat(client, { messages, model, stream }) {
    const content = this.extractLastMessage(messages);
    // ChatGPT 底层无 stream 参数，始终返回完整响应
    const response = await client.sendMessage({
      message: content,
      model: model?.includes('gpt-4') ? 'gpt-4' : 'gpt-3.5-turbo'
    });
    return {
      content: response.content || '',
      messageId: response.messageId || `cgpt-${Date.now()}`,
      model: model || 'gpt-4'
    };
  }
}
