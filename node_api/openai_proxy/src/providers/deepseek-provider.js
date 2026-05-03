import { BaseProvider } from './base-provider.js';
import { DeepSeekClient } from '../../../deepseek-js-api/src/deepseek-client.js';

export class DeepSeekProvider extends BaseProvider {
  constructor() {
    super('deepseek');
  }

  async _createClient() {
    return new DeepSeekClient({});
  }

  async _sendChat(client, { messages, model }) {
    const content = this.extractLastMessage(messages);
    const response = await client.sendMessage({
      message: content,
      model: model || 'deepseek-chat',
      stream: false
    });
    return {
      content: response.content || '',
      reasoningContent: response.thinkingContent || '',
      messageId: response.messageId || `ds-${Date.now()}`,
      model: model || 'deepseek-chat'
    };
  }
}
