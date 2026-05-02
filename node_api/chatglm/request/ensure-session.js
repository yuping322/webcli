import { ensureAuth, loadAuth } from '../../common_auth/auto-login.js';

export async function ensureChatGLMSession(options = {}) {
  const auth = await ensureAuth('chatglm', {
    forceRefresh: options.forceRefresh || false,
    method: options.method || 'all',
  });
  return { ...auth, refreshed: true };
}

export function loadChatGLMSession() {
  return loadAuth('chatglm');
}
