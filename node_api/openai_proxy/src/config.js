import dotenv from 'dotenv';
import { fileURLToPath } from 'url';
import { dirname, join } from 'path';

const __dirname = dirname(fileURLToPath(import.meta.url));
dotenv.config({ path: join(__dirname, '..', '..', '..', 'common_auth', '.env') });

export const PORT = process.env.OPENAI_PROXY_PORT || process.env.PORT || 3000;
export const API_KEY = process.env.OPENAI_PROXY_API_KEY || process.env.API_KEY || 'sk-proxy';
export const MOCK_MODE = process.env.OPENAI_PROXY_MOCK === 'true';

export const MODEL_REGISTRY = {
  'gpt-4': { provider: 'chatgpt', aliases: ['gpt-4o', 'gpt-4-turbo', 'gpt-4o-mini', 'gpt-3.5-turbo'] },
  'gemini-pro': { provider: 'gemini', aliases: ['gemini-1.5', 'gemini-2.0', 'gemini-ultra', 'gemini-flash'] },
  'moonshot': { provider: 'kimi', aliases: ['kimi-k2', 'kimi-v1'] },
  'deepseek-chat': { provider: 'deepseek', aliases: ['deepseek-reasoner', 'deepseek-coder'] },
  'doubao': { provider: 'doubao', aliases: ['doubao-pro', 'doubao-lite'] },
  'volcengine': { provider: 'volcengine', aliases: ['ark-', 'doubao-volc'] },
  'glm-': { provider: 'zhipu', aliases: [] },
  'chatglm-': { provider: 'chatglm', aliases: [] },
};

export const FALLBACK_CHAIN = {
  chatgpt: ['gemini', 'deepseek', 'kimi'],
  gemini: ['chatgpt', 'deepseek', 'kimi'],
  kimi: ['deepseek', 'chatgpt', 'gemini'],
  deepseek: ['chatgpt', 'gemini', 'kimi'],
  doubao: ['chatgpt', 'gemini', 'deepseek'],
  volcengine: ['chatgpt', 'gemini', 'deepseek'],
  zhipu: ['chatglm', 'chatgpt', 'gemini'],
  chatglm: ['zhipu', 'chatgpt', 'gemini'],
};

export const PROVIDER_CAPABILITIES = {
  chatgpt:    { supportsStream: false, authType: 'cookie',   requiresAuth: true },
  gemini:     { supportsStream: false, authType: 'cookie',   requiresAuth: true },
  kimi:       { supportsStream: true,  authType: 'cookie',   requiresAuth: true },
  deepseek:   { supportsStream: true,  authType: 'token',    requiresAuth: true },
  doubao:     { supportsStream: true,  authType: 'cookie',   requiresAuth: true },
  volcengine: { supportsStream: true,  authType: 'cookie',   requiresAuth: true },
  zhipu:      { supportsStream: false, authType: 'browser',  requiresAuth: true },
  chatglm:    { supportsStream: false, authType: 'browser',  requiresAuth: true },
  mock:       { supportsStream: false, authType: 'none',     requiresAuth: false },
};

export function getProviderCapabilities(name) {
  return PROVIDER_CAPABILITIES[name] || { supportsStream: false, authType: 'unknown', requiresAuth: true };
}

export const PROVIDER_MODELS = {
  chatgpt: ['gpt-4', 'gpt-4o', 'gpt-4-turbo', 'gpt-4o-mini', 'gpt-3.5-turbo'],
  gemini: ['gemini-pro', 'gemini-1.5-pro', 'gemini-1.5-flash', 'gemini-2.0-flash', 'gemini-pro-vision'],
  kimi: ['moonshot-v1-8k', 'moonshot-v1-32k', 'moonshot-v1-128k', 'kimi-k2', 'kimi-k2.5'],
  deepseek: ['deepseek-chat', 'deepseek-reasoner', 'deepseek-coder'],
  doubao: ['doubao-pro', 'doubao-lite', 'doubao-vision'],
  volcengine: ['volcengine-chat', 'doubao-volc'],
  zhipu: ['glm-5.1', 'glm-5', 'glm-5-turbo', 'glm-4.7', 'glm-4.6', 'glm-4.5-air', 'glm-4.5-airx', 'glm-5v-turbo', 'glm-4.6v', 'glm-4.7-flash', 'glm-4-flash-250414', 'glm-4v-flash'],
  chatglm: ['glm-5.1', 'glm-5', 'glm-5-turbo', 'glm-4.7', 'glm-4.6', 'glm-4.5-air', 'glm-4.5-airx', 'glm-5v-turbo', 'glm-4.6v', 'glm-4.7-flash', 'glm-4-flash-250414', 'glm-4v-flash'],
};

export function resolveProvider(model = '') {
  const m = model.toLowerCase();
  for (const [prefix, cfg] of Object.entries(MODEL_REGISTRY)) {
    if (m.startsWith(prefix) || cfg.aliases.some(a => m.includes(a))) {
      return cfg.provider;
    }
  }
  return process.env.OPENAI_PROXY_DEFAULT_PROVIDER || 'chatgpt';
}

export function getDefaultModel(provider) {
  const models = PROVIDER_MODELS[provider];
  return models ? models[0] : 'unknown';
}
