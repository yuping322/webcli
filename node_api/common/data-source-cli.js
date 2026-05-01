/**
 * 统一数据源 CLI 模块
 * 提供自动 Session 发现 + Auto-login + 统一错误格式
 *
 * 所有 data_source/xxx_data_cli.js 共享此模块
 */

import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));

/**
 * 查找 Session 文件:
 * 1. 优先使用环境变量 XXX_SESSION_FILE
 * 2. 尝试 .sessions/ 目录下的 <site>.json
 * 3. 回退到平台目录下的 data/session.json
 */
export function resolveSessionFile(site, envVar) {
  const envFile = process.env[envVar];
  if (envFile && existsSync(envFile)) return envFile;

  const sessionsDir = path.join(__dirname, '..', '.sessions');
  const sessionFile = path.join(sessionsDir, `${site}.json`);
  if (existsSync(sessionFile)) {
    console.warn(` ✓ 自动发现 Session: ${sessionFile}`);
    return sessionFile;
  }

  return '';
}

/**
 * 确保 Session 有效，过期则自动登录
 */
export async function ensureSession(site, sessionFile, notebookUrl) {
  if (sessionFile && existsSync(sessionFile)) {
    try {
      const data = JSON.parse(readFileSync(sessionFile, 'utf8'));
      const capturedAt = data.capturedAt ? new Date(data.capturedAt) : null;
      const hoursSinceCapture = capturedAt ? (Date.now() - capturedAt) / (1000 * 60 * 60) : Infinity;

      if (hoursSinceCapture < 168 && data.login?.loggedIn) {
        return sessionFile;
      }
      console.warn(` ⚠ Session 已过期 (${Math.round(hoursSinceCapture)}h)，重新登录...`);
    } catch {
      console.warn(` ⚠ Session 文件损坏，重新登录...`);
    }
  } else {
    console.warn(` ⚠ 未找到 Session，尝试自动登录...`);
  }

  const { ensureAuth } = await import('../common_auth/auto-login.js');
  const auth = await ensureAuth(site, { forceRefresh: true, notebookUrl });

  const resultFile = auth.sessionFile || sessionFile;
  if (resultFile && existsSync(resultFile)) {
    console.warn(` ✓ 登录成功: ${resultFile}`);
  }
  return resultFile;
}

/**
 * 统一输出 JSON 结果
 */
export function outputResult(data) {
  console.log(JSON.stringify(data, null, 2));
}

/**
 * 输出错误（统一格式）
 */
export function outputError(functionName, source, message) {
  const result = {
    status: 'error',
    code: 'NOT_SUPPORTED',
    source,
    function: functionName,
    message: `${source} 不支持该接口: ${functionName}`,
    detail: message || ''
  };
  console.log(JSON.stringify(result, null, 2));
}

/**
 * 输出成功结果（统一格式）
 */
export function outputSuccess(functionName, source, data) {
  const result = {
    status: 'ok',
    source,
    function: functionName,
    data
  };
  console.log(JSON.stringify(result, null, 2));
}

/**
 * 解析参数 - 兼容 bigquant/ricequant/joinquant 三种参数格式
 */
export function parseFunctionParams(argv) {
  const functionName = argv[0];
  let kwargs = {};

  if (argv.length > 1) {
    try {
      kwargs = JSON.parse(argv[1]);
    } catch {
      // try --function / --params format
      for (let i = 0; i < argv.length; i++) {
        if (argv[i] === '--function') {
          // skip - function name already in position
        }
        if (argv[i] === '--params' && argv[i + 1]) {
          try { kwargs = JSON.parse(argv[i + 1]); } catch {}
          break;
        }
      }
    }
  }

  return { functionName, kwargs };
}

/**
 * 列出所有可用接口
 */
export function listInterfaces(functionMap, source) {
  const interfaces = Object.entries(functionMap).map(([name, info]) => ({
    name,
    description: info.desc || '',
    params: info.params || {},
    source
  }));
  outputResult({ status: 'ok', source, interfaces });
}

/**
 * 测试连接
 */
export function testConnection(source) {
  outputResult({
    status: 'ok',
    source,
    message: 'CLI 连接正常'
  });
}