import { ensureAuth, loadAuth } from '../../common_auth/auto-login.js';

export async function ensure10jqkaSession(options = {}) {
  const auth = await ensureAuth('10jqka', {
    forceRefresh: options.forceRefresh || false,
    method: options.method || 'all',
  });
  return { ...auth, refreshed: true };
}

export function load10jqkaSession() {
  return loadAuth('10jqka');
}
