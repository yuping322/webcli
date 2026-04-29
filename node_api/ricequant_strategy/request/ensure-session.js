import { ensureAuth, loadAuth } from '../../common_auth/auto-login.js';

export async function ensureRiceQuantSession(options = {}) {
  const auth = await ensureAuth('ricequant', {
    forceRefresh: options.forceRefresh || false,
    method: options.method || 'all',
  });
  return { ...auth, refreshed: true };
}

export function loadRiceQuantSession() {
  return loadAuth('ricequant');
}
