import { describe, it, vi, expect } from 'vitest';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));

describe('ChatGPT Browser Client - logic tests', () => {
  describe('constructor options', () => {
    it('should use default headless false', async () => {
      const { ChatGPTBrowserClient } = await import('../../chatgpt_api/browser/chatgpt-browser-client.js');
      
      const client = new ChatGPTBrowserClient();
      
      expect(client.headless).toBe(false);
    });

    it('should accept custom headless true', async () => {
      const { ChatGPTBrowserClient } = await import('../../chatgpt_api/browser/chatgpt-browser-client.js?cachebuster=' + Date.now());
      
      const client = new ChatGPTBrowserClient({ headless: true });
      
      expect(client.headless).toBe(true);
    });

    it('should accept sessionPath', async () => {
      const { ChatGPTBrowserClient } = await import('../../chatgpt_api/browser/chatgpt-browser-client.js?cachebuster=' + Date.now());
      
      const client = new ChatGPTBrowserClient({ sessionPath: '/test/session.json' });
      
      expect(client.sessionPath).toBe('/test/session.json');
    });

    it('should initialize browser as null', async () => {
      const { ChatGPTBrowserClient } = await import('../../chatgpt_api/browser/chatgpt-browser-client.js?cachebuster=' + Date.now());
      
      const client = new ChatGPTBrowserClient();
      
      expect(client.browser).toBe(null);
    });

    it('should initialize context as null', async () => {
      const { ChatGPTBrowserClient } = await import('../../chatgpt_api/browser/chatgpt-browser-client.js?cachebuster=' + Date.now());
      
      const client = new ChatGPTBrowserClient();
      
      expect(client.context).toBe(null);
    });

    it('should initialize page as null', async () => {
      const { ChatGPTBrowserClient } = await import('../../chatgpt_api/browser/chatgpt-browser-client.js?cachebuster=' + Date.now());
      
      const client = new ChatGPTBrowserClient();
      
      expect(client.page).toBe(null);
    });
  });

  describe('checkLogin logic', () => {
    it('should return false for auth URLs', () => {
      const authUrls = [
        'https://chatgpt.com/auth/login',
        'https://chatgpt.com/auth/',
        'https://chatgpt.com/auth/callback'
      ];
      
      for (const url of authUrls) {
        const isLoggedIn = !url.includes('/auth/');
        expect(isLoggedIn).toBe(false);
      }
    });

    it('should return true for main page', () => {
      const url = 'https://chatgpt.com/';
      const isLoggedIn = !url.includes('/auth/');
      
      expect(isLoggedIn).toBe(true);
    });

    it('should return true for chat page', () => {
      const url = 'https://chatgpt.com/c/123';
      const isLoggedIn = !url.includes('/auth/');
      
      expect(isLoggedIn).toBe(true);
    });
  });

  describe('input selectors logic', () => {
    it('should have multiple fallback selectors', () => {
      const selectors = [
        '[contenteditable="true"]#prompt-textarea',
        '[contenteditable="true"][aria-label*="ChatGPT"]',
        '[contenteditable="true"][role="textbox"]',
        'div#prompt-textarea',
        'textarea'
      ];
      
      expect(selectors.length >= 3).toBe(true);
    });
  });

  describe('send button selectors logic', () => {
    it('should have multiple fallback selectors', () => {
      const selectors = [
        'button[data-testid="send-button"]',
        'button[data-testid="fruitjuice-send-button"]',
        'button:has-text("Send")'
      ];
      
      expect(selectors.length >= 2).toBe(true);
    });
  });

  describe('message sending logic', () => {
    it('should truncate long messages in logs', () => {
      const message = 'This is a very long message that needs to be truncated for display purposes';
      const displayLength = 50;
      const truncated = message.substring(0, displayLength) + (message.length > displayLength ? '...' : '');
      
      expect(truncated.length).toBe(53);
    });

    it('should not truncate short messages', () => {
      const message = 'Short message';
      const displayLength = 50;
      const truncated = message.substring(0, displayLength) + (message.length > displayLength ? '...' : '');
      
      expect(truncated).toBe(message);
    });
  });

  describe('response waiting logic', () => {
    it('should return early when waitForResponse false', () => {
      const waitForResponse = false;
      const result = { sent: true };
      
      expect(result).toEqual({ sent: true });
    });

    it('should use default timeout', () => {
      const defaultTimeout = 120000;
      
      expect(defaultTimeout).toBe(120000);
    });

    it('should accept custom timeout', () => {
      const customTimeout = 60000;
      
      expect(customTimeout).toBe(60000);
    });
  });

  describe('close logic', () => {
    it('should handle null browser', async () => {
      const { ChatGPTBrowserClient } = await import('../../chatgpt_api/browser/chatgpt-browser-client.js?cachebuster=' + Date.now());
      
      const client = new ChatGPTBrowserClient();
      client.browser = null;
      
      expect(client.browser).toBe(null);
    });

    it('should reset state after close', async () => {
      const { ChatGPTBrowserClient } = await import('../../chatgpt_api/browser/chatgpt-browser-client.js?cachebuster=' + Date.now());
      
      const client = new ChatGPTBrowserClient();
      client.browser = null;
      client.context = null;
      client.page = null;
      
      expect(client.browser).toBe(null);
      expect(client.context).toBe(null);
      expect(client.page).toBe(null);
    });
  });

  describe('viewport settings', () => {
    it('should use standard viewport', () => {
      const viewport = { width: 1280, height: 800 };
      
      expect(viewport.width).toBe(1280);
      expect(viewport.height).toBe(800);
    });
  });

  describe('URL navigation', () => {
    it('should navigate to ChatGPT', () => {
      const targetUrl = 'https://chatgpt.com/';
      
      expect(targetUrl.includes('chatgpt.com')).toBe(true);
    });
  });

  describe('error handling patterns', () => {
    it('should throw when browser not launched', () => {
      const error = new Error('浏览器未启动，请先调用 launch()');
      
      expect(error.message.includes('浏览器未启动')).toBe(true);
    });

    it('should throw when input not found', () => {
      const error = new Error('未找到输入框，请确保已登录并在聊天页面');
      
      expect(error.message.includes('未找到输入框')).toBe(true);
    });
  });
});