import { ensureAuth, loadAuth } from '../../common_auth/auto-login.js';

export async function ensureGeminiSession(options = {}) {
  const auth = await ensureAuth('gemini', {
    forceRefresh: options.forceRefresh || false,
    method: options.method || 'all',
  });
  return { ...auth, refreshed: true };
}

export function loadGeminiSession() {
  return loadAuth('gemini');
}
