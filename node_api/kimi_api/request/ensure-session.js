import { ensureAuth } from '../../common_auth/auto-login.js';

export async function ensureKimiSession(options = {}) {
  return await ensureAuth('kimi', options);
}