#!/usr/bin/env node
// 批量运行 BigQuant 所有接口测试，生成结果文档

import { spawn } from 'node:child_process';
import { writeFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));

const TEST_CASES = [
  { name: 'get_stock_daily', params: { symbol: '000001.SZ', count: 3 } },
  { name: 'get_stock_daily_batch', params: { symbols: ['000001.SZ', '000002.SZ'], count: 3 } },
  { name: 'get_stock_minute', params: { symbol: '000001.SZ', date: '2026-04-30', count: 100 } },
  { name: 'get_valuation', params: { symbol: '000001.SZ', start_date: '2024-01-01', end_date: '2024-01-02' } },
  { name: 'get_index_daily', params: { symbol: '000300.SH', count: 3 } },
  { name: 'get_index_valuation', params: { index_symbol: '000300.SH', end_date: '2024-01-02' } },
  { name: 'get_index_components', params: { index_symbol: '000300.SH' } },
  { name: 'get_index_list', params: {} },
  { name: 'get_trading_calendar', params: { count: 10 } },
  { name: 'get_trade_days', params: { count: 10 } },
  { name: 'get_stock_info', params: { symbol: '000001.SZ' } },
  { name: 'get_all_securities', params: { types: ['stock'], count: 5 } },
  { name: 'get_stock_list', params: { page: 1, page_size: 5 } },
  { name: 'get_industry_list', params: {} },
  { name: 'get_industry_classification', params: { symbols: ['000001.SZ', '000002.SZ', '600519.SH'] } },
  { name: 'get_stock_industry', params: { symbol: '000001.SZ' } },
  { name: 'get_financial', params: { symbol: '000001.SZ', table: 'balance_sheet' } },
  { name: 'get_finance_indicators', params: { symbol: '000001.SZ' } },
  { name: 'get_dividend', params: { symbol: '000001.SZ' } },
  { name: 'get_market_spot', params: { date: '2026-04-30', count: 5 } },
  { name: 'get_money_flow', params: { symbol: '000001.SZ' } },
  { name: 'get_shareholder_data', params: { symbol: '000001.SZ' } },
  { name: 'get_suspend_data', params: { symbol: '000001.SZ' } },
  { name: 'get_limit_up_pool', params: { date: '2026-04-30' } },
  { name: 'get_limit_down_pool', params: { date: '2026-04-30' } },
  { name: 'get_limit_up_stats', params: { date: '2026-04-30' } },
  { name: 'get_limit_down_stats', params: { date: '2026-04-30' } },
  { name: 'get_daily_market_summary', params: { date: '2026-04-30' } },
  { name: 'get_margin_trading', params: { symbol: '000001.SZ' } },
  { name: 'get_concept_list', params: {} },
  { name: 'get_concept_constituents', params: { concept_code: 'BK0001' } },
  { name: 'get_st_stocks', params: {} },
  { name: 'get_stock_st_mark', params: { symbol: '000001.SZ' } },
  { name: 'get_etf_list', params: {} },
  { name: 'get_etf_hist', params: { symbol: '510050.SH', count: 5 } },
  { name: 'get_convert_bond_list', params: {} },
  { name: 'get_convert_bond_hist', params: { symbol: '110044.SH', count: 5 } },
  { name: 'get_macro_data', params: { indicator: 'GDP', count: 5 } },
  { name: 'get_fund_list', params: {} },
  { name: 'get_fund_daily', params: { symbol: '000001.OF', count: 5 } },
  { name: 'get_future_list', params: {} },
  { name: 'get_future_daily', params: { symbol: 'IF2506', count: 5 } },
  { name: 'get_option_daily', params: { symbol: '510050.SH', count: 5 } },
  { name: 'get_valuation_batch', params: { symbols: ['000001.SZ', '000002.SZ'], date: '2024-01-02' } },
  { name: 'get_market_cap_ranking', params: { date: '2024-01-02', count: 5 } },
  { name: 'get_pe_ranking', params: { date: '2024-01-02', count: 5 } },
  { name: 'get_pb_ranking', params: { date: '2024-01-02', count: 5 } },
  { name: 'get_turnover_ranking', params: { date: '2024-01-02', count: 5 } },
  { name: 'get_stock_real_bar1d', params: { symbol: '000001.SZ', count: 3 } },
  { name: 'get_stock_bar1m', params: { symbol: '000001.SZ', date: '2026-04-30', count: 10 } },
  { name: 'get_stock_weekly', params: { symbol: '000001.SZ', count: 3 } },
  { name: 'get_stock_monthly', params: { symbol: '000001.SZ', count: 3 } },
  { name: 'get_stock_status', params: { symbol: '000001.SZ' } },
  { name: 'get_index_weights', params: { index_symbol: '000300.SH' } },
  { name: 'get_income_sheet', params: { symbol: '000001.SZ' } },
  { name: 'get_balance_sheet', params: { symbol: '000001.SZ' } },
  { name: 'get_cash_flow_sheet', params: { symbol: '000001.SZ' } },
  { name: 'get_stock_announcement', params: { symbol: '000001.SZ', count: 3 } },
  { name: 'get_stock_rights_issue', params: { symbol: '000001.SZ' } },
  { name: 'get_stock_split', params: { symbol: '000001.SZ' } },
  { name: 'get_stock_repurchase', params: { symbol: '000001.SZ' } },
  { name: 'get_macro_national_economy', params: { indicator: 'GDP', count: 3 } },
  { name: 'get_macro_cpi', params: { count: 3 } },
  { name: 'get_macro_ppi', params: { count: 3 } },
  { name: 'get_macro_pmi', params: { count: 3 } },
  { name: 'get_hk_stock_daily', params: { symbol: '00700.HK', count: 3 } },
  { name: 'get_us_stock_daily', params: { symbol: 'AAPL.US', count: 3 } },
  { name: 'get_bond_daily', params: { symbol: '110044.SH', count: 3 } },
  { name: 'probe_tables', params: {} },
  { name: 'probe_instruments', params: {} },
];

function runCommand(name, params) {
  return new Promise((resolve) => {
    const args = [
      path.join(__dirname, 'bigquant_data_cli.js'),
      '--function', name,
      '--params', JSON.stringify(params)
    ];
    const child = spawn('node', args, {
      cwd: path.join(__dirname, '../..'),
      stdio: ['ignore', 'pipe', 'pipe']
    });

    let stdout = '';
    let stderr = '';

    child.stdout.on('data', (data) => { stdout += data; });
    child.stderr.on('data', (data) => { stderr += data; });

    child.on('close', (code) => {
      // Filter out stderr lines that are just progress/warning messages
      const stderrLines = stderr.split('\n').filter(l => {
        const trimmed = l.trim();
        if (!trimmed) return false;
        // Keep only useful error lines, skip proxy/session messages
        if (trimmed.startsWith('🔌')) return false;
        if (trimmed.startsWith('◇')) return false;
        if (trimmed.startsWith('🔍')) return false;
        if (trimmed.startsWith('✅')) return false;
        if (trimmed.startsWith('Session')) return false;
        if (trimmed.startsWith('自动登录')) return false;
        if (trimmed.startsWith('执行函数')) return false;
        if (trimmed.startsWith('参数:')) return false;
        if (trimmed.startsWith('[Studio]')) return false;
        if (trimmed.startsWith('[Resource]')) return false;
        if (trimmed.startsWith('Task created:')) return false;
        if (trimmed.startsWith('TaskRun triggered:')) return false;
        if (trimmed.startsWith('    [')) return false;
        if (trimmed.startsWith('    ✓')) return false;
        if (trimmed.startsWith('    ✗')) return false;
        if (trimmed.startsWith('    ⚠')) return false;
        return true;
      });

      const filteredStderr = stderrLines.join('\n');

      resolve({
        name,
        params,
        code,
        stdout: stdout.trim(),
        stderr: filteredStderr.trim()
      });
    });
  });
}

async function main() {
  const results = [];
  const timestamp = new Date().toLocaleString('zh-CN', { hour12: false });

  console.error(`开始运行 ${TEST_CASES.length} 个接口测试...`);
  console.error(`开始时间: ${timestamp}`);
  console.error('');

  for (let i = 0; i < TEST_CASES.length; i++) {
    const tc = TEST_CASES[i];
    console.error(`[${i + 1}/${TEST_CASES.length}] 测试: ${tc.name}`);

    const start = Date.now();
    const result = await runCommand(tc.name, tc.params);
    const duration = ((Date.now() - start) / 1000).toFixed(1);

    console.error(`  耗时: ${duration}s, 退出码: ${result.code}`);
    if (result.stderr) {
      console.error(`  错误: ${result.stderr.slice(0, 200)}`);
    }

    results.push(result);
  }

  // Generate markdown
  let md = `# BigQuant 接口运行结果 (全量测试)\n\n`;
  md += `> 运行日期: ${new Date().toISOString().slice(0, 10)}\n`;
  md += `> 运行时间: ${timestamp}\n`;
  md += `> 测试接口数: ${TEST_CASES.length}\n\n`;
  md += `---\n\n`;

  results.forEach((r, idx) => {
    md += `## ${idx + 1}. ${r.name}\n\n`;
    md += `**命令**:\n`;
    md += '```bash\n';
    md += `node data_source/bigquant/bigquant_data_cli.js --function ${r.name} --params '${JSON.stringify(r.params)}'\n`;
    md += '```\n\n';

    if (r.stderr) {
      md += `**错误输出**:\n`;
      md += '```\n';
      md += r.stderr + '\n';
      md += '```\n\n';
    }

    md += `**返回结果**:\n`;
    md += '```json\n';
    md += r.stdout + '\n';
    md += '```\n\n';
    md += `---\n\n`;
  });

  const outputFile = path.join(__dirname, '../docs/BIGQUANT_API_RESULT_FULL.md');
  writeFileSync(outputFile, md, 'utf8');

  console.error('');
  console.error(`测试完成! 结果已写入: ${outputFile}`);
  console.error(`成功: ${results.filter(r => r.code === 0 && !r.stdout.includes('"error"')).length}/${TEST_CASES.length}`);
}

main().catch(e => {
  console.error(e);
  process.exit(1);
});
