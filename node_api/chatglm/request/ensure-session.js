import { ensureAuth, loadAuth } from '../../common_auth/auto-login.js';

export async function ensureZhipuSession(options = {}) {
  const auth = await ensureAuth('zhipu', {
    forceRefresh: options.forceRefresh || false,
    method: options.method || 'all',
  });
  return { ...auth, refreshed: true };
}

export function loadZhipuSession() {
  return loadAuth('zhipu');
}
