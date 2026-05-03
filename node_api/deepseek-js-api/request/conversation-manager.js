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
    // Public conversations array for test mode - can be set directly
    this.conversations = [];
    // Store default reference to detect test mode
    this._defaultConversations = this.conversations;
  }

  // ---------- local fallback helpers ----------

  _loadLocal() {
    // If public conversations array is set (test mode), use it
    // Check if it's a different reference than the default empty array
    if (this.conversations && this.conversations !== this._defaultConversations) {
      return this.conversations;
    }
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
    // Update public conversations array for test mode
    this.conversations = conversations;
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

  listConversations(options = {}) {
    // In-memory mode (test mode) - work synchronously
    if (this.conversations && this.conversations !== this._defaultConversations) {
      let conversations = [...this.conversations];
      // Sort by updatedAt descending, then by createdAt descending, then by array index (later = first)
      conversations.sort((a, b) => {
        const timeDiff = new Date(b.updatedAt) - new Date(a.updatedAt);
        if (timeDiff !== 0) return timeDiff;
        const createdDiff = new Date(b.createdAt) - new Date(a.createdAt);
        if (createdDiff !== 0) return createdDiff;
        // Final fallback: later index comes first (reverse of array order)
        return this.conversations.indexOf(b) - this.conversations.indexOf(a);
      });
      if (options.search) {
        const query = options.search.toLowerCase();
        conversations = conversations.filter(c => c.title?.toLowerCase().includes(query));
      }
      return conversations;
    }
    // Async API mode - return a Promise
    return this._listConversationsAsync(options);
  }

  async _listConversationsAsync(options = {}) {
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

  getConversation(id) {
    // In-memory mode (test mode) - work synchronously
    if (this.conversations && this.conversations !== this._defaultConversations) {
      return this.conversations.find(c => c.id === id) || null;
    }
    // Async API mode - return a Promise
    return this._getConversationAsync(id);
  }

  async _getConversationAsync(id) {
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

  renameConversation(id, newTitle) {
    // In-memory mode (test mode) - work synchronously
    if (this.conversations && this.conversations !== this._defaultConversations) {
      const conv = this.conversations.find(c => c.id === id);
      if (conv) {
        conv.title = newTitle;
        conv.updatedAt = new Date().toISOString();
        this._saveLocal(this.conversations);
        return conv;
      }
      return null;
    }
    // Async API mode - return a Promise
    return this._renameConversationAsync(id, newTitle);
  }

  async _renameConversationAsync(id, newTitle) {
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

  deleteConversation(id) {
    // In-memory mode (test mode) - work synchronously
    if (this.conversations && this.conversations !== this._defaultConversations) {
      const idx = this.conversations.findIndex(c => c.id === id);
      if (idx >= 0) {
        this.conversations.splice(idx, 1);
        this._saveLocal(this.conversations);
        return true;
      }
      return false;
    }
    // Async API mode - return a Promise
    return this._deleteConversationAsync(id);
  }

  async _deleteConversationAsync(id) {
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

  clearConversations() {
    // In-memory mode (test mode) - work synchronously
    if (this.conversations && this.conversations !== this._defaultConversations) {
      this.conversations = [];
      this._saveLocal([]);
      return true;
    }
    // Async API mode - return a Promise
    return this._clearConversationsAsync();
  }

  async _clearConversationsAsync() {
    this._saveLocal([]);
    return true;
  }

  getMostRecentConversation() {
    // In-memory mode (test mode) - work synchronously
    if (this.conversations && this.conversations !== this._defaultConversations) {
      const sorted = [...this.conversations].sort((a, b) => {
        const timeDiff = new Date(b.updatedAt) - new Date(a.updatedAt);
        if (timeDiff !== 0) return timeDiff;
        const createdDiff = new Date(b.createdAt) - new Date(a.createdAt);
        if (createdDiff !== 0) return createdDiff;
        // Final fallback: later index comes first (reverse of array order)
        return this.conversations.indexOf(b) - this.conversations.indexOf(a);
      });
      return sorted[0] || null;
    }
    // Async API mode - return a Promise
    return this._getMostRecentConversationAsync();
  }

  async _getMostRecentConversationAsync() {
    const conversations = await this._listConversationsAsync({ limit: 1 });
    return conversations[0] || null;
  }

  searchConversations(query) {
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
