import { ensureAuth, loadAuth } from '../../common_auth/auto-login.js';

export async function ensureBaiduSession(options = {}) {
  const auth = await ensureAuth('baidu', {
    forceRefresh: options.forceRefresh || false,
    method: options.method || 'all',
  });
  return { ...auth, refreshed: true };
}

export function loadBaiduSession() {
  return loadAuth('baidu');
}
