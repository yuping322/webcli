import { ensureAuth, loadAuth } from '../../common_auth/auto-login.js';

export async function ensureDoubaoSession(options = {}) {
  const auth = await ensureAuth('doubao', {
    forceRefresh: options.forceRefresh || false,
    method: options.method || 'all',
  });
  return { ...auth, refreshed: true };
}

export function loadDoubaoSession() {
  return loadAuth('doubao');
}