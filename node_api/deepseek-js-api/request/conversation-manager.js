/**
 * Conversation Manager for DeepSeek
 * 对话历史管理
 */

import { readFileSync, writeFileSync, existsSync, mkdirSync } from 'fs';
import { join } from 'path';
import { PATHS } from '../paths.js';

const CONVERSATIONS_FILE = PATHS.conversationsFile || join(PATHS.data || './data', 'conversations.json');

export class ConversationManager {
  constructor(options = {}) {
    this.conversations = [];
    this.loadConversations();
  }

  loadConversations() {
    try {
      if (existsSync(CONVERSATIONS_FILE)) {
        const data = JSON.parse(readFileSync(CONVERSATIONS_FILE, 'utf-8'));
        this.conversations = data.conversations || [];
      }
    } catch (error) {
      console.warn('[ConversationManager] Failed to load conversations:', error.message);
      this.conversations = [];
    }
  }

  saveConversations() {
    try {
      const dataDir = PATHS.data || './data';
      if (!existsSync(dataDir)) {
        mkdirSync(dataDir, { recursive: true });
      }

      writeFileSync(CONVERSATIONS_FILE, JSON.stringify({
        conversations: this.conversations,
        updatedAt: new Date().toISOString()
      }, null, 2));
    } catch (error) {
      console.warn('[ConversationManager] Failed to save conversations:', error.message);
    }
  }

  createConversation(title = '未命名对话', model = 'deepseek-default') {
    const conversation = {
      id: `conv-${Date.now()}-${Math.random().toString(36).substring(2, 9)}`,
      title,
      model,
      messages: [],
      messageCount: 0,
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString()
    };

    this.conversations.unshift(conversation);
    this.saveConversations();
    return conversation;
  }

  getConversation(id) {
    return this.conversations.find(c => c.id === id) || null;
  }

  updateConversation(id, updates) {
    const conversation = this.getConversation(id);
    if (conversation) {
      Object.assign(conversation, updates, { updatedAt: new Date().toISOString() });
      this.saveConversations();
      return conversation;
    }
    return null;
  }

  renameConversation(id, newTitle) {
    return this.updateConversation(id, { title: newTitle });
  }

  deleteConversation(id) {
    const index = this.conversations.findIndex(c => c.id === id);
    if (index >= 0) {
      this.conversations.splice(index, 1);
      this.saveConversations();
      return true;
    }
    return false;
  }

  clearConversations() {
    this.conversations = [];
    this.saveConversations();
    return true;
  }

  listConversations(options = {}) {
    let result = [...this.conversations];

    if (options.search) {
      const query = options.search.toLowerCase();
      result = result.filter(c =>
        c.title?.toLowerCase().includes(query) ||
        c.messages?.some(m => m.content?.toLowerCase().includes(query))
      );
    }

    result.sort((a, b) => new Date(b.updatedAt) - new Date(a.updatedAt));

    if (options.limit) {
      result = result.slice(0, options.limit);
    }

    return result;
  }

  getMostRecentConversation() {
    if (this.conversations.length === 0) {
      return null;
    }
    return this.conversations.sort((a, b) =>
      new Date(b.updatedAt) - new Date(a.updatedAt)
    )[0];
  }

  addMessage(conversationId, role, content, metadata = {}) {
    const conversation = this.getConversation(conversationId);
    if (!conversation) {
      return null;
    }

    const message = {
      id: `msg-${Date.now()}-${Math.random().toString(36).substring(2, 9)}`,
      role,
      content,
      timestamp: new Date().toISOString(),
      ...metadata
    };

    if (!conversation.messages) {
      conversation.messages = [];
    }

    conversation.messages.push(message);
    conversation.messageCount = conversation.messages.length;
    conversation.updatedAt = new Date().toISOString();

    if (conversation.messages.length === 1 && role === 'user') {
      conversation.title = content.substring(0, 50) + (content.length > 50 ? '...' : '');
    }

    this.saveConversations();
    return message;
  }

  searchConversations(query) {
    return this.listConversations({ search: query });
  }

  getConversationStats() {
    const total = this.conversations.length;
    const totalMessages = this.conversations.reduce((sum, c) => sum + (c.messageCount || 0), 0);

    const modelStats = {};
    this.conversations.forEach(c => {
      const model = c.model || 'unknown';
      modelStats[model] = (modelStats[model] || 0) + 1;
    });

    return {
      totalConversations: total,
      totalMessages,
      modelStats,
      lastUpdated: this.conversations[0]?.updatedAt || null
    };
  }

  exportConversations(format = 'json') {
    if (format === 'json') {
      return JSON.stringify({
        conversations: this.conversations,
        exportedAt: new Date().toISOString()
      }, null, 2);
    }

    if (format === 'markdown') {
      let md = '# DeepSeek 对话导出\n\n';
      this.conversations.forEach(c => {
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
