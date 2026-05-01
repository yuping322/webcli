import { ensureAuth, loadAuth } from '../../common_auth/auto-login.js';
import { existsSync, readFileSync } from 'fs';
import { join } from 'path';

// 备用认证方案 - 当 auto-login.js 失败时使用
async function fallbackAuth() {
  // 尝试从 session 文件加载
  const sessionPath = join(process.cwd(), '.sessions', 'kimi.json');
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
      method: 'session-only', // 只使用 session 方式，避免 inspectPageAuth
    });
    return { ...auth, refreshed: true };
  } catch (error) {
    // 如果 auto-login 失败，尝试备用方案
    console.log('⚠️  主认证失败，尝试备用方案...');
    return await fallbackAuth();
  }
}

export function loadKimiSession() {
  try {
    return loadAuth('kimi');
  } catch (error) {
    // 如果加载失败，返回空对象
    return { cookies: [] };
  }
}
