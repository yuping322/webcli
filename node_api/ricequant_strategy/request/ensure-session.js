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

export async function withAutoRelogin(credentials, fn) {
  let auth = await ensureAuth('ricequant');
  try {
    return await fn(auth.cookies);
  } catch (err) {
    const isSessionError =
      err.message.includes('No workspace found') ||
      err.message.includes('401') ||
      err.message.includes('403') ||
      err.message.includes('Unauthorized') ||
      err.message.includes('not logged in') ||
      err.message.includes('login');

    if (!isSessionError) throw err;

    console.error(`Session appears invalid (${err.message}), re-logging in...`);
    auth = await ensureAuth('ricequant', { forceRefresh: true });
    return await fn(auth.cookies);
  }
}