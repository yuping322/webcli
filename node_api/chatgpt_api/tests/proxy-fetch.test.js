import { describe, it, vi.beforeEach, afterEach, vi } from 'vitest';
import { expect } from 'vitest';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));

const mockProxyAgent = vi.fn(function(url) {
  this.url = url;
});

const mockUndiciFetch = vi.fn(async (url, options) => {
  return {
    ok: true,
    status: 200,
    text: async () => 'response body'
  };
});

const mockNativeFetch = vi.fn(async (url, options) => {
  return {
    ok: true,
    status: 200,
    text: async () => 'native fetch response'
  };
});

let mockEnv = {
  HTTP_PROXY: '',
  HTTPS_PROXY: ''
};

mock.module('undici', {
  namedExports: {
    ProxyAgent: mockProxyAgent,
    fetch: mockUndiciFetch
  }
});

mock.module(path.join(__dirname, '../load-env.js'), {
  namedExports: {
    ENV: mockEnv
  }
});

global.fetch = mockNativeFetch;

function resetMocks() {
  mockProxyAgent.mock.resetCalls();
  mockUndiciFetch.mock.resetCalls();
  mockNativeFetch.mock.resetCalls();
}

describe('proxy-fetch', () => {
  vi.beforeEach(() => {
    resetMocks();
    mockEnv.HTTP_PROXY = '';
    mockEnv.HTTPS_PROXY = '';
  });

  describe('createProxyFetch', () => {
    it('should return native fetch when no proxy configured', async () => {
      mockEnv.HTTP_PROXY = '';
      mockEnv.HTTPS_PROXY = '';
      
      const { createProxyFetch } = await import('../request/proxy-fetch.js');
      const fetchFn = createProxyFetch();
      
      expect(fetchFn).toBe(mockNativeFetch);
      expect(mockProxyAgent.mock.callCount()).toBe(0);
    });

    it('should return proxy fetch when HTTP_PROXY configured', async () => {
      mockEnv.HTTP_PROXY = 'http://proxy.example.com:8080';
      mockEnv.HTTPS_PROXY = '';
      
      const { createProxyFetch } = await import('../request/proxy-fetch.js?cachebuster=' + Date.now());
      const fetchFn = createProxyFetch();
      
      expect(typeof fetchFn).toBe('function');
      expect(mockProxyAgent.mock.callCount()).toBe(1);
      expect(mockProxyAgent.mock.calls[0].arguments[0]).toBe('http://proxy.example.com:8080');
    });

    it('should return proxy fetch when HTTPS_PROXY configured', async () => {
      mockEnv.HTTP_PROXY = '';
      mockEnv.HTTPS_PROXY = 'https://secure-proxy.example.com:443';
      
      const { createProxyFetch } = await import('../request/proxy-fetch.js?cachebuster=' + Date.now());
      const fetchFn = createProxyFetch();
      
      expect(typeof fetchFn).toBe('function');
      expect(mockProxyAgent.mock.callCount()).toBe(1);
      expect(mockProxyAgent.mock.calls[0].arguments[0]).toBe('https://secure-proxy.example.com:443');
    });

    it('should prefer HTTPS_PROXY over HTTP_PROXY', async () => {
      mockEnv.HTTP_PROXY = 'http://proxy.example.com:8080';
      mockEnv.HTTPS_PROXY = 'https://secure-proxy.example.com:443';
      
      const { createProxyFetch } = await import('../request/proxy-fetch.js?cachebuster=' + Date.now());
      const fetchFn = createProxyFetch();
      
      expect(typeof fetchFn).toBe('function');
      expect(mockProxyAgent.mock.callCount()).toBe(1);
      expect(mockProxyAgent.mock.calls[0].arguments[0]).toBe('https://secure-proxy.example.com:443');
    });

    it('should create ProxyAgent with correct proxy URL', async () => {
      const proxyUrl = 'http://localhost:3128';
      mockEnv.HTTP_PROXY = proxyUrl;
      
      const { createProxyFetch } = await import('../request/proxy-fetch.js?cachebuster=' + Date.now());
      createProxyFetch();
      
      expect(mockProxyAgent.mock.calls[0].arguments[0]).toBe(proxyUrl);
    });

    it('should return a function that passes dispatcher to undiciFetch', async () => {
      mockEnv.HTTPS_PROXY = 'http://proxy.test:8080';
      
      const { createProxyFetch } = await import('../request/proxy-fetch.js?cachebuster=' + Date.now());
      const fetchFn = createProxyFetch();
      
      mockUndiciFetch.mock.mockImplementation(async (url, options) => ({
        ok: true,
        status: 200
      }));
      
      await fetchFn('https://api.example.com/data', { method: 'GET' });
      
      expect(mockUndiciFetch.mock.callCount()).toBe(1);
      const callArgs = mockUndiciFetch.mock.calls[0].arguments;
      expect(callArgs[0]).toBe('https://api.example.com/data');
      expect(callArgs[1].dispatcher).toBeTruthy();
    });

    it('should merge options with dispatcher', async () => {
      mockEnv.HTTPS_PROXY = 'http://proxy.test:8080';
      
      const { createProxyFetch } = await import('../request/proxy-fetch.js?cachebuster=' + Date.now());
      const fetchFn = createProxyFetch();
      
      const customOptions = {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: '{"test": true}'
      };
      
      await fetchFn('https://api.example.com/post', customOptions);
      
      const optionsArg = mockUndiciFetch.mock.calls[0].arguments[1];
      expect(optionsArg.method).toBe('POST');
      expect(optionsArg.headers).toEqual({ 'Content-Type': 'application/json' });
      expect(optionsArg.body).toBe('{"test": true}');
      expect(optionsArg.dispatcher).toBeTruthy();
    });

    it('should handle empty proxy strings', async () => {
      mockEnv.HTTP_PROXY = '';
      mockEnv.HTTPS_PROXY = '';
      
      const { createProxyFetch } = await import('../request/proxy-fetch.js?cachebuster=' + Date.now());
      const fetchFn = createProxyFetch();
      
      expect(fetchFn).toBe(mockNativeFetch);
    });

    it('should handle proxy URL with authentication', async () => {
      mockEnv.HTTP_PROXY = 'http://user:password@proxy.example.com:8080';
      
      const { createProxyFetch } = await import('../request/proxy-fetch.js?cachebuster=' + Date.now());
      createProxyFetch();
      
      expect(mockProxyAgent.mock.calls[0].arguments[0]).toBe('http://user:password@proxy.example.com:8080');
    });

    it('should handle SOCKS proxy URLs', async () => {
      mockEnv.HTTP_PROXY = 'socks5://proxy.example.com:1080';
      
      const { createProxyFetch } = await import('../request/proxy-fetch.js?cachebuster=' + Date.now());
      createProxyFetch();
      
      expect(mockProxyAgent.mock.calls[0].arguments[0]).toBe('socks5://proxy.example.com:1080');
    });
  });

  describe('proxyFetch export', () => {
    it('should be a function', async () => {
      mockEnv.HTTP_PROXY = '';
      mockEnv.HTTPS_PROXY = '';
      
      const { proxyFetch } = await import('../request/proxy-fetch.js?cachebuster=' + Date.now());
      
      expect(typeof proxyFetch).toBe('function');
    });

    it('should be the result of createProxyFetch', async () => {
      mockEnv.HTTP_PROXY = '';
      mockEnv.HTTPS_PROXY = '';
      
      const module = await import('../request/proxy-fetch.js?cachebuster=' + Date.now());
      
      expect(typeof module.proxyFetch).toBe('function');
    });

    it('should work as a fetch function', async () => {
      mockEnv.HTTP_PROXY = '';
      mockEnv.HTTPS_PROXY = '';
      
      const { proxyFetch } = await import('../request/proxy-fetch.js?cachebuster=' + Date.now());
      
      const result = await proxyFetch('https://example.com');
      
      expect(mockNativeFetch.mock.callCount()).toBe(1);
      expect(mockNativeFetch.mock.calls[0].arguments[0]).toBe('https://example.com');
    });
  });
});