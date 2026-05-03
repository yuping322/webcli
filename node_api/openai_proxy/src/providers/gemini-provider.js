import { BaseProvider } from './base-provider.js';
import { ensureAuth } from '../../../common_auth/auto-login.js';
import { GeminiClient } from '../../../gemini_api/request/gemini-client.js';

export class GeminiProvider extends BaseProvider {
  constructor() {
    super('gemini');
  }

  async _createClient() {
    const auth = await ensureAuth('gemini');
    return new GeminiClient({ cookies: auth.cookies });
  }

  async _sendChat(client, { messages, model }) {
    const content = this.extractLastMessage(messages);
    const response = await client.sendMessage({
      message: content,
      model: model?.includes('gemini') ? model : 'gemini-pro'
    });
    return {
      content: response.content || '',
      messageId: response.messageId || `gem-${Date.now()}`,
      model: model || 'gemini-pro'
    };
  }
}
