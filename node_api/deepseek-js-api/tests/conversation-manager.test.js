import { describe, it, expect, beforeEach, vi } from 'vitest';
import { ConversationManager } from '../request/conversation-manager.js';

describe('ConversationManager', () => {
  let manager;

  beforeEach(() => {
    manager = new ConversationManager();
    manager.conversations = [];
  });

  it('should create a conversation', () => {
    const conv = manager.createConversation('Test Conversation', 'deepseek-default');
    expect(conv).toBeDefined();
    expect(conv.title).toBe('Test Conversation');
    expect(conv.model).toBe('deepseek-default');
    expect(conv.id).toBeDefined();
  });

  it('should get a conversation by id', () => {
    const conv = manager.createConversation('Test', 'deepseek-default');
    const found = manager.getConversation(conv.id);
    expect(found).toBeDefined();
    expect(found.id).toBe(conv.id);
  });

  it('should return null for non-existent conversation', () => {
    const found = manager.getConversation('non-existent-id');
    expect(found).toBeNull();
  });

  it('should rename a conversation', () => {
    const conv = manager.createConversation('Old Title', 'deepseek-default');
    const updated = manager.renameConversation(conv.id, 'New Title');
    expect(updated.title).toBe('New Title');
  });

  it('should delete a conversation', () => {
    const conv = manager.createConversation('To Delete', 'deepseek-default');
    const result = manager.deleteConversation(conv.id);
    expect(result).toBe(true);
    expect(manager.getConversation(conv.id)).toBeNull();
  });

  it('should list conversations sorted by updatedAt', () => {
    const conv1 = manager.createConversation('First', 'deepseek-default');
    const conv2 = manager.createConversation('Second', 'deepseek-reasoner');
    const list = manager.listConversations();
    expect(list.length).toBe(2);
    expect(list[0].id).toBe(conv2.id);
  });

  it('should search conversations', () => {
    manager.createConversation('JavaScript Tips', 'deepseek-default');
    manager.createConversation('Python Guide', 'deepseek-default');
    const results = manager.listConversations({ search: 'javascript' });
    expect(results.length).toBe(1);
    expect(results[0].title).toContain('JavaScript');
  });

  it('should clear all conversations', () => {
    manager.createConversation('One', 'deepseek-default');
    manager.createConversation('Two', 'deepseek-default');
    manager.clearConversations();
    expect(manager.listConversations().length).toBe(0);
  });

  it('should get most recent conversation', () => {
    manager.createConversation('First', 'deepseek-default');
    const second = manager.createConversation('Second', 'deepseek-default');
    const recent = manager.getMostRecentConversation();
    expect(recent.id).toBe(second.id);
  });

  it('should add messages to conversation', () => {
    const conv = manager.createConversation('Test', 'deepseek-default');
    const msg = manager.addMessage(conv.id, 'user', 'Hello');
    expect(msg).toBeDefined();
    expect(msg.role).toBe('user');
    expect(msg.content).toBe('Hello');

    const updated = manager.getConversation(conv.id);
    expect(updated.messageCount).toBe(1);
  });

  it('should get conversation stats', () => {
    manager.createConversation('One', 'deepseek-default');
    manager.createConversation('Two', 'deepseek-reasoner');
    const stats = manager.getConversationStats();
    expect(stats.totalConversations).toBe(2);
    expect(stats.modelStats['deepseek-default']).toBe(1);
    expect(stats.modelStats['deepseek-reasoner']).toBe(1);
  });
});
