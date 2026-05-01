import { ensureAuth, loadAuth } from '../../common_auth/auto-login.js';

export async function ensureKimiSession(options = {}) {
  const auth = await ensureAuth('kimi', {
    forceRefresh: options.forceRefresh || false,
    method: options.method || 'all',
  });
  return { ...auth, refreshed: true };
}

export function loadKimiSession() {
  return loadAuth('kimi');
}
