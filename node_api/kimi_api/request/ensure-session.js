import { ensureAuth, loadAuth } from '../../common_auth/auto-login.js';
import { existsSync, readFileSync } from 'fs';
import { join } from 'path';

const SESSION_ROOT = join(process.cwd(), '.sessions');

function fallbackAuth() {
  const sessionPath = join(SESSION_ROOT, 'kimi.json');
  if (existsSync(sessionPath)) {
    const session = JSON.parse(readFileSync(sessionPath, 'utf-8'));
    if (session.cookies && session.cookies.length > 0) {
      const cookieHeader = session.cookies
        .map(c => `${c.name}=${c.value}`)
        .join('; ');
      return {
        cookies: session.cookies,
        cookieHeader,
        user: session.user || 'unknown',
        localStorage: session.localStorage || null,
        refreshed: false
      };
    }
    if (session.localStorage?.access_token) {
      return {
        cookies: session.cookies || [],
        cookieHeader: '',
        user: session.user || 'unknown',
        localStorage: session.localStorage,
        refreshed: false
      };
    }
  }
  throw new Error('无法从 session 文件获取认证信息');
}

export async function ensureKimiSession(options = {}) {
  try {
    const auth = await ensureAuth('kimi', {
      forceRefresh: options.forceRefresh || false,
      method: options.method || 'local',
    });
    return { ...auth, refreshed: true };
  } catch (error) {
    console.log('⚠️  主认证失败，尝试备用方案...');
    return fallbackAuth();
  }
}

export function loadKimiSession() {
  try {
    return loadAuth('kimi');
  } catch (error) {
    return { cookies: [] };
  }
}
