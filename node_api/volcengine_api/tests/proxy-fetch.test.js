import { describe, it, expect, vi, beforeEach } from 'vitest';

describe('createProxyFetch', () => {
  beforeEach(() => {
    delete process.env.HTTPS_PROXY;
    delete process.env.HTTP_PROXY;
  });

  it('should return a fetch function when no proxy configured', async () => {
    const { createProxyFetch } = await import('../request/proxy-fetch.js');
    const fetchFn = createProxyFetch();
    expect(typeof fetchFn).toBe('function');
    // It returns a wrapper function, not the native fetch directly
    expect(fetchFn.name).not.toBe('fetch');
  });

  it('should return wrapped fetch when HTTPS_PROXY is set', async () => {
    process.env.HTTPS_PROXY = 'http://proxy:8080';
    const { createProxyFetch } = await import('../request/proxy-fetch.js');
    const fetchFn = createProxyFetch();
    expect(fetchFn).not.toBe(globalThis.fetch);
  });

  it('should return wrapped fetch when HTTP_PROXY is set', async () => {
    process.env.HTTP_PROXY = 'http://proxy:8080';
    const { createProxyFetch } = await import('../request/proxy-fetch.js');
    const fetchFn = createProxyFetch();
    expect(fetchFn).not.toBe(globalThis.fetch);
  });
});
