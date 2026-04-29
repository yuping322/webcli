/**
 * THSQuant API 执行器
 *
 * 提供统一接口调用 THSQuant 各 API 端点，返回原始数据不过滤。
 * 由客户端统一处理字段映射和返回格式。
 *
 * 使用方式:
 *   node thsquant-api-executor.js <function> [params...]
 *
 * 示例:
 *   node thsquant-api-executor.js checkLogin
 *   node thsquant-api-executor.js listStrategies
 *   node thsquant-api-executor.js getBacktestInfo <backtestId>
 *   node thsquant-api-executor.js getFullReport <backtestId>
 */

import fs from 'node:fs';
import { dirname as pathDirname, join as pathJoin } from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = pathDirname(fileURLToPath(import.meta.url));

// 加载环境变量和路径
const loadEnv = () => {
  const envPath = pathJoin(__dirname, '.env');
  if (fs.existsSync(envPath)) {
    const content = fs.readFileSync(envPath, 'utf8');
    content.split('\n').forEach(line => {
      const [key, ...vals] = line.split('=');
      if (key && vals.length) process.env[key.trim()] = vals.join('=').trim();
    });
  }
};
loadEnv();

// Session 文件路径
const SESSION_FILE = process.env.THSQUANT_SESSION_FILE ||
  pathJoin(__dirname, '..', '.sessions', 'thsquant.json');

// 加载 session
function loadSession() {
  if (!fs.existsSync(SESSION_FILE)) {
    return { cookies: [], timestamp: 0 };
  }
  try {
    return JSON.parse(fs.readFileSync(SESSION_FILE, 'utf8'));
  } catch {
    return { cookies: [], timestamp: 0 };
  }
}

// HTTP 客户端
const USER_AGENT = 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/145.0.0.0 Safari/537.36';

async function request(endpoint, body = 'isajax=1') {
  const session = loadSession();
  const cookies = session.cookies || [];
  const cookieHeader = cookies.map(c => `${c.name}=${c.value}`).join('; ');
  const origin = 'https://quant.10jqka.com.cn';
  const url = endpoint.startsWith('http') ? endpoint : `${origin}${endpoint}`;

  const requestBody = body.includes('isajax') ? body : body + '&isajax=1';

  const response = await fetch(url, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/x-www-form-urlencoded',
      'X-Requested-With': 'XMLHttpRequest',
      'User-Agent': USER_AGENT,
      'Accept': 'application/json, text/javascript, */*; q=0.01',
      'Accept-Language': 'zh-CN,zh;q=0.9',
      'Referer': `${origin}/view/study-index.html`,
      'Origin': origin,
      'Cookie': cookieHeader
    },
    body: requestBody,
    timeout: 30000
  });

  const text = await response.text();
  try {
    const trimmed = text.trim();
    if (trimmed.startsWith('callback(') && trimmed.endsWith('});')) {
      const inner = trimmed.slice('callback('.length, -2);
      return JSON.parse(inner);
    }
    if (trimmed.startsWith('(') && trimmed.endsWith(')')) {
      const inner = trimmed.slice(1, -1);
      return JSON.parse(inner);
    }
    return JSON.parse(trimmed);
  } catch (e) {
    return { raw: text.slice(0, 500), parseError: e.message };
  }
}

// API 函数定义
const apiFunctions = {
  // ─── 认证 ───────────────────────────────────────────────

  checkLogin: {
    params: [],
    async execute() {
      const data = await request('/platform/user/getauthdata');
      return {
        logged: data.errorcode === 0,
        userId: data.result?.user_id,
        raw: data
      };
    }
  },

  // ─── 策略管理 ────────────────────────────────────────────

  listStrategies: {
    params: [],
    async execute() {
      const data = await request('/platform/algorithms/queryall2/', 'isajax=1&datatype=jsonp');
      if (data.errorcode !== 0) throw new Error(data.errormsg || '获取策略列表失败');
      return {
        strategies: (data.result?.strategys || []).map(s => ({
          id: s.algo_id,
          name: s.algo_name,
          backtestCount: s.backtest_number,
          latestBacktestId: s.backtest_id,
          modified: s.modified,
          raw: s
        })),
        raw: data
      };
    }
  },

  getStrategyInfo: {
    params: ['algoId'],
    async execute(args) {
      const algoId = args[0];
      const data = await request('/platform/algorithms/queryinfo/', `algoId=${algoId}&isajax=1`);
      if (data.errorcode !== 0) throw new Error(data.errormsg || '获取策略信息失败');
      return { info: data.result, raw: data };
    }
  },

  getStrategyContext: {
    params: ['algoId'],
    async execute(args) {
      const algoId = args[0];
      const info = await apiFunctions.getStrategyInfo.execute([algoId]);
      const login = await apiFunctions.checkLogin.execute([]);
      return {
        algoId: info.info._id || algoId,
        name: info.info.algo_name,
        userId: login.userId,
        language: info.info.language,
        stockMarket: info.info.stock_market,
        raw: info
      };
    }
  },

  saveStrategy: {
    params: ['algoId', 'name', 'code'],
    async execute(args) {
      const [algoId, name, code] = args;
      const body = new URLSearchParams({
        algoId,
        algo_name: name,
        code: code || '',
        isajax: '1'
      }).toString();
      const data = await request('/platform/algorithms/update/', body);
      return {
        success: data.errorcode === 0,
        message: data.errormsg,
        raw: data
      };
    }
  },

  createStrategy: {
    params: ['name', 'code', 'stockMarket'],
    async execute(args) {
      const [name, code = '', stockMarket = 'STOCK'] = args;
      const body = new URLSearchParams({
        algoName: name,
        stock_market: stockMarket,
        algoCode: code,
        isajax: '1'
      }).toString();
      const data = await request('/platform/algorithms/add/', body);
      return {
        success: data.errorcode === 0,
        algoId: data.result?._id || data.result?.algo_id,
        message: data.errormsg,
        raw: data
      };
    }
  },

  deleteStrategy: {
    params: ['algoId'],
    async execute(args) {
      const algoId = args[0];
      const data = await request('/platform/algorithms/delete/', `algo_id=${algoId}&isajax=1`);
      return { success: data.errorcode === 0, message: data.errormsg, raw: data };
    }
  },

  // ─── 回测运行 ────────────────────────────────────────────

  runBacktest: {
    params: ['algoId', 'config'],
    async execute(args) {
      const [algoId, config = {}] = args;
      const body = new URLSearchParams({
        algoId,
        beginDate: config.beginDate || config.startDate || '2023-01-01',
        endDate: config.endDate || '2024-12-31',
        capitalBase: String(config.capitalBase || 100000),
        frequency: config.frequency || 'DAILY',
        benchmark: config.benchmark || '000300.SH',
        isajax: '1'
      }).toString();
      const data = await request('/platform/backtest/run/', body);
      if (data.errorcode !== 0) throw new Error(data.errormsg || '启动回测失败');
      const result = data.result || {};
      if (result.type === 'ERROR') {
        throw new Error(`回测启动失败: ${result.value || '策略代码错误'}`);
      }
      return {
        backtestId: result.backtest_id,
        progress: result.progress || 0,
        raw: data
      };
    }
  },

  cancelBacktest: {
    params: ['backtestId'],
    async execute(args) {
      const backtestId = args[0];
      const data = await request('/platform/backtest/cancel/', `backTestId=${backtestId}&isajax=1`);
      return { success: data.errorcode === 0, message: data.errormsg, raw: data };
    }
  },

  pollBacktestStatus: {
    params: ['backtestId'],
    async execute(args) {
      const backtestId = args[0];
      const data = await request('/platform/backtest/backtestloop/', `backTestId=${backtestId}&isajax=1`);
      if (data.errorcode !== 0) return { status: 'ERROR', error: data.errormsg, raw: data };
      return {
        status: data.result?.status,
        progress: data.result?.progress || 0,
        debug: data.result?.debug,
        raw: data.result
      };
    }
  },

  waitForBacktest: {
    params: ['backtestId', 'options'],
    async execute(args) {
      const [backtestId, options = {}] = args;
      const { maxWait = 300000, interval = 3000 } = options;
      const start = Date.now();

      while (Date.now() - start < maxWait) {
        await new Promise(r => setTimeout(r, interval));
        const status = await apiFunctions.pollBacktestStatus.execute([backtestId]);
        if (status.status === 'SUCCESS') return { success: true, status, raw: status };
        if (status.status === 'FAILED' || status.status === 'ERROR') {
          return { success: false, status, error: status.error || '回测失败', raw: status };
        }
      }
      return { success: false, error: '回测超时' };
    }
  },

  // ─── 回测结果 ────────────────────────────────────────────

  getBacktestInfo: {
    params: ['backtestId'],
    async execute(args) {
      const backtestId = args[0];
      const data = await request('/platform/backtest/queryinfo/', `backTestId=${backtestId}&isajax=1`);
      if (data.errorcode !== 0) throw new Error(data.errormsg || '获取回测信息失败');
      return { info: data.result, raw: data };
    }
  },

  getBacktestDetail: {
    params: ['backtestId'],
    async execute(args) {
      const backtestId = args[0];
      const data = await request('/platform/backtest/backtestdetail/', `backTestId=${backtestId}&isajax=1`);
      if (data.errorcode !== 0) throw new Error(data.errormsg || '获取回测详情失败');
      return { detail: data.result, raw: data };
    }
  },

  getBacktestPerformance: {
    params: ['backtestId'],
    async execute(args) {
      const backtestId = args[0];
      const data = await request('/platform/backtest/backtestperformance', `backTestId=${backtestId}&isajax=1`);
      if (data.errorcode !== 0) throw new Error(data.errormsg || '获取回测绩效失败');
      return { performance: data.result, raw: data };
    }
  },

  getTradeLog: {
    params: ['backtestId'],
    async execute(args) {
      const backtestId = args[0];
      const data = await request('/platform/backtest/tradelog', `backTestId=${backtestId}&isajax=1`);
      return {
        trades: data.result?.data || data.result || [],
        raw: data
      };
    }
  },

  getBacktestLog: {
    params: ['backtestId'],
    async execute(args) {
      const backtestId = args[0];
      const data = await request('/platform/backtest/backtestlog/', `backTestId=${backtestId}&isajax=1`);
      return {
        logs: data.result?.list || data.result || [],
        raw: data
      };
    }
  },

  getDailyPositionGains: {
    params: ['backtestId'],
    async execute(args) {
      const backtestId = args[0];
      const data = await request('/platform/backtest/dailypositiongains', `backTestId=${backtestId}&isajax=1`);
      return {
        dailyGains: data.result?.data || data.result || [],
        raw: data
      };
    }
  },

  getBacktestSpecificInfo: {
    params: ['backtestId', 'type'],
    async execute(args) {
      const [backtestId, type = 'profit'] = args;
      const data = await request('/platform/backtest/backspecificinfo', `backTestId=${backtestId}&type=${type}&isajax=1`);
      return { info: data.errorcode === 0 ? data.result : null, raw: data };
    }
  },

  getRiskAnalysis: {
    params: ['backtestId'],
    async execute(args) {
      const backtestId = args[0];
      const data = await request('/platform/backtest/getriskanalysis', `backTestId=${backtestId}&isajax=1`);
      return { risk: data.errorcode === 0 ? data.result : null, raw: data };
    }
  },

  // ─── 回测历史 ────────────────────────────────────────────

  getLatestBacktest: {
    params: ['algoId'],
    async execute(args) {
      const algoId = args[0];
      const data = await request('/platform/backtest/querylatest/', `algoId=${algoId}&query=status&isajax=1`);
      return { latest: data.errorcode === 0 ? data.result : null, raw: data };
    }
  },

  listBacktests: {
    params: ['algoId', 'page', 'num'],
    async execute(args) {
      const [algoId, page = 1, num = 10] = args;
      const data = await request('/platform/backtest/queryall/', `algo_id=${algoId}&page=${page}&num=${num}&isajax=1`);
      return {
        history: data.errorcode === 0 ? (data.result?.history || []) : [],
        raw: data
      };
    }
  },

  // ─── 完整报告 ────────────────────────────────────────────

  getFullReport: {
    params: ['backtestId'],
    async execute(args) {
      const backtestId = args[0];
      const [detail, performance, tradeLog, backtestLog, dailyGains, specificInfo] = await Promise.allSettled([
        apiFunctions.getBacktestDetail.execute([backtestId]),
        apiFunctions.getBacktestPerformance.execute([backtestId]),
        apiFunctions.getTradeLog.execute([backtestId]),
        apiFunctions.getBacktestLog.execute([backtestId]),
        apiFunctions.getDailyPositionGains.execute([backtestId]),
        apiFunctions.getBacktestSpecificInfo.execute([backtestId, 'profit'])
      ]);

      const get = r => r.status === 'fulfilled' ? r.value : null;

      return {
        backtestId,
        detail: get(detail),
        performance: get(performance),
        tradeLog: get(tradeLog),
        backtestLog: get(backtestLog),
        dailyGains: get(dailyGains),
        specificInfo: get(specificInfo)
      };
    }
  },

  // ─── 工具 ────────────────────────────────────────────────

  getSessionInfo: {
    params: [],
    async execute() {
      const session = loadSession();
      return {
        hasCookies: (session.cookies || []).length > 0,
        cookieCount: (session.cookies || []).length,
        timestamp: session.timestamp,
        age: Date.now() - (session.timestamp || 0),
        raw: session
      };
    }
  }
};

// 主函数入口
async function main() {
  const args = process.argv.slice(2);

  if (args.length === 0 || args[0] === 'help' || args[0] === '--help') {
    console.log('THSQuant API 执行器');
    console.log('==================');
    console.log('用法: node thsquant-api-executor.js <function> [params...]');
    console.log('');
    console.log('可用函数:');
    for (const [name, def] of Object.entries(apiFunctions)) {
      const params = def.params.join(', ');
      console.log(`  ${name}${params ? ` (${params})` : ''}`);
    }
    console.log('');
    console.log('示例:');
    console.log('  node thsquant-api-executor.js checkLogin');
    console.log('  node thsquant-api-executor.js listStrategies');
    console.log('  node thsquant-api-executor.js getBacktestInfo <backtestId>');
    console.log('  node thsquant-api-executor.js getFullReport <backtestId>');
    process.exit(0);
  }

  const funcName = args[0];
  const func = apiFunctions[funcName];

  if (!func) {
    console.error(`未知函数: ${funcName}`);
    console.error('使用 "help" 查看可用函数');
    process.exit(1);
  }

  try {
    // 解析参数
    let params;
    if (args.length > 1) {
      // 尝试解析 JSON 参数
      try {
        params = JSON.parse(args.slice(1).join(' '));
        if (!Array.isArray(params)) params = [params];
      } catch {
        // 如果不是 JSON，按顺序传递参数
        params = args.slice(1);
      }
    } else {
      params = [];
    }

    // 执行函数
    const result = await func.execute(params);
    console.log(JSON.stringify(result, null, 2));
  } catch (error) {
    console.error(`Error: ${error.message}`);
    process.exit(1);
  }
}

main();