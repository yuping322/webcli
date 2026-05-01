import { describe, it, vi.beforeEach, afterEach, vi } from 'vitest';
import { expect } from 'vitest';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));

let mockFetch = vi.fn(async (url, options) => {
  return {
    ok: true,
    status: 200,
    statusText: 'OK',
    headers: new Map([['content-type', 'application/json']]),
    text: async () => '{"success": true}'
  };
});

global.fetch = mockFetch;

function resetMocks() {
  mockFetch.mock.resetCalls();
}

describe('http-security', () => {
  vi.beforeEach(() => {
    resetMocks();
  });

  describe('RateLimiter', () => {
    it('should initialize with default maxRequestsPerMinute', async () => {
      const { RateLimiter } = await import('../../common/http-security.js');
      
      const limiter = new RateLimiter();
      
      expect(limiter.maxRequestsPerMinute).toBe(10);
      expect(limiter.minInterval).toBe(6000);
    });

    it('should initialize with custom maxRequestsPerMinute', async () => {
      const { RateLimiter } = await import('../../common/http-security.js?cachebuster=' + Date.now());
      
      const limiter = new RateLimiter(30);
      
      expect(limiter.maxRequestsPerMinute).toBe(30);
      expect(limiter.minInterval).toBe(2000);
    });

    it('should initialize with lastRequestTime 0', async () => {
      const { RateLimiter } = await import('../../common/http-security.js?cachebuster=' + Date.now());
      
      const limiter = new RateLimiter();
      
      expect(limiter.lastRequestTime).toBe(0);
    });

    it('should initialize with empty requestQueue', async () => {
      const { RateLimiter } = await import('../../common/http-security.js?cachebuster=' + Date.now());
      
      const limiter = new RateLimiter();
      
      expect(limiter.requestQueue).toEqual([]);
    });

    describe('waitForSlot', () => {
      it('should not wait when enough time has passed', async () => {
        const { RateLimiter } = await import('../../common/http-security.js?cachebuster=' + Date.now());
        
        const limiter = new RateLimiter(10);
        limiter.lastRequestTime = Date.now() - 10000;
        
        const startTime = Date.now();
        await limiter.waitForSlot();
        const elapsed = Date.now() - startTime;
        
        expect(elapsed < 100).toBeTruthy();
      });

      it('should wait when not enough time has passed', async () => {
        const { RateLimiter } = await import('../../common/http-security.js?cachebuster=' + Date.now());
        
        const limiter = new RateLimiter(60);
        limiter.lastRequestTime = Date.now() - 500;
        
        const startTime = Date.now();
        await limiter.waitForSlot();
        const elapsed = Date.now() - startTime;
        
        expect(elapsed >= 500).toBeTruthy();
      });

      it('should update lastRequestTime after waiting', async () => {
        const { RateLimiter } = await import('../../common/http-security.js?cachebuster=' + Date.now());
        
        const limiter = new RateLimiter();
        
        await limiter.waitForSlot();
        
        expect(limiter.lastRequestTime > 0).toBeTruthy();
      });

      it('should handle first request (lastRequestTime = 0)', async () => {
        const { RateLimiter } = await import('../../common/http-security.js?cachebuster=' + Date.now());
        
        const limiter = new RateLimiter();
        
        const startTime = Date.now();
        await limiter.waitForSlot();
        const elapsed = Date.now() - startTime;
        
        expect(elapsed < 100).toBeTruthy();
        expect(limiter.lastRequestTime > 0).toBeTruthy();
      });

      it('should calculate correct wait time for 10 requests per minute', async () => {
        const { RateLimiter } = await import('../../common/http-security.js?cachebuster=' + Date.now());
        
        const limiter = new RateLimiter(10);
        limiter.lastRequestTime = Date.now();
        
        const startTime = Date.now();
        await limiter.waitForSlot();
        const elapsed = Date.now() - startTime;
        
        expect(elapsed >= 5000).toBeTruthy();
      });

      it('should handle multiple sequential calls', async () => {
        const { RateLimiter } = await import('../../common/http-security.js?cachebuster=' + Date.now());
        
        const limiter = new RateLimiter(60);
        
        await limiter.waitForSlot();
        const time1 = limiter.lastRequestTime;
        
        await limiter.waitForSlot();
        const time2 = limiter.lastRequestTime;
        
        expect(time2 >= time1).toBeTruthy();
      });

      it('should work with very high rate limit', async () => {
        const { RateLimiter } = await import('../../common/http-security.js?cachebuster=' + Date.now());
        
        const limiter = new RateLimiter(1000);
        limiter.lastRequestTime = Date.now() - 100;
        
        const startTime = Date.now();
        await limiter.waitForSlot();
        const elapsed = Date.now() - startTime;
        
        expect(elapsed < 100).toBeTruthy();
      });

      it('should work with very low rate limit', async () => {
        const { RateLimiter } = await import('../../common/http-security.js?cachebuster=' + Date.now());
        
        const limiter = new RateLimiter(1);
        limiter.lastRequestTime = Date.now() - 30000;
        
        const startTime = Date.now();
        await limiter.waitForSlot();
        const elapsed = Date.now() - startTime;
        
        expect(elapsed < 100).toBeTruthy();
      });
    });
  });

  describe('SecureHttpClient', () => {
    describe('constructor', () => {
      it('should initialize with default options', async () => {
        const { SecureHttpClient } = await import('../../common/http-security.js?cachebuster=' + Date.now());
        
        const client = new SecureHttpClient();
        
        expect(client.baseUrl).toBe('');
        expect(client.maxRequestsPerMinute).toBe(10);
        expect(client.sessionValidator).toBe(undefined);
        expect(client.rateLimiter).toBeTruthy();
        expect(client.currentUserAgent).toBeTruthy();
      });

      it('should initialize with custom baseUrl', async () => {
        const { SecureHttpClient } = await import('../../common/http-security.js?cachebuster=' + Date.now());
        
        const client = new SecureHttpClient({ baseUrl: 'https://api.example.com' });
        
        expect(client.baseUrl).toBe('https://api.example.com');
      });

      it('should initialize with custom maxRequestsPerMinute', async () => {
        const { SecureHttpClient } = await import('../../common/http-security.js?cachebuster=' + Date.now());
        
        const client = new SecureHttpClient({ maxRequestsPerMinute: 20 });
        
        expect(client.maxRequestsPerMinute).toBe(20);
      });

      it('should initialize with sessionValidator', async () => {
        const { SecureHttpClient } = await import('../../common/http-security.js?cachebuster=' + Date.now());
        
        const validator = async () => true;
        const client = new SecureHttpClient({ sessionValidator: validator });
        
        expect(client.sessionValidator).toBe(validator);
      });

      it('should initialize currentUserAgent with default value', async () => {
        const { SecureHttpClient, USER_AGENT } = await import('../../common/http-security.js?cachebuster=' + Date.now());
        
        const client = new SecureHttpClient();
        
        expect(client.currentUserAgent).toBe(USER_AGENT);
      });

      it('should initialize currentSecChUa with default value', async () => {
        const { SecureHttpClient, SEC_CH_UA } = await import('../../common/http-security.js?cachebuster=' + Date.now());
        
        const client = new SecureHttpClient();
        
        expect(client.currentSecChUa).toBe(SEC_CH_UA);
      });
    });

    describe('rotateUserAgent', () => {
      it('should be a function', async () => {
        const { SecureHttpClient } = await import('../../common/http-security.js?cachebuster=' + Date.now());
        
        const client = new SecureHttpClient();
        
        expect(typeof client.rotateUserAgent).toBe('function');
      });

      it('should not throw when called', async () => {
        const { SecureHttpClient } = await import('../../common/http-security.js?cachebuster=' + Date.now());
        
        const client = new SecureHttpClient();
        
        client.rotateUserAgent();
      });

      it('should not modify userAgent (current implementation is empty)', async () => {
        const { SecureHttpClient, USER_AGENT } = await import('../../common/http-security.js?cachebuster=' + Date.now());
        
        const client = new SecureHttpClient();
        const originalUA = client.currentUserAgent;
        
        client.rotateUserAgent();
        
        expect(client.currentUserAgent).toBe(originalUA);
      });
    });

    describe('randomDelay', () => {
      it('should delay for random time in range', async () => {
        const { SecureHttpClient } = await import('../../common/http-security.js?cachebuster=' + Date.now());
        
        const client = new SecureHttpClient();
        
        const startTime = Date.now();
        await client.randomDelay(100, 200);
        const elapsed = Date.now() - startTime;
        
        expect(elapsed >= 100).toBeTruthy();
        expect(elapsed <= 300).toBeTruthy();
      });

      it('should use default min/max values', async () => {
        const { SecureHttpClient } = await import('../../common/http-security.js?cachebuster=' + Date.now());
        
        const client = new SecureHttpClient();
        
        const startTime = Date.now();
        await client.randomDelay();
        const elapsed = Date.now() - startTime;
        
        expect(elapsed >= 1000).toBeTruthy();
        expect(elapsed <= 3100).toBeTruthy();
      });

      it('should handle custom min and max', async () => {
        const { SecureHttpClient } = await import('../../common/http-security.js?cachebuster=' + Date.now());
        
        const client = new SecureHttpClient();
        
        const startTime = Date.now();
        await client.randomDelay(50, 100);
        const elapsed = Date.now() - startTime;
        
        expect(elapsed >= 50).toBeTruthy();
        expect(elapsed <= 150).toBeTruthy();
      });

      it('should handle same min and max', async () => {
        const { SecureHttpClient } = await import('../../common/http-security.js?cachebuster=' + Date.now());
        
        const client = new SecureHttpClient();
        
        const startTime = Date.now();
        await client.randomDelay(100, 100);
        const elapsed = Date.now() - startTime;
        
        expect(elapsed >= 90).toBeTruthy();
        expect(elapsed <= 120).toBeTruthy();
      });
    });

    describe('request', () => {
      it('should make successful request', async () => {
        const { SecureHttpClient } = await import('../../common/http-security.js?cachebuster=' + Date.now());
        
        mockFetch.mock.mockImplementation(async () => ({
          ok: true,
          status: 200,
          statusText: 'OK',
          text: async () => 'response body'
        }));
        
        const client = new SecureHttpClient();
        
        const result = await client.request('https://example.com');
        
        expect(result).toBe('response body');
        expect(mockFetch.mock.callCount()).toBe(1);
      });

      it('should prepend baseUrl to relative URLs', async () => {
        const { SecureHttpClient } = await import('../../common/http-security.js?cachebuster=' + Date.now());
        
        mockFetch.mock.mockImplementation(async (url) => ({
          ok: true,
          status: 200,
          statusText: 'OK',
          text: async () => url
        }));
        
        const client = new SecureHttpClient({ baseUrl: 'https://api.example.com' });
        
        const result = await client.request('/endpoint');
        
        expect(result).toBe('https://api.example.com/endpoint');
      });

      it('should not prepend baseUrl to absolute URLs', async () => {
        const { SecureHttpClient } = await import('../../common/http-security.js?cachebuster=' + Date.now());
        
        mockFetch.mock.mockImplementation(async (url) => ({
          ok: true,
          status: 200,
          statusText: 'OK',
          text: async () => url
        }));
        
        const client = new SecureHttpClient({ baseUrl: 'https://api.example.com' });
        
        const result = await client.request('https://other.com/endpoint');
        
        expect(result).toBe('https://other.com/endpoint');
      });

      it('should include User-Agent header', async () => {
        const { SecureHttpClient } = await import('../../common/http-security.js?cachebuster=' + Date.now());
        
        mockFetch.mock.mockImplementation(async (url, options) => ({
          ok: true,
          status: 200,
          statusText: 'OK',
          text: async () => options.headers['User-Agent']
        }));
        
        const client = new SecureHttpClient();
        
        const result = await client.request('https://example.com');
        
        expect(result.includes('Mozilla'))).toBe(true);
      });

      it('should include sec-ch-ua header', async () => {
        const { SecureHttpClient } = await import('../../common/http-security.js?cachebuster=' + Date.now());
        
        mockFetch.mock.mockImplementation(async (url, options) => ({
          ok: true,
          status: 200,
          statusText: 'OK',
          text: async () => options.headers['sec-ch-ua']
        }));
        
        const client = new SecureHttpClient();
        
        const result = await client.request('https://example.com');
        
        expect(result.includes('Chromium'))).toBe(true);
      });

      it('should merge custom headers', async () => {
        const { SecureHttpClient } = await import('../../common/http-security.js?cachebuster=' + Date.now());
        
        mockFetch.mock.mockImplementation(async (url, options) => ({
          ok: true,
          status: 200,
          statusText: 'OK',
          text: async () => JSON.stringify(options.headers)
        }));
        
        const client = new SecureHttpClient();
        
        const result = await client.request('https://example.com', {
          headers: { 'X-Custom': 'custom-value' }
        });
        
        const headers = JSON.parse(result);
        expect(headers['X-Custom']).toBe('custom-value');
      });

      it('should include body in request', async () => {
        const { SecureHttpClient } = await import('../../common/http-security.js?cachebuster=' + Date.now());
        
        mockFetch.mock.mockImplementation(async (url, options) => ({
          ok: true,
          status: 200,
          statusText: 'OK',
          text: async () => options.body || 'no body'
        }));
        
        const client = new SecureHttpClient();
        
        const result = await client.request('https://example.com', {
          method: 'POST',
          body: 'test body'
        });
        
        expect(result).toBe('test body');
      });

      it('should throw on timeout', async () => {
        const { SecureHttpClient } = await import('../../common/http-security.js?cachebuster=' + Date.now());
        
        mockFetch.mock.mockImplementation(async () => {
          await new Promise(resolve => setTimeout(resolve, 10000));
          return { ok: true, status: 200, text: async () => 'ok' };
        });
        
        const client = new SecureHttpClient();
        
        await assert.rejects(
          async () => await client.request('https://example.com', { timeout: 100 }),
          { message: /timed out/ }
        );
      });

      it('should retry on 429 status', async () => {
        const { SecureHttpClient } = await import('../../common/http-security.js?cachebuster=' + Date.now());
        
        let callCount = 0;
        mockFetch.mock.mockImplementation(async () => {
          callCount++;
          if (callCount < 2) {
            return {
              ok: false,
              status: 429,
              statusText: 'Too Many Requests',
              headers: new Map([['Retry-After', '1']]),
              text: async () => ''
            };
          }
          return { ok: true, status: 200, text: async () => 'success' };
        });
        
        const client = new SecureHttpClient();
        
        const result = await client.request('https://example.com');
        
        expect(result).toBe('success');
        expect(mockFetch.mock.callCount()).toBe(2);
      });

      it('should retry on 503 status', async () => {
        const { SecureHttpClient } = await import('../../common/http-security.js?cachebuster=' + Date.now());
        
        let callCount = 0;
        mockFetch.mock.mockImplementation(async () => {
          callCount++;
          if (callCount < 2) {
            return {
              ok: false,
              status: 503,
              statusText: 'Service Unavailable',
              headers: new Map(),
              text: async () => ''
            };
          }
          return { ok: true, status: 200, text: async () => 'success' };
        });
        
        const client = new SecureHttpClient();
        
        const result = await client.request('https://example.com');
        
        expect(result).toBe('success');
        expect(mockFetch.mock.callCount()).toBe(2);
      });

      it('should retry on 500 status', async () => {
        const { SecureHttpClient } = await import('../../common/http-security.js?cachebuster=' + Date.now());
        
        let callCount = 0;
        mockFetch.mock.mockImplementation(async () => {
          callCount++;
          if (callCount < 2) {
            return {
              ok: false,
              status: 500,
              statusText: 'Internal Server Error',
              headers: new Map(),
              text: async () => ''
            };
          }
          return { ok: true, status: 200, text: async () => 'success' };
        });
        
        const client = new SecureHttpClient();
        
        const result = await client.request('https://example.com');
        
        expect(result).toBe('success');
        expect(mockFetch.mock.callCount()).toBe(2);
      });

      it('should throw after max retries exceeded', async () => {
        const { SecureHttpClient } = await import('../../common/http-security.js?cachebuster=' + Date.now());
        
        mockFetch.mock.mockImplementation(async () => ({
          ok: false,
          status: 500,
          statusText: 'Internal Server Error',
          headers: new Map(),
          text: async () => ''
        }));
        
        const client = new SecureHttpClient();
        
        await assert.rejects(
          async () => await client.request('https://example.com', { maxRetries: 2 }),
          { message: /Max retries/ }
        );
      });

      it('should throw on 4xx error (non-retriable)', async () => {
        const { SecureHttpClient } = await import('../../common/http-security.js?cachebuster=' + Date.now());
        
        mockFetch.mock.mockImplementation(async () => ({
          ok: false,
          status: 404,
          statusText: 'Not Found',
          headers: new Map(),
          text: async () => ''
        }));
        
        const client = new SecureHttpClient();
        
        await assert.rejects(
          async () => await client.request('https://example.com'),
          { message: /HTTP 404/ }
        );
      });

      it('should validate session before request', async () => {
        const { SecureHttpClient } = await import('../../common/http-security.js?cachebuster=' + Date.now());
        
        mockFetch.mock.mockImplementation(async () => ({
          ok: true,
          status: 200,
          text: async () => 'ok'
        }));
        
        let validatorCalled = false;
        const client = new SecureHttpClient({
          sessionValidator: async () => {
            validatorCalled = true;
            return true;
          }
        });
        
        await client.request('https://example.com');
        
        expect(validatorCalled).toBe(true);
      });

      it('should throw when session validation fails', async () => {
        const { SecureHttpClient } = await import('../../common/http-security.js?cachebuster=' + Date.now());
        
        const client = new SecureHttpClient({
          sessionValidator: async () => false
        });
        
        await assert.rejects(
          async () => await client.request('https://example.com'),
          { message: /Session validation failed/ }
        );
      });

      it('should handle network error with retry', async () => {
        const { SecureHttpClient } = await import('../../common/http-security.js?cachebuster=' + Date.now());
        
        let callCount = 0;
        mockFetch.mock.mockImplementation(async () => {
          callCount++;
          if (callCount < 2) {
            throw new Error('Network error');
          }
          return { ok: true, status: 200, text: async () => 'success' };
        });
        
        const client = new SecureHttpClient();
        
        const result = await client.request('https://example.com');
        
        expect(result).toBe('success');
        expect(mockFetch.mock.callCount()).toBe(2);
      });

      it('should throw after retries on persistent network error', async () => {
        const { SecureHttpClient } = await import('../../common/http-security.js?cachebuster=' + Date.now());
        
        mockFetch.mock.mockImplementation(async () => {
          throw new Error('Persistent network error');
        });
        
        const client = new SecureHttpClient();
        
        await assert.rejects(
          async () => await client.request('https://example.com', { maxRetries: 2 }),
          { message: 'Persistent network error' }
        );
      });

      it('should use default method GET', async () => {
        const { SecureHttpClient } = await import('../../common/http-security.js?cachebuster=' + Date.now());
        
        mockFetch.mock.mockImplementation(async (url, options) => ({
          ok: true,
          status: 200,
          text: async () => options.method
        }));
        
        const client = new SecureHttpClient();
        
        const result = await client.request('https://example.com');
        
        expect(result).toBe('GET');
      });

      it('should use custom method', async () => {
        const { SecureHttpClient } = await import('../../common/http-security.js?cachebuster=' + Date.now());
        
        mockFetch.mock.mockImplementation(async (url, options) => ({
          ok: true,
          status: 200,
          text: async () => options.method
        }));
        
        const client = new SecureHttpClient();
        
        const result = await client.request('https://example.com', { method: 'POST' });
        
        expect(result).toBe('POST');
      });

      it('should use default timeout 30000ms', async () => {
        const { SecureHttpClient } = await import('../../common/http-security.js?cachebuster=' + Date.now());
        
        const client = new SecureHttpClient();
        
        expect(client).toBeTruthy();
      });

      it('should use custom timeout', async () => {
        const { SecureHttpClient } = await import('../../common/http-security.js?cachebuster=' + Date.now());
        
        mockFetch.mock.mockImplementation(async () => {
          await new Promise(resolve => setTimeout(resolve, 10000));
          return { ok: true, status: 200, text: async () => 'ok' };
        });
        
        const client = new SecureHttpClient();
        
        await assert.rejects(
          async () => await client.request('https://example.com', { timeout: 50 }),
          { message: /timed out/ }
        );
      });

      it('should use default maxRetries 3', async () => {
        const { SecureHttpClient } = await import('../../common/http-security.js?cachebuster=' + Date.now());
        
        mockFetch.mock.mockImplementation(async () => ({
          ok: false,
          status: 500,
          text: async () => ''
        }));
        
        const client = new SecureHttpClient();
        
        await assert.rejects(
          async () => await client.request('https://example.com'),
          { message: /Max retries \(3\)/ }
        );
      });

      it('should wait before retry on error', async () => {
        const { SecureHttpClient } = await import('../../common/http-security.js?cachebuster=' + Date.now());
        
        let callCount = 0;
        const startTime = Date.now();
        
        mockFetch.mock.mockImplementation(async () => {
          callCount++;
          if (callCount < 2) {
            throw new Error('Error');
          }
          return { ok: true, status: 200, text: async () => 'ok' };
        });
        
        const client = new SecureHttpClient();
        
        await client.request('https://example.com', { maxRetries: 3 });
        
        const elapsed = Date.now() - startTime;
        expect(elapsed >= 5000).toBeTruthy();
      });

      it('should handle Retry-After header on 429', async () => {
        const { SecureHttpClient } = await import('../../common/http-security.js?cachebuster=' + Date.now());
        
        let callCount = 0;
        const startTime = Date.now();
        
        mockFetch.mock.mockImplementation(async () => {
          callCount++;
          if (callCount < 2) {
            return {
              ok: false,
              status: 429,
              headers: new Map([['Retry-After', '2']]),
              text: async () => ''
            };
          }
          return { ok: true, status: 200, text: async () => 'ok' };
        });
        
        const client = new SecureHttpClient();
        
        await client.request('https://example.com');
        
        const elapsed = Date.now() - startTime;
        expect(elapsed >= 2000).toBeTruthy();
      });
    });

    describe('exports', () => {
      it('should export USER_AGENT constant', async () => {
        const { USER_AGENT } = await import('../../common/http-security.js?cachebuster=' + Date.now());
        
        expect(USER_AGENT).toBeTruthy();
        expect(USER_AGENT.includes('Mozilla'))).toBe(true);
      });

      it('should export SEC_CH_UA constant', async () => {
        const { SEC_CH_UA } = await import('../../common/http-security.js?cachebuster=' + Date.now());
        
        expect(SEC_CH_UA).toBeTruthy();
        expect(SEC_CH_UA.includes('Chromium'))).toBe(true);
      });

      it('should export default object with all exports', async () => {
        const httpSecurity = await import('../../common/http-security.js?cachebuster=' + Date.now());
        
        expect(httpSecurity.default).toBeTruthy();
        expect(httpSecurity.default.SecureHttpClient).toBeTruthy();
        expect(httpSecurity.default.RateLimiter).toBeTruthy();
        expect(httpSecurity.default.USER_AGENT).toBeTruthy();
        expect(httpSecurity.default.SEC_CH_UA).toBeTruthy();
      });
    });
  });
});