import { ProxyAgent, fetch as undiciFetch } from 'undici';

const proxyUrl = process.env.HTTPS_PROXY || process.env.HTTP_PROXY || '';

export function createProxyAgent() {
  if (!proxyUrl) return null;
  return new ProxyAgent(proxyUrl);
}

export function createProxyFetch(customProxyUrl) {
  const targetProxy = customProxyUrl || proxyUrl;
  if (!targetProxy) {
    // Return a function that uses the current global.fetch at call time (for testability)
    return (url, options = {}) => global.fetch(url, options);
  }
  // Important: route via stderr. cli.js consumers rely on stdout carrying
  // parseable JSON, so a console.log() here would corrupt every JSON-only
  // contract downstream.
  console.error(`🔌 使用代理: ${targetProxy}`);
  const dispatcher = new ProxyAgent(targetProxy);
  return (url, options = {}) => undiciFetch(url, { ...options, dispatcher });
}

export const proxyFetch = createProxyFetch();
export const hasProxy = !!proxyUrl;
export { proxyUrl };
