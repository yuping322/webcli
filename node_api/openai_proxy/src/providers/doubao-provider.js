import { BaseProvider } from './base-provider.js';
import { DoubaoClient } from '../../../doubao_api/request/doubao-client.js';

export class DoubaoProvider extends BaseProvider {
  constructor() {
    super('doubao');
  }

  async _createClient() {
    return new DoubaoClient({});
  }

  async _sendChat(client, { messages, model }) {
    const content = this.extractLastMessage(messages);
    const response = await client.sendMessage({
      message: content,
      stream: false,
      model
    });
    return {
      content: response.content || '',
      messageId: response.messageId || `db-${Date.now()}`,
      model: model || 'doubao-pro'
    };
  }
}
