import { ensureAuth, loadAuth } from '../../common_auth/auto-login.js';

export async function ensureBigQuantSession(options = {}) {
  const auth = await ensureAuth('bigquant', {
    forceRefresh: options.forceRefresh || false,
    method: options.method || 'all',
  });
  return { ...auth, refreshed: true };
}

export function loadBigQuantSession() {
  return loadAuth('bigquant');
}
