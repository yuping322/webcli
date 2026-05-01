import { ZhipuClient } from '../src/zhipu-client.js';
import { MultiAccountManager } from '../browser/multi-account-manager.js';

/**
 * Core API client for ZhipuAI
 * Wraps ZhipuClient and adds multi-account support
 */
export class ZhipuApiClient {
  constructor(options = {}) {
    this.options = {
      model: options.model || process.env.DEFAULT_MODEL || 'glm-5.1',
      temperature: options.temperature ?? 1.0,
      max_tokens: options.max_tokens ?? 1024,
      thinking: options.thinking || null,
      useMultiAccount: options.useMultiAccount !== false,
      ...options
    };
    
    this.client = null;
    this.accountManager = null;
    this.currentAccount = null;
  }

  /**
   * Initialize the client with authentication
   */
  async init() {
    if (this.options.useMultiAccount) {
      this.accountManager = new MultiAccountManager();
      this.currentAccount = this.accountManager.getNextAccount();
      
      this.client = new ZhipuClient({
        sessionPath: this.currentAccount?.sessionPath,
        useBrowser: true,
        headless: true,
        ...this.options
      });
    } else {
      this.client = new ZhipuClient({
        useBrowser: true,
        headless: true,
        ...this.options
      });
    }

    await this.client.ensureAuthenticated();
    return this;
  }

  /**
   * Send a single message
   */
  async sendMessage(message, options = {}) {
    if (!this.client) {
      await this.init();
    }

    const sendOptions = {
      model: options.model || this.options.model,
      temperature: options.temperature ?? this.options.temperature,
      max_tokens: options.max_tokens ?? this.options.max_tokens,
      thinking: options.thinking ?? this.options.thinking,
      stream: options.stream || false,
    };

    return await this.client.sendMessage({
      messages: [{ role: 'user', content: message }],
      ...sendOptions
    });
  }

  /**
   * Send batch messages
   */
  async sendBatch(messages, options = {}) {
    const results = [];
    const delay = options.delay || 2000;

    for (let i = 0; i < messages.length; i++) {
      const message = messages[i];
      
      try {
        const response = await this.sendMessage(message, options);
        results.push({ success: true, message, response });

        if (i < messages.length - 1 && delay > 0) {
          await new Promise(resolve => setTimeout(resolve, delay));
        }
      } catch (error) {
        results.push({ success: false, message, error: error.message });
      }
    }

    return results;
  }

  /**
   * Get available models
   */
  async getModels() {
    if (!this.client) {
      await this.init();
    }
    return await this.client.getModels();
  }

  /**
   * Get account info
   */
  async getAccountInfo() {
    if (!this.client) {
      await this.init();
    }
    return await this.client.getAccountInfo();
  }

  /**
   * Get conversation history (limited support)
   */
  async getHistory(options = {}) {
    const { limit = 20, offset = 0, search = null } = options;
    
    return {
      status: 'info',
      message: '智谱AI对话历史请前往 https://chatglm.cn/ 查看',
      limit,
      offset,
      search,
      conversations: []
    };
  }

  /**
   * Get conversation details (limited support)
   */
  async getConversation(id) {
    return {
      status: 'info',
      message: '智谱AI暂不支持远程查看对话详情，请访问 https://chatglm.cn/',
      id
    };
  }

  /**
   * Delete conversation (limited support)
   */
  async deleteConversation(id) {
    return {
      status: 'info',
      message: '智谱AI暂不支持远程删除对话，请访问 https://chatglm.cn/',
      id
    };
  }

  /**
   * Rename conversation (limited support)
   */
  async renameConversation(id, title) {
    return {
      status: 'info',
      message: '智谱AI暂不支持重命名对话，请访问 https://chatglm.cn/',
      id,
      title
    };
  }

  /**
   * Continue a conversation (limited support)
   */
  async continueConversation(conversationId, message, options = {}) {
    return await this.sendMessage(message, options);
  }

  /**
   * Close the client
   */
  async close() {
    if (this.client) {
      await this.client.close();
      this.client = null;
    }
  }
}

/**
 * Factory function to create a client
 */
export async function createClient(options = {}) {
  const client = new ZhipuApiClient(options);
  await client.init();
  return client;
}

/**
 * Quick send message helper
 */
export async function sendMessage(message, options = {}) {
  const client = await createClient(options);
  try {
    const response = await client.sendMessage(message, options);
    return response;
  } finally {
    await client.close();
  }
}

/**
 * Quick batch send helper
 */
export async function sendBatchMessages(messages, options = {}) {
  const client = await createClient(options);
  try {
    const results = await client.sendBatch(messages, options);
    return results;
  } finally {
    await client.close();
  }
}
