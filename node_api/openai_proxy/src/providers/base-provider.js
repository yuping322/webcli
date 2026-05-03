import { withRetry } from '../utils/retry.js';
import { getProviderCapabilities } from '../config.js';

export class BaseProvider {
  constructor(name) {
    this.name = name;
    this._client = null;
    this._healthy = false;
    this._lastError = null;
    this._capabilities = getProviderCapabilities(name);
  }

  async getClient() {
    if (!this._client) {
      this._client = await this._createClient();
    }
    return this._client;
  }

  async _createClient() {
    throw new Error('Must implement _createClient');
  }

  supportsStream() {
    return this._capabilities.supportsStream;
  }

  requiresAuth() {
    return this._capabilities.requiresAuth;
  }

  isAuthError(error) {
    if (!error || !error.message) return false;
    const msg = error.message.toLowerCase();
    return msg.includes('authentication') || msg.includes('unauthorized') || msg.includes('login') ||
           msg.includes('session') || msg.includes('认证') || msg.includes('登录') ||
           msg.includes('auth') || msg.includes('403') || msg.includes('401');
  }

  async sendChat({ messages, model, stream = false }) {
    const client = await this.getClient();
    return await withRetry(
      () => this._sendChat(client, { messages, model, stream }),
      { name: `${this.name}.sendChat`, maxRetries: 1, retryAuth: false }
    );
  }

  async _sendChat(client, { messages, model, stream }) {
    throw new Error('Must implement _sendChat');
  }

  async healthCheck() {
    try {
      const client = await this.getClient();
      await this._healthCheck(client);
      this._healthy = true;
      this._lastError = null;
      return { status: 'ok', latency: 0 };
    } catch (error) {
      this._healthy = false;
      this._lastError = error.message;
      return { status: 'error', error: error.message };
    }
  }

  async _healthCheck(client) {
    // Default: try to get models or just return ok
    return true;
  }

  isHealthy() {
    return this._healthy;
  }

  extractLastMessage(messages) {
    const userMessages = messages.filter(m => m.role === 'user');
    const last = userMessages[userMessages.length - 1];
    return last?.content || '';
  }

  joinMessages(messages) {
    return messages.map(m => m.content).filter(Boolean).join('\n');
  }
}
