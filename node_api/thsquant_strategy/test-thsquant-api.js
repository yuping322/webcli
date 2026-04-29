/**
 * THSQuant API 测试套件
 *
 * 测试所有 API 接口的可用性
 *
 * 使用方式:
 *   node test-thsquant-api.js [options]
 *
 * 选项:
 *   --list        仅列出可用测试，不执行
 *   --filter <name>  仅运行指定测试
 *   --verbose     显示详细输出
 */

import fs from 'node:fs';
import { dirname as pathDirname, join as pathJoin, basename as pathBasename } from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = pathDirname(fileURLToPath(import.meta.url));

// 加载环境变量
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

const SESSION_FILE = process.env.THSQUANT_SESSION_FILE ||
  '/Users/fengzhi/Downloads/git/testlixingren/skills/.sessions/thsquant.json';
const OUTPUT_ROOT = pathJoin(__dirname, 'data');

// HTTP 客户端
const USER_AGENT = 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/145.0.0.0 Safari/537.36';

function loadSession() {
  if (!fs.existsSync(SESSION_FILE)) return { cookies: [], timestamp: 0 };
  try {
    return JSON.parse(fs.readFileSync(SESSION_FILE, 'utf8'));
  } catch {
    return { cookies: [], timestamp: 0 };
  }
}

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

function ensureDir(filePath) {
  const dir = pathDirname(filePath);
  fs.mkdirSync(dir, { recursive: true });
}

function saveResult(name, data) {
  const filePath = pathJoin(OUTPUT_ROOT, `test-${name}-${Date.now()}.json`);
  ensureDir(filePath);
  fs.writeFileSync(filePath, JSON.stringify(data, null, 2), 'utf8');
  return filePath;
}

// 测试定义
const tests = {
  // ─── 认证测试 ────────────────────────────────────────────

  checkLogin: {
    name: 'checkLogin',
    async run(verbose) {
      const data = await request('/platform/user/getauthdata');
      const result = {
        success: data.errorcode === 0,
        logged: data.errorcode === 0,
        userId: data.result?.user_id,
        raw: data
      };
      if (verbose) console.log(`  errorcode: ${data.errorcode}, userId: ${data.result?.user_id}`);
      return result;
    }
  },

  // ─── 策略管理测试 ───────────────────────────────────────

  listStrategies: {
    name: 'listStrategies',
    async run(verbose) {
      const data = await request('/platform/algorithms/queryall2/', 'isajax=1&datatype=jsonp');
      const strategies = data.result?.strategys || [];
      const result = {
        success: data.errorcode === 0,
        count: strategies.length,
        strategies: strategies.slice(0, 5).map(s => ({
          id: s.algo_id,
          name: s.algo_name,
          backtestCount: s.backtest_number
        })),
        raw: data
      };
      if (verbose) console.log(`  策略数: ${strategies.length}, 前5个: ${strategies.slice(0, 3).map(s => s.algo_name).join(', ')}`);
      return result;
    }
  },

  // ─── 回测结果测试（使用已知回测ID）─────────────────────

  getBacktestInfo: {
    name: 'getBacktestInfo',
    params: ['69cf423b3d1ca464df041b53'],
    async run(verbose) {
      const backtestId = this.params[0];
      const data = await request('/platform/backtest/queryinfo/', `backTestId=${backtestId}&isajax=1`);
      const result = {
        success: data.errorcode === 0,
        info: data.result,
        raw: data
      };
      if (verbose && data.result) {
        console.log(`  period: ${data.result.period}, status: ${data.result.status}`);
      }
      return result;
    }
  },

  getBacktestDetail: {
    name: 'getBacktestDetail',
    params: ['69cf423b3d1ca464df041b53'],
    async run(verbose) {
      const backtestId = this.params[0];
      const data = await request('/platform/backtest/backtestdetail/', `backTestId=${backtestId}&isajax=1`);
      const result = {
        success: data.errorcode === 0,
        hasData: !!(data.result && Object.keys(data.result).length > 0),
        keys: data.result ? Object.keys(data.result) : [],
        raw: data
      };
      if (verbose) console.log(`  keys: ${result.keys.join(', ')}`);
      return result;
    }
  },

  getBacktestPerformance: {
    name: 'getBacktestPerformance',
    params: ['69cf423b3d1ca464df041b53'],
    async run(verbose) {
      const backtestId = this.params[0];
      const data = await request('/platform/backtest/backtestperformance', `backTestId=${backtestId}&isajax=1`);
      const result = {
        success: data.errorcode === 0,
        performance: data.result,
        raw: data
      };
      if (verbose && data.result) {
        const p = data.result;
        console.log(`  annual_yield: ${p.annual_yield}, sharpe: ${p.sharpe_ratio}, max_drawdown: ${p.max_drawdown}`);
      }
      return result;
    }
  },

  getTradeLog: {
    name: 'getTradeLog',
    params: ['69cf423b3d1ca464df041b53'],
    async run(verbose) {
      const backtestId = this.params[0];
      const data = await request('/platform/backtest/tradelog', `backTestId=${backtestId}&isajax=1`);
      const trades = data.result?.data || data.result || [];
      const result = {
        success: data.errorcode === 0,
        count: trades.length,
        trades: trades.slice(0, 3),
        raw: data
      };
      if (verbose) console.log(`  交易数: ${trades.length}`);
      return result;
    }
  },

  getBacktestLog: {
    name: 'getBacktestLog',
    params: ['69cf423b3d1ca464df041b53'],
    async run(verbose) {
      const backtestId = this.params[0];
      const data = await request('/platform/backtest/backtestlog/', `backTestId=${backtestId}&isajax=1`);
      const logs = data.result?.list || data.result || [];
      const result = {
        success: data.errorcode === 0,
        count: logs.length,
        logs: logs.slice(0, 3),
        raw: data
      };
      if (verbose) console.log(`  日志数: ${logs.length}`);
      return result;
    }
  },

  getDailyPositionGains: {
    name: 'getDailyPositionGains',
    params: ['69cf423b3d1ca464df041b53'],
    async run(verbose) {
      const backtestId = this.params[0];
      const data = await request('/platform/backtest/dailypositiongains', `backTestId=${backtestId}&isajax=1`);
      const gains = data.result?.data || data.result || [];
      const result = {
        success: data.errorcode === 0,
        count: gains.length,
        sample: gains.slice(0, 2),
        raw: data
      };
      if (verbose) console.log(`  每日数据数: ${gains.length}`);
      return result;
    }
  },

  getBacktestSpecificInfo: {
    name: 'getBacktestSpecificInfo',
    params: ['69cf423b3d1ca464df041b53'],
    async run(verbose) {
      const backtestId = this.params[0];
      const data = await request('/platform/backtest/backspecificinfo', `backTestId=${backtestId}&type=profit&isajax=1`);
      const result = {
        success: data.errorcode === 0,
        info: data.result,
        raw: data
      };
      if (verbose && data.result) console.log(`  has table/chart: ${!!(data.result.table || data.result.chart)}`);
      return result;
    }
  },

  getRiskAnalysis: {
    name: 'getRiskAnalysis',
    params: ['69cf423b3d1ca464df041b53'],
    async run(verbose) {
      const backtestId = this.params[0];
      const data = await request('/platform/backtest/getriskanalysis', `backTestId=${backtestId}&isajax=1`);
      const result = {
        success: data.errorcode === 0,
        risk: data.result,
        raw: data
      };
      if (verbose && data.result) console.log(`  risk keys: ${Object.keys(data.result).join(', ')}`);
      return result;
    }
  },

  // ─── 回测状态测试 ────────────────────────────────────────

  pollBacktestStatus: {
    name: 'pollBacktestStatus',
    params: ['69cf423b3d1ca464df041b53'],
    async run(verbose) {
      const backtestId = this.params[0];
      const data = await request('/platform/backtest/backtestloop/', `backTestId=${backtestId}&isajax=1`);
      const result = {
        success: data.errorcode === 0,
        status: data.result?.status,
        progress: data.result?.progress,
        raw: data.result
      };
      if (verbose) console.log(`  status: ${data.result?.status}, progress: ${data.result?.progress}`);
      return result;
    }
  },

  // ─── 完整报告测试 ────────────────────────────────────────

  getFullReport: {
    name: 'getFullReport',
    params: ['69cf423b3d1ca464df041b53'],
    async run(verbose) {
      const backtestId = this.params[0];
      const [detail, performance, tradeLog, backtestLog, dailyGains, specificInfo] = await Promise.allSettled([
        request('/platform/backtest/backtestdetail/', `backTestId=${backtestId}&isajax=1`),
        request('/platform/backtest/backtestperformance', `backTestId=${backtestId}&isajax=1`),
        request('/platform/backtest/tradelog', `backTestId=${backtestId}&isajax=1`),
        request('/platform/backtest/backtestlog/', `backTestId=${backtestId}&isajax=1`),
        request('/platform/backtest/dailypositiongains', `backTestId=${backtestId}&isajax=1`),
        request('/platform/backtest/backspecificinfo', `backTestId=${backtestId}&type=profit&isajax=1`)
      ]);

      const get = r => r.status === 'fulfilled' ? r.value : null;

      const result = {
        success: true,
        backtestId,
        detail: get(detail),
        performance: get(performance),
        tradeLog: get(tradeLog),
        backtestLog: get(backtestLog),
        dailyGains: get(dailyGains),
        specificInfo: get(specificInfo)
      };

      if (verbose) {
        console.log(`  detail: ${!!result.detail?.result}, performance: ${!!result.performance?.result}`);
        console.log(`  tradeLog: ${(result.tradeLog?.result?.data || []).length} trades`);
        console.log(`  dailyGains: ${(result.dailyGains?.result?.data || []).length} days`);
      }
      return result;
    }
  },

  // ─── Session 测试 ───────────────────────────────────────

  getSessionInfo: {
    name: 'getSessionInfo',
    async run(verbose) {
      const session = loadSession();
      const result = {
        success: true,
        hasCookies: (session.cookies || []).length > 0,
        cookieCount: (session.cookies || []).length,
        timestamp: session.timestamp,
        age: Date.now() - (session.timestamp || 0),
        cookieNames: (session.cookies || []).map(c => c.name)
      };
      if (verbose) {
        console.log(`  cookies: ${result.cookieCount}, age: ${Math.round(result.age / 60000)}min`);
        console.log(`  names: ${result.cookieNames.join(', ')}`);
      }
      return result;
    }
  }
};

// 运行测试
async function runTests(options = {}) {
  const { filter, verbose, listOnly } = options;
  const session = loadSession();

  console.log('═══════════════════════════════════════');
  console.log('  THSQuant API 测试套件');
  console.log('═══════════════════════════════════════\n');

  // 检查 session
  console.log('Session 检查:');
  if (session.cookies?.length > 0) {
    console.log(`  ✓ 已加载 ${session.cookies.length} 个 cookies`);
    console.log(`  创建时间: ${new Date(session.timestamp).toLocaleString()}`);
    console.log(`  有效期: ${Math.round((Date.now() - session.timestamp) / 60000)} 分钟\n`);
  } else {
    console.log('  ✗ 无有效 session，请先运行浏览器登录\n');
    process.exit(1);
  }

  // 确定要运行的测试
  const toRun = filter
    ? Object.entries(tests).filter(([name]) => name.includes(filter))
    : Object.entries(tests);

  if (toRun.length === 0) {
    console.log('没有匹配的测试');
    return;
  }

  console.log(`将运行 ${toRun.length} 个测试\n`);

  const results = [];
  let passed = 0;
  let failed = 0;

  for (const [name, test] of toRun) {
    process.stdout.write(`[${name}] `);

    try {
      const result = await test.run(verbose);
      results.push({ name, success: true, result });

      if (result.success !== false && result.errorcode !== 0 && result.errorcode !== undefined && result.errorcode !== 0) {
        console.log('✗ FAILED');
        failed++;
      } else {
        console.log('✓ PASSED');
        passed++;

        // 保存结果
        const filePath = saveResult(name, result);
        if (verbose) console.log(`    保存到: ${pathBasename(filePath)}`);
      }
    } catch (error) {
      console.log(`✗ ERROR: ${error.message}`);
      results.push({ name, success: false, error: error.message });
      failed++;
    }
  }

  console.log('\n═══════════════════════════════════════');
  console.log(`  测试结果: ${passed} 通过, ${failed} 失败`);
  console.log('═══════════════════════════════════════');

  // 保存完整报告
  const reportPath = pathJoin(OUTPUT_ROOT, `test-report-${Date.now()}.json`);
  fs.writeFileSync(reportPath, JSON.stringify({
    timestamp: new Date().toISOString(),
    passed,
    failed,
    results
  }, null, 2), 'utf8');
  console.log(`\n完整报告: ${reportPath}`);

  return { passed, failed, results };
}

// 主入口
const args = process.argv.slice(2);

if (args.includes('--list')) {
  console.log('可用测试:');
  for (const [name, test] of Object.entries(tests)) {
    const params = test.params ? test.params.join(', ') : '';
    console.log(`  ${name}${params ? ` (${params})` : ''}`);
  }
  process.exit(0);
}

const filter = args.find(a => a.startsWith('--filter='))?.split('=')[1];
const verbose = args.includes('--verbose');

runTests({ filter, verbose }).then(r => {
  process.exit(r.failed > 0 ? 1 : 0);
}).catch(e => {
  console.error('测试失败:', e);
  process.exit(1);
});