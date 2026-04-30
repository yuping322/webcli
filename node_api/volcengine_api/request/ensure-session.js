import { ensureAuth, loadAuth } from '../../common_auth/auto-login.js';

export async function ensureVolcengineSession(options = {}) {
  const auth = await ensureAuth('volcengine', {
    forceRefresh: options.forceRefresh || false,
    method: options.method || 'all',
  });
  return { ...auth, refreshed: true };
}

export function loadVolcengineSession() {
  return loadAuth('volcengine');
}
