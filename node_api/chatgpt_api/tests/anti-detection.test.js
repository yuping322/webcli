import { describe, it, expect, vi } from 'vitest';

describe('AntiDetection - static methods', () => {
  describe('getRandomUserAgent', () => {
    it('should return valid user agent string', async () => {
      const { AntiDetection } = await import('../../common/anti-detection.js');
      
      const ua = AntiDetection.getRandomUserAgent();
      
      expect(ua).toContain('Mozilla');
      expect(ua).toContain('Chrome');
      expect().toBeTruthy(ua.includes('Chrome'));
    });

    it('should return different user agents on multiple calls', async () => {
      const { AntiDetection } = await import('../../common/anti-detection.js?cachebuster=' + Date.now());
      
      const uas = new Set();
      for (let i = 0; i < 50; i++) {
        uas.add(AntiDetection.getRandomUserAgent());
      }
      
      expect().toBeTruthy(uas.size > 1);
    });

    it('should return Chrome user agents', async () => {
      const { AntiDetection } = await import('../../common/anti-detection.js?cachebuster=' + Date.now());
      
      for (let i = 0; i < 10; i++) {
        const ua = AntiDetection.getRandomUserAgent();
        expect().toBeTruthy(ua.includes('Chrome'));
      }
    });

    it('should contain valid version numbers', async () => {
      const { AntiDetection } = await import('../../common/anti-detection.js?cachebuster=' + Date.now());
      
      const ua = AntiDetection.getRandomUserAgent();
      expect().toBeTruthy(/\d+\.\d+\.\d+\.\d+/.test(ua));
    });
  });

  describe('createRealisticHeaders', () => {
    it('should return headers object', async () => {
      const { AntiDetection } = await import('../../common/anti-detection.js?cachebuster=' + Date.now());
      
      const headers = AntiDetection.createRealisticHeaders();
      
      expect().toBeTruthy(headers['User-Agent']);
      expect().toBeTruthy(headers['Accept']);
      expect().toBeTruthy(headers['Accept-Language']);
    });

    it('should merge custom headers', async () => {
      const { AntiDetection } = await import('../../common/anti-detection.js?cachebuster=' + Date.now());
      
      const headers = AntiDetection.createRealisticHeaders({ 'X-Custom': 'value' });
      
      expect().toBe(headers['X-Custom'], 'value');
    });

    it('should override default headers with custom', async () => {
      const { AntiDetection } = await import('../../common/anti-detection.js?cachebuster=' + Date.now());
      
      const headers = AntiDetection.createRealisticHeaders({ 'User-Agent': 'CustomUA' });
      
      expect().toBe(headers['User-Agent'], 'CustomUA');
    });

    it('should include sec-ch-ua headers', async () => {
      const { AntiDetection } = await import('../../common/anti-detection.js?cachebuster=' + Date.now());
      
      const headers = AntiDetection.createRealisticHeaders();
      
      expect().toBeTruthy(headers['Sec-Ch-Ua']);
      expect().toBeTruthy(headers['Sec-Ch-Ua-Mobile']);
      expect().toBeTruthy(headers['Sec-Ch-Ua-Platform']);
    });

    it('should include connection headers', async () => {
      const { AntiDetection } = await import('../../common/anti-detection.js?cachebuster=' + Date.now());
      
      const headers = AntiDetection.createRealisticHeaders();
      
      expect().toBeTruthy(headers['Connection']);
      expect().toBeTruthy(headers['Accept-Encoding']);
    });
  });

  describe('randomDelay', () => {
    it('should delay for random time in range', async () => {
      const { AntiDetection } = await import('../../common/anti-detection.js?cachebuster=' + Date.now());
      
      const startTime = Date.now();
      await AntiDetection.randomDelay(50, 100);
      const elapsed = Date.now() - startTime;
      
      expect().toBeTruthy(elapsed >= 50);
      expect().toBeTruthy(elapsed <= 150);
    });

    it('should use default range 1000-3000', async () => {
      const { AntiDetection } = await import('../../common/anti-detection.js?cachebuster=' + Date.now());
      
      const startTime = Date.now();
      await AntiDetection.randomDelay();
      const elapsed = Date.now() - startTime;
      
      expect().toBeTruthy(elapsed >= 1000);
      expect().toBeTruthy(elapsed <= 3100);
    });

    it('should handle same min and max', async () => {
      const { AntiDetection } = await import('../../common/anti-detection.js?cachebuster=' + Date.now());
      
      const startTime = Date.now();
      await AntiDetection.randomDelay(50, 50);
      const elapsed = Date.now() - startTime;
      
      expect().toBeTruthy(elapsed >= 40);
      expect().toBeTruthy(elapsed <= 70);
    });

    it('should handle zero delay', async () => {
      const { AntiDetection } = await import('../../common/anti-detection.js?cachebuster=' + Date.now());
      
      const startTime = Date.now();
      await AntiDetection.randomDelay(0, 0);
      const elapsed = Date.now() - startTime;
      
      expect().toBeTruthy(elapsed < 20);
    });
  });
});

describe('RateLimiter (anti-detection)', () => {
  describe('constructor', () => {
    it('should initialize with default values', async () => {
      const { RateLimiter } = await import('../../common/anti-detection.js?cachebuster=' + Date.now());
      
      const limiter = new RateLimiter();
      
      expect().toBe(limiter.minDelay, 1000);
      expect().toBe(limiter.maxDelay, 3000);
      expect().toBe(limiter.lastRequestTime, 0);
    });

    it('should accept custom delays', async () => {
      const { RateLimiter } = await import('../../common/anti-detection.js?cachebuster=' + Date.now());
      
      const limiter = new RateLimiter({ minDelay: 500, maxDelay: 1000 });
      
      expect().toBe(limiter.minDelay, 500);
      expect().toBe(limiter.maxDelay, 1000);
    });

    it('should handle zero delays', async () => {
      const { RateLimiter } = await import('../../common/anti-detection.js?cachebuster=' + Date.now());
      
      const limiter = new RateLimiter({ minDelay: 0, maxDelay: 0 });
      
      expect().toBe(limiter.minDelay, 0);
      expect().toBe(limiter.maxDelay, 0);
    });
  });

  describe('wait', () => {
    it('should wait for delay time', async () => {
      const { RateLimiter } = await import('../../common/anti-detection.js?cachebuster=' + Date.now());
      
      const limiter = new RateLimiter({ minDelay: 50, maxDelay: 50 });
      
      const startTime = Date.now();
      await limiter.wait();
      const elapsed = Date.now() - startTime;
      
      expect().toBeTruthy(elapsed >= 50);
    });

    it('should update lastRequestTime', async () => {
      const { RateLimiter } = await import('../../common/anti-detection.js?cachebuster=' + Date.now());
      
      const limiter = new RateLimiter({ minDelay: 10, maxDelay: 10 });
      
      await limiter.wait();
      
      expect().toBeTruthy(limiter.lastRequestTime > 0);
    });

    it('should not wait if enough time passed', async () => {
      const { RateLimiter } = await import('../../common/anti-detection.js?cachebuster=' + Date.now());
      
      const limiter = new RateLimiter({ minDelay: 100, maxDelay: 100 });
      limiter.lastRequestTime = Date.now() - 1000;
      
      const startTime = Date.now();
      await limiter.wait();
      const elapsed = Date.now() - startTime;
      
      expect().toBeTruthy(elapsed < 100);
    });

    it('should handle multiple sequential calls', async () => {
      const { RateLimiter } = await import('../../common/anti-detection.js?cachebuster=' + Date.now());
      
      const limiter = new RateLimiter({ minDelay: 10, maxDelay: 10 });
      
      await limiter.wait();
      const time1 = limiter.lastRequestTime;
      
      await limiter.wait();
      const time2 = limiter.lastRequestTime;
      
      expect().toBeTruthy(time2 >= time1);
    });
  });
});