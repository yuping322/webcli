import { BaseProvider } from './base-provider.js';

export class MockProvider extends BaseProvider {
  constructor() {
    super('mock');
    this._healthy = true;
  }

  async _createClient() {
    return this;
  }

  async _sendChat(client, { messages, model, stream }) {
    const content = this.extractLastMessage(messages);
    const modelName = model || 'mock-model';
    const responseText = `[Mock ${modelName}] 收到消息："${content.substring(0, 50)}${content.length > 50 ? '...' : ''}"`;

    // Simulate network delay 50-150ms
    await new Promise(r => setTimeout(r, 50 + Math.random() * 100));

    return {
      content: responseText,
      messageId: `mock-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
      model: modelName
    };
  }

  async _healthCheck(client) {
    return true;
  }
}
