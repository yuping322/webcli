import { ensureAuth, loadAuth } from '../../common_auth/auto-login.js';

export async function ensureChatGPTSession(options = {}) {
  const auth = await ensureAuth('chatgpt', {
    forceRefresh: options.forceRefresh || false,
    method: options.method || 'all',
  });
  return { ...auth, refreshed: true };
}

export function loadChatGPTSession() {
  return loadAuth('chatgpt');
}
