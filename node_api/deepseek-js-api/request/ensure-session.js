import { ensureAuth, loadAuth } from '../../common_auth/auto-login.js';

export async function ensureDeepSeekSession(options = {}) {
  const auth = await ensureAuth('deepseek', {
    forceRefresh: options.forceRefresh || false,
    method: options.method || 'all',
  });
  return { ...auth, refreshed: true };
}

export function loadDeepSeekSession() {
  return loadAuth('deepseek');
}
