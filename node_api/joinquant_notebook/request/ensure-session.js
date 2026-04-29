import { ensureAuth, loadAuth } from '../../common_auth/auto-login.js';

export async function ensureJoinQuantSession(options = {}) {
  const auth = await ensureAuth('joinquant', {
    forceRefresh: options.forceRefresh || false,
    method: options.method || 'all',
  });
  return { ...auth, refreshed: true };
}

export function loadJoinQuantSession() {
  return loadAuth('joinquant');
}
