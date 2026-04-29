import { ensureAuth, loadAuth } from '../../common_auth/auto-login.js';
import fs from 'node:fs';
import path from 'node:path';
import { SESSION_FILE } from '../paths.js';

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

export async function withAutoRelogin(credentials, fn) {
  let cookies = (await ensureTHSQuantSession(credentials)).cookies;
  try {
    return await fn(cookies);
  } catch (err) {
    const isSessionError =
      err.message.includes('Not logged in') ||
      err.message.includes('401') ||
      err.message.includes('403') ||
      err.message.includes('Unauthorized') ||
      err.message.includes('login') ||
      err.message.includes('session');

    if (!isSessionError) throw err;

    console.error(`Session appears invalid (${err.message}), re-logging in...`);
    try { fs.unlinkSync(SESSION_FILE); } catch (_) {}
    cookies = (await ensureTHSQuantSession({ ...credentials, forceRefresh: true })).cookies;
    return await fn(cookies);
  }
}
