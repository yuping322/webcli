/**
 * Conversation Manager for DeepSeek
 * 通过 DeepSeek API 获取真实对话历史
 */

import { readFileSync, writeFileSync, existsSync, mkdirSync } from 'fs';
import { join } from 'path';
import { PATHS } from '../paths.js';
import { DeepSeekClient } from '../src/deepseek-client.js';

const CONVERSATIONS_FILE = PATHS.conversationsFile || join(PATHS.data || './data', 'conversations.json');

export class ConversationManager {
  constructor(options = {}) {
    this.client = options.client || new DeepSeekClient(options);
    this.useLocalFallback = options.useLocalFallback !== false;
    this._localCache = null;
  }

  // ---------- local fallback helpers ----------

  _loadLocal() {
    if (this._localCache !== null) return this._localCache;
    try {
      if (existsSync(CONVERSATIONS_FILE)) {
        const data = JSON.parse(readFileSync(CONVERSATIONS_FILE, 'utf-8'));
        this._localCache = data.conversations || [];
        return this._localCache;
      }
    } catch {}
    this._localCache = [];
    return this._localCache;
  }

  _saveLocal(conversations) {
    try {
      const dataDir = PATHS.data || './data';
      if (!existsSync(dataDir)) mkdirSync(dataDir, { recursive: true });
      writeFileSync(CONVERSATIONS_FILE, JSON.stringify({
        conversations,
        updatedAt: new Date().toISOString()
      }, null, 2));
      this._localCache = conversations;
    } catch (error) {
      console.warn('[ConversationManager] Local save failed:', error.message);
    }
  }

  // ---------- API methods ----------

  async listConversations(options = {}) {
    try {
      const result = await this.client.getConversations(options);
      // Normalize API response to common format
      const conversations = (result.items || []).map(item => ({
        id: item.id || item.chat_session_id || item.session_id,
        title: item.title || item.name || '未命名对话',
        model: item.model || 'deepseek-default',
        createdAt: item.created_at || item.createdAt || new Date().toISOString(),
        updatedAt: item.updated_at || item.updatedAt || new Date().toISOString(),
        messageCount: item.message_count || item.msg_count || 0,
        ...item
      }));

      if (options.search) {
        const query = options.search.toLowerCase();
        return conversations.filter(c => c.title?.toLowerCase().includes(query));
      }

      return conversations;
    } catch (e) {
      if (this.useLocalFallback) {
        console.warn('[ConversationManager] API unavailable, using local fallback:', e.message);
        return this._loadLocal();
      }
      throw e;
    }
  }

  async getConversation(id) {
    try {
      return await this.client.getConversation(id);
    } catch (e) {
      if (this.useLocalFallback) {
        console.warn('[ConversationManager] API unavailable, using local fallback:', e.message);
        return this._loadLocal().find(c => c.id === id) || null;
      }
      throw e;
    }
  }

  async renameConversation(id, newTitle) {
    // DeepSeek API may not support rename via API; update local cache only
    const local = this._loadLocal();
    const conv = local.find(c => c.id === id);
    if (conv) {
      conv.title = newTitle;
      conv.updatedAt = new Date().toISOString();
      this._saveLocal(local);
      return conv;
    }
    return null;
  }

  async deleteConversation(id) {
    try {
      return await this.client.deleteConversation(id);
    } catch (e) {
      if (this.useLocalFallback) {
        console.warn('[ConversationManager] API delete failed, using local fallback:', e.message);
        const local = this._loadLocal();
        const idx = local.findIndex(c => c.id === id);
        if (idx >= 0) {
          local.splice(idx, 1);
          this._saveLocal(local);
          return { success: true, conversationId: id };
        }
      }
      throw e;
    }
  }

  async clearConversations() {
    this._saveLocal([]);
    return true;
  }

  async getMostRecentConversation() {
    const conversations = await this.listConversations({ limit: 1 });
    return conversations[0] || null;
  }

  async searchConversations(query) {
    return this.listConversations({ search: query });
  }

  createConversation(title, model = 'deepseek-default') {
    const local = this._loadLocal();
    const conv = {
      id: 'conv-' + Date.now() + '-' + Math.random().toString(36).slice(2, 8),
      title: title || '未命名对话',
      model,
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
      messageCount: 0,
      messages: []
    };
    local.push(conv);
    this._saveLocal(local);
    return conv;
  }

  addMessage(conversationId, role, content) {
    const local = this._loadLocal();
    const conv = local.find(c => c.id === conversationId);
    if (!conv) return null;
    const msg = {
      role,
      content,
      timestamp: new Date().toISOString()
    };
    if (!conv.messages) conv.messages = [];
    conv.messages.push(msg);
    conv.messageCount = conv.messages.length;
    conv.updatedAt = new Date().toISOString();
    this._saveLocal(local);
    return msg;
  }

  getConversationStats() {
    const conversations = this._loadLocal();
    const total = conversations.length;
    const totalMessages = conversations.reduce((sum, c) => sum + (c.messageCount || 0), 0);
    const modelStats = {};
    conversations.forEach(c => {
      const model = c.model || 'unknown';
      modelStats[model] = (modelStats[model] || 0) + 1;
    });
    return { totalConversations: total, totalMessages, modelStats, lastUpdated: conversations[0]?.updatedAt || null };
  }

  exportConversations(format = 'json') {
    const conversations = this._loadLocal();
    if (format === 'json') {
      return JSON.stringify({ conversations, exportedAt: new Date().toISOString() }, null, 2);
    }
    if (format === 'markdown') {
      let md = '# DeepSeek 对话导出\n\n';
      conversations.forEach(c => {
        md += `## ${c.title} [${c.id}]\n\n`;
        md += `- 模型: ${c.model}\n`;
        md += `- 创建: ${c.createdAt}\n`;
        md += `- 更新: ${c.updatedAt}\n\n`;
        if (c.messages && c.messages.length > 0) {
          c.messages.forEach(m => {
            md += `### ${m.role === 'user' ? '👤 用户' : '🤖 助手'} (${m.timestamp})\n\n`;
            md += `${m.content}\n\n`;
          });
        }
        md += '---\n\n';
      });
      return md;
    }
    return null;
  }
}

export default ConversationManager;
