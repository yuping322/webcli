/**
 * 统一自动登录/会话管理模块
 *
 * 所有项目统一通过此模块获取有效 Cookie：
 *   const auth = await ensureAuth('10jqka'); // 自动验证/登录
 *   const client = new XxxClient({ ...auth });
 *
 * 策略：先尝试本地 Chrome 提取 → 自动化登录 → 手动登录
 */
import { AuthManager } from './auth-manager.js';
import site10jqka from './sites/10jqka.js';
import siteBigQuant from './sites/bigquant.js';
import siteChatGPT from './sites/chatgpt.js';
import siteGemini from './sites/gemini.js';
import siteGuorn from './sites/guorn.js';
import siteJoinQuant from './sites/joinquant.js';
import siteLixinger from './sites/lixinger.js';
import siteKimi from './sites/kimi.js';
import siteDeepSeek from './sites/deepseek.js';
import siteRiceQuant from './sites/ricequant.js';
import siteThsQuant from './sites/thsquant.js';
import siteBaidu from './sites/baidu.js';
import siteChatGLM from './sites/chatglm.js';
import siteZhipu from './sites/zhipu.js';
import siteDoubao from './sites/doubao.js';
import siteVolcengine from './sites/volcengine.js';
import path from 'node:path';
import fs from 'node:fs';

const siteMap = {
  '10jqka': site10jqka,
  bigquant: siteBigQuant,
  chatgpt: siteChatGPT,
  deepseek: siteDeepSeek,
  gemini: siteGemini,
  guorn: siteGuorn,
  joinquant: siteJoinQuant,
  kimi: siteKimi,
  lixinger: siteLixinger,
  ricequant: siteRiceQuant,
  thsquant: siteThsQuant,
  baidu: siteBaidu,
  chatglm: siteChatGLM,
  zhipu: siteZhipu,
  doubao: siteDoubao,
  volcengine: siteVolcengine,
};

const SESSION_ROOT = path.resolve(import.meta.dirname, '../.sessions');

/**
 * 确保指定站点有可用的登录态（自动验证/登录）
 *
 * @param {string} siteId - 站点 ID（如 '10jqka', 'bigquant' 等）
 * @param {object} options
 * @param {boolean} options.forceRefresh - 是否强制重新登录
 * @param {string} options.method - 登录方式：all | local | auto | manual
 * @returns {Promise<{cookies: Array, cookieHeader: string, sessionFile: string, user: string}>}
 */
export async function ensureAuth(siteId, options = {}) {
  const site = siteMap[siteId];
  if (!site) throw new Error(`未知站点: ${siteId}，可用: ${Object.keys(siteMap).join(', ')}`);

  const manager = new AuthManager(site);
  if (!fs.existsSync(SESSION_ROOT)) fs.mkdirSync(SESSION_ROOT, { recursive: true });

  const cookies = await manager.getValidSession({
    forceRefresh: options.forceRefresh || false,
    method: options.method || 'local',
  });

  const cookieHeader = cookies.map(c => `${c.name}=${c.value}`).join('; ');
  const session = manager.loadSession();

  return {
    cookies,
    cookieHeader,
    sessionFile: manager.sessionPath,
    user: session?.user || '',
    token: session?.token || null,
    localStorage: session?.localStorage || null,
  };
}

/**
 * 仅加载已有 Session（不触发登录流程）
 *
 * @param {string} siteId
 * @returns {{cookies: Array, cookieHeader: string, sessionFile: string, user: string, token: string|null}|null}
 */
export function loadAuth(siteId) {
  const site = siteMap[siteId];
  if (!site) return null;

  const manager = new AuthManager(site);
  const session = manager.loadSession();
  if (!session || !session.cookies) return null;

  const cookieHeader = session.cookies.map(c => `${c.name}=${c.value}`).join('; ');

  return {
    cookies: session.cookies,
    cookieHeader,
    sessionFile: manager.sessionPath,
    user: session.user || '',
    token: session.token || null,
    localStorage: session.localStorage || null,
  };
}

export { siteMap as sites };
