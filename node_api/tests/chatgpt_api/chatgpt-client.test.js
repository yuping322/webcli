import { describe, it, vi, expect } from 'vitest';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));

describe('ChatGPTClient - utility methods', () => {
  describe('generateId', () => {
    it('should generate UUID format', async () => {
      const { ChatGPTClient } = await import('../../chatgpt_api/request/chatgpt-client.js');
      
      const client = new ChatGPTClient();
      const id = client.generateId();
      
      expect(id.length).toBe(36);
      expect(id.includes('-')).toBe(true);
    });

    it('should generate unique IDs', async () => {
      const { ChatGPTClient } = await import('../../chatgpt_api/request/chatgpt-client.js?cachebuster=' + Date.now());
      
      const client = new ChatGPTClient();
      const ids = new Set();
      
      for (let i = 0; i < 100; i++) {
        ids.add(client.generateId());
      }
      
      expect(ids.size).toBe(100);
    });

    it('should have version 4 in UUID', async () => {
      const { ChatGPTClient } = await import('../../chatgpt_api/request/chatgpt-client.js?cachebuster=' + Date.now());
      
      const client = new ChatGPTClient();
      const id = client.generateId();
      
      expect(id.charAt(14)).toBe('4');
    });

    it('should have valid variant in UUID', async () => {
      const { ChatGPTClient } = await import('../../chatgpt_api/request/chatgpt-client.js?cachebuster=' + Date.now());
      
      const client = new ChatGPTClient();
      const id = client.generateId();
      
      const variantChar = id.charAt(19);
      expect(['8', '9', 'a', 'b'].includes(variantChar)).toBe(true);
    });
  });

  describe('parseSSEResponse', () => {
    it('should parse valid SSE response', async () => {
      const { ChatGPTClient } = await import('../../chatgpt_api/request/chatgpt-client.js?cachebuster=' + Date.now());
      
      const client = new ChatGPTClient();
      const text = 'data: {"conversation_id":"conv-1","message":{"id":"msg-1","content":{"parts":["Hello"]},"metadata":{"model_slug":"gpt-4"}}}\ndata: [DONE]';
      
      const result = client.parseSSEResponse(text);
      
      expect(result.conversationId).toBe('conv-1');
      expect(result.messageId).toBe('msg-1');
      expect(result.content).toBe('Hello');
      expect(result.model).toBe('gpt-4');
    });

    it('should handle empty response', async () => {
      const { ChatGPTClient } = await import('../../chatgpt_api/request/chatgpt-client.js?cachebuster=' + Date.now());
      
      const client = new ChatGPTClient();
      const result = client.parseSSEResponse('');
      
      expect(result.conversationId).toBe(null);
      expect(result.messageId).toBe(null);
      expect(result.content).toBe('');
    });

    it('should handle response with only [DONE]', async () => {
      const { ChatGPTClient } = await import('../../chatgpt_api/request/chatgpt-client.js?cachebuster=' + Date.now());
      
      const client = new ChatGPTClient();
      const result = client.parseSSEResponse('data: [DONE]');
      
      expect(result.conversationId).toBe(null);
      expect(result.messageId).toBe(null);
      expect(result.content).toBe('');
    });

    it('should skip invalid JSON lines', async () => {
      const { ChatGPTClient } = await import('../../chatgpt_api/request/chatgpt-client.js?cachebuster=' + Date.now());
      
      const client = new ChatGPTClient();
      const text = 'data: invalid json\ndata: {"conversation_id":"conv-2"}\ndata: [DONE]';
      
      const result = client.parseSSEResponse(text);
      
      expect(result.conversationId).toBe('conv-2');
    });

    it('should handle multiple content parts', async () => {
      const { ChatGPTClient } = await import('../../chatgpt_api/request/chatgpt-client.js?cachebuster=' + Date.now());
      
      const client = new ChatGPTClient();
      const text = 'data: {"message":{"content":{"parts":["Hello"," World"]}}}\ndata: [DONE]';
      
      const result = client.parseSSEResponse(text);
      
      expect(result.content).toBe('Hello World');
    });

    it('should handle response without message', async () => {
      const { ChatGPTClient } = await import('../../chatgpt_api/request/chatgpt-client.js?cachebuster=' + Date.now());
      
      const client = new ChatGPTClient();
      const text = 'data: {"conversation_id":"conv-3"}\ndata: [DONE]';
      
      const result = client.parseSSEResponse(text);
      
      expect(result.conversationId).toBe('conv-3');
      expect(result.messageId).toBe(null);
      expect(result.content).toBe('');
    });

    it('should preserve raw response', async () => {
      const { ChatGPTClient } = await import('../../chatgpt_api/request/chatgpt-client.js?cachebuster=' + Date.now());
      
      const client = new ChatGPTClient();
      const text = 'data: {"test":1}\ndata: [DONE]';
      
      const result = client.parseSSEResponse(text);
      
      expect(result.rawResponse).toBe(text);
    });

    it('should handle lines without data prefix', async () => {
      const { ChatGPTClient } = await import('../../chatgpt_api/request/chatgpt-client.js?cachebuster=' + Date.now());
      
      const client = new ChatGPTClient();
      const text = ': comment line\ndata: {"conversation_id":"conv-4"}\ndata: [DONE]';
      
      const result = client.parseSSEResponse(text);
      
      expect(result.conversationId).toBe('conv-4');
    });

    it('should handle multiple messages', async () => {
      const { ChatGPTClient } = await import('../../chatgpt_api/request/chatgpt-client.js?cachebuster=' + Date.now());
      
      const client = new ChatGPTClient();
      const text = 'data: {"conversation_id":"conv"}\ndata: {"message":{"id":"m1","content":{"parts":["Part1"]}}}\ndata: {"message":{"id":"m2","content":{"parts":["Part2"]}}}\ndata: [DONE]';
      
      const result = client.parseSSEResponse(text);
      
      expect(result.content).toBe('Part2');
    });
  });

  describe('isHtmlProtectionResponse', () => {
    it('should return true for HTML content type', async () => {
      const { ChatGPTClient } = await import('../../chatgpt_api/request/chatgpt-client.js?cachebuster=' + Date.now());
      
      const client = new ChatGPTClient();
      const response = { headers: new Map([['content-type', 'text/html']]) };
      
      expect(client.isHtmlProtectionResponse(response)).toBe(true);
    });

    it('should return true for HTML content starting with <!doctype', async () => {
      const { ChatGPTClient } = await import('../../chatgpt_api/request/chatgpt-client.js?cachebuster=' + Date.now());
      
      const client = new ChatGPTClient();
      const response = { headers: new Map([['content-type', 'text/plain']]) };
      const text = '<!doctype html><html>';
      
      expect(client.isHtmlProtectionResponse(response, text)).toBe(true);
    });

    it('should return true for HTML content starting with <html', async () => {
      const { ChatGPTClient } = await import('../../chatgpt_api/request/chatgpt-client.js?cachebuster=' + Date.now());
      
      const client = new ChatGPTClient();
      const response = { headers: new Map() };
      const text = '<html><body>';
      
      expect(client.isHtmlProtectionResponse(response, text)).toBe(true);
    });

    it('should return false for JSON content type', async () => {
      const { ChatGPTClient } = await import('../../chatgpt_api/request/chatgpt-client.js?cachebuster=' + Date.now());
      
      const client = new ChatGPTClient();
      const response = { headers: new Map([['content-type', 'application/json']]) };
      const text = '{"data": "value"}';
      
      expect(client.isHtmlProtectionResponse(response, text)).toBe(false);
    });

    it('should return false for empty response text', async () => {
      const { ChatGPTClient } = await import('../../chatgpt_api/request/chatgpt-client.js?cachebuster=' + Date.now());
      
      const client = new ChatGPTClient();
      const response = { headers: new Map() };
      const text = '';
      
      expect(client.isHtmlProtectionResponse(response, text)).toBe(false);
    });

    it('should only check first 200 characters', async () => {
      const { ChatGPTClient } = await import('../../chatgpt_api/request/chatgpt-client.js?cachebuster=' + Date.now());
      
      const client = new ChatGPTClient();
      const response = { headers: new Map() };
      const text = 'normal text'.repeat(50) + '<!doctype html>';
      
      expect(client.isHtmlProtectionResponse(response, text)).toBe(false);
    });

    it('should handle case insensitive HTML detection', async () => {
      const { ChatGPTClient } = await import('../../chatgpt_api/request/chatgpt-client.js?cachebuster=' + Date.now());
      
      const client = new ChatGPTClient();
      const response = { headers: new Map() };
      const text = '<!DOCTYPE HTML>';
      
      expect(client.isHtmlProtectionResponse(response, text)).toBe(true);
    });
  });

  describe('constructor', () => {
    it('should initialize with default options', async () => {
      const { ChatGPTClient } = await import('../../chatgpt_api/request/chatgpt-client.js?cachebuster=' + Date.now());
      
      const client = new ChatGPTClient();
      
      expect(client.baseUrl).toBe('https://chatgpt.com');
      expect(client.apiUrl).toBe('https://chatgpt.com/backend-api');
      expect(client.sessionManager).toBeDefined();
      expect(client.secureClient).toBeDefined();
    });

    it('should use default model from ENV', async () => {
      const { ChatGPTClient } = await import('../../chatgpt_api/request/chatgpt-client.js?cachebuster=' + Date.now());
      
      const client = new ChatGPTClient();
      
      expect(client.model).toBeDefined();
    });
  });
});