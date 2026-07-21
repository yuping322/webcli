#!/usr/bin/env node
import { spawn } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const RUN_SKILL = path.join(__dirname, 'node_api/data_source/joinquant/run-skill.js');

const WORK_DIR = '/Users/yuping/Downloads/git/newwebcli/webcli-final';

const TEST_CASES = [
  {
    name: 'get_stock_daily',
    params: { symbol: '000001.XSHE', count: 5 },
    desc: '获取股票日线行情'
  },
  {
    name: 'get_stock_info',
    params: { symbol: '000001.XSHE' },
    desc: '获取股票基本信息'
  },
  {
    name: 'get_trading_calendar',
    params: { start_date: '2024-01-01', end_date: '2024-01-10' },
    desc: '获取交易日历'
  },
  {
    name: 'get_trade_days',
    params: { count: 5 },
    desc: '获取交易日列表'
  },
  {
    name: 'get_all_securities',
    params: { types: ['stock'] },
    desc: '获取股票列表'
  },
  {
    name: 'get_valuation',
    params: { symbol: '000001.XSHE', count: 3 },
    desc: '获取股票估值数据'
  },
  {
    name: 'get_dividend',
    params: { symbol: '000001.XSHE' },
    desc: '获取分红送转数据'
  },
  {
    name: 'get_index_daily',
    params: { symbol: '000300.XSHG', count: 5 },
    desc: '获取指数日线行情'
  },
  {
    name: 'get_index_components',
    params: { index_symbol: '000300.XSHG' },
    desc: '获取指数成分股'
  },
  {
    name: 'get_industry_list',
    params: { level: 'sw_l1' },
    desc: '获取行业分类列表'
  },
  {
    name: 'get_stock_industry',
    params: { symbol: '000001.XSHE' },
    desc: '获取个股行业信息'
  },
  {
    name: 'get_concept_list',
    params: {},
    desc: '获取概念板块列表'
  },
  {
    name: 'get_st_stocks',
    params: {},
    desc: '获取ST股票列表'
  },
  {
    name: 'get_etf_list',
    params: {},
    desc: '获取ETF列表'
  },
  {
    name: 'get_convert_bond_list',
    params: {},
    desc: '获取可转债列表'
  },
  {
    name: 'get_ah_premium',
    params: { start_date: '2024-01-01', end_date: '2024-01-05' },
    desc: '获取AH股溢价率数据'
  },
  {
    name: 'get_north_money',
    params: { start_date: '2024-01-01', end_date: '2024-01-10' },
    desc: '获取北向资金数据'
  },
  {
    name: 'get_dragon_tiger_list',
    params: { date: '2024-01-02' },
    desc: '获取龙虎榜明细数据'
  },
  {
    name: 'get_margin_trading',
    params: { start_date: '2024-01-01', end_date: '2024-01-10' },
    desc: '获取融资融券汇总数据'
  },
  {
    name: 'get_money_flow',
    params: { symbol: '000001.XSHE', start_date: '2024-01-01', end_date: '2024-01-10' },
    desc: '获取资金流向数据'
  }
];

function runCommand(cmd, args, options = {}) {
  return new Promise((resolve, reject) => {
    const child = spawn(cmd, args, {
      cwd: options.cwd || WORK_DIR,
      shell: true,
      stdio: ['inherit', 'pipe', 'pipe']
    });

    let stdout = '';
    let stderr = '';

    child.stdout.on('data', (data) => {
      stdout += data.toString();
    });

    child.stderr.on('data', (data) => {
      stderr += data.toString();
    });

    child.on('close', (code) => {
      if (code === 0) {
        try {
          resolve(JSON.parse(stdout));
        } catch {
          resolve({ stdout, stderr });
        }
      } else {
        reject(new Error(`Command failed with code ${code}: ${stderr}`));
      }
    });

    child.on('error', reject);
  });
}

async function runTestCase(testCase) {
  const command = `node ${RUN_SKILL} fetch-data --function ${testCase.name} --params '${JSON.stringify(testCase.params)}' --timeout 60000`;
  
  console.log(`\n▶️  测试: ${testCase.desc} (${testCase.name})`);
  console.log(`   命令: ${command}`);

  try {
    const result = await runCommand('node', [
      RUN_SKILL, 'fetch-data',
      '--function', testCase.name,
      '--params', JSON.stringify(testCase.params),
      '--timeout', '60000'
    ], { cwd: WORK_DIR });

    console.log(`   ✅ 成功`);
    return {
      ...testCase,
      success: true,
      result: result
    };
  } catch (error) {
    console.log(`   ❌ 失败: ${error.message}`);
    return {
      ...testCase,
      success: false,
      error: error.message
    };
  }
}

function generateReport(results) {
  const timestamp = new Date().toLocaleString('zh-CN');
  
  let report = '# JoinQuant 接口测试结果\n\n';
  report += `> 测试时间: ${timestamp}\n> 测试数量: ${results.length} 个接口\n\n`;
  report += '---\n\n';

  let successCount = 0;

  for (const test of results) {
    report += `## ${test.name} - ${test.desc}\n\n`;
    report += `**状态**: ${test.success ? '✅ 成功' : '❌ 失败'}\n\n`;

    if (test.success) successCount++;

    const command = `node node_api/data_source/joinquant/run-skill.js fetch-data --function ${test.name} --params '${JSON.stringify(test.params)}'`;
    report += '**命令**:\n```bash\n';
    report += command;
    report += '\n```\n\n';

    if (test.success) {
      report += '**结果**:\n```json\n';
      report += JSON.stringify(test.result, null, 2);
      report += '\n```\n\n';
    } else {
      report += `**错误**: ${test.error}\n\n`;
    }

    report += '---\n\n';
  }

  // 总结
  report += `## 测试总结\n\n`;
  report += `- 总接口数: ${results.length}\n`;
  report += `- 成功: ${successCount}\n`;
  report += `- 失败: ${results.length - successCount}\n`;

  return report;
}

async function main() {
  console.log('='.repeat(60));
  console.log('JoinQuant 接口测试开始');
  console.log('='.repeat(60));

  const results = [];

  for (const testCase of TEST_CASES) {
    const result = await runTestCase(testCase);
    results.push(result);
    // 稍作延迟避免请求过快
    await new Promise(r => setTimeout(r, 1000));
  }

  console.log('\n' + '='.repeat(60));
  console.log('测试完成');
  console.log('='.repeat(60));

  const report = generateReport(results);
  const outputFile = path.join(WORK_DIR, 'data_source/docs/JOINQUANT_API_RESULT.md');
  
  fs.writeFileSync(outputFile, report, 'utf-8');
  console.log(`\n📄 报告已保存到: ${outputFile}`);
}

main().catch(console.error);
