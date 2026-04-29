import { ensureAuth, loadAuth } from '../../common_auth/auto-login.js';

export async function ensureTHSQuantSession(options = {}) {
  const auth = await ensureAuth('thsquant', {
    forceRefresh: options.forceRefresh || false,
    method: options.method || 'all',
  });
  return { ...auth, refreshed: true };
}

export function loadTHSQuantSession() {
  return loadAuth('thsquant');
}
