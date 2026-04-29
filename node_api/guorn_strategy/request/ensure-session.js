import { ensureAuth, loadAuth } from '../../common_auth/auto-login.js';

export async function ensureGuornSession(options = {}) {
  const auth = await ensureAuth('guorn', {
    forceRefresh: options.forceRefresh || false,
    method: options.method || 'all',
  });
  return { ...auth, refreshed: true };
}

export function loadGuornSession() {
  return loadAuth('guorn');
}
