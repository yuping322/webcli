import { BaseProvider } from './base-provider.js';
import { KimiClient } from '../../../kimi_api/request/kimi-client.js';

export class KimiProvider extends BaseProvider {
  constructor() {
    super('kimi');
  }

  async _createClient() {
    return new KimiClient({});
  }

  async _sendChat(client, { messages, model }) {
    const content = this.extractLastMessage(messages);
    const response = await client.sendMessage({
      message: content,
      stream: false
    });
    return {
      content: response.content || '',
      messageId: response.messageId || `kimi-${Date.now()}`,
      model: model || 'moonshot-v1-8k'
    };
  }
}
