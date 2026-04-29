import fs from 'node:fs';
import path from 'node:path';
import { ensureAuth } from '../../common_auth/auto-login.js';
import { SESSION_FILE } from '../paths.js';
import { JoinQuantClient } from './joinquant-client.js';

function resolveSessionFile(sessionFile) {
  return path.resolve(sessionFile || SESSION_FILE);
}

export async function ensureJoinQuantSession(options = {}) {
  const sessionFile = resolveSessionFile(options.sessionFile);
  const notebookUrl = options.notebookUrl;

  if (!notebookUrl) {
    throw new Error('ensureJoinQuantSession 缺少 notebookUrl');
  }

  // 尝试使用已有 session
  if (fs.existsSync(sessionFile) && !options.forceRefresh) {
    try {
      const client = new JoinQuantClient({
        sessionFile,
        notebookUrl,
        outputRoot: options.outputRoot
      });
      await client.getNotebookMetadata();
      return {
        sessionFile,
        refreshed: false,
        reason: 'existing-session-valid'
      };
    } catch (error) {
      const msg = String(error?.stack || error?.message || error || '');
      if (!/(ENOENT|Unexpected token|缺少 `_xsrf` cookie|请求失败 401|请求失败 403|接口未返回 JSON|Failed to fetch|fetch failed|ECONNRESET|socket hang up|404)/i.test(msg)) {
        return {
          sessionFile,
          refreshed: false,
          reason: 'existing-session-valid-but-target-notebook-missing'
        };
      }
    }
  }

  // 使用统一认证进行自动登录
  console.log('🔐 通过统一认证获取 JoinQuant 登录态...');
  const auth = await ensureAuth('joinquant', {
    forceRefresh: true,
    method: options.method || 'all',
  });

  return {
    sessionFile: auth.sessionFile,
    refreshed: true,
    reason: 'captured-new-session',
  };
}
