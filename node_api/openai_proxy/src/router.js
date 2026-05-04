import { resolveProvider, FALLBACK_CHAIN, MOCK_MODE } from './config.js';
import { ChatGPTProvider } from './providers/chatgpt-provider.js';
import { GeminiProvider } from './providers/gemini-provider.js';
import { KimiProvider } from './providers/kimi-provider.js';
import { DeepSeekProvider } from './providers/deepseek-provider.js';
import { DoubaoProvider } from './providers/doubao-provider.js';
import { VolcengineProvider } from './providers/volcengine-provider.js';
import { ZhipuProvider } from './providers/zhipu-provider.js';
import { ChatGLMProvider } from './providers/chatglm-provider.js';
import { MockProvider } from './providers/mock-provider.js';

const registry = {
  chatgpt: new ChatGPTProvider(),
  gemini: new GeminiProvider(),
  kimi: new KimiProvider(),
  deepseek: new DeepSeekProvider(),
  doubao: new DoubaoProvider(),
  volcengine: new VolcengineProvider(),
  zhipu: new ZhipuProvider(),
  chatglm: new ChatGLMProvider(),
};

const mockProvider = new MockProvider();

export async function routeChat(model, stream = false) {
  if (MOCK_MODE) {
    await mockProvider.getClient();
    return { provider: mockProvider, name: 'mock', client: mockProvider };
  }

  const primary = resolveProvider(model);
  const chain = [primary, ...(FALLBACK_CHAIN[primary] || [])];
  const errors = [];

  for (const name of chain) {
    const provider = registry[name];
    if (!provider) continue;
    try {
      const client = await provider.getClient();
      return { provider, name, client };
    } catch (error) {
      const isAuthErr = provider.isAuthError(error);
      console.warn(`[Router] ${name} unavailable: ${error.message}${isAuthErr ? ' (auth error → will fallback)' : ' (non-auth error → no fallback)'}`);
      errors.push({ name, error: error.message, auth: isAuthErr });
      // 只有认证错误才继续 fallback，其他错误直接终止
      if (!isAuthErr) {
        throw new Error(`Provider ${name} failed with non-auth error: ${error.message}`);
      }
    }
  }

  throw new Error(`No provider available for model "${model}". Errors: ${errors.map(e => `${e.name}: ${e.error}`).join('; ')}`);
}

export async function getAllProviders() {
  return registry;
}

export async function healthCheckAll() {
  const results = {};
  if (MOCK_MODE) {
    results['mock'] = { status: 'ok', latency: 0, mode: 'mock' };
    return results;
  }
  for (const [name, provider] of Object.entries(registry)) {
    const start = Date.now();
    try {
      await provider.healthCheck();
      results[name] = { status: 'ok', latency: Date.now() - start };
    } catch (error) {
      results[name] = { status: 'error', latency: Date.now() - start, error: error.message };
    }
  }
  return results;
}
