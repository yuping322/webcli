#!/usr/bin/env node
/**
 * RiceQuant 接口批量测试脚本 V3 - Notebook 复用版
 * 复用同一个notebook执行所有测试，大幅提升速度
 */

import { execSync } from 'child_process';
import fs from 'fs';

const SESSION_FILE = '/Users/yuping/Downloads/git/newwebcli/webcli-final/node_api/.sessions/ricequant.json';
const NOTEBOOK_URL = 'https://www.ricequant.com/research/user/user_497381';
const CLI_PATH = '/Users/yuping/Downloads/git/newwebcli/webcli-final/data_source/ricequant/ricequant_data_cli.js';
const OUTPUT_MD = '/Users/yuping/Downloads/git/newwebcli/webcli-final/data_source/docs/RICEQUANT_API_RESULT_20260502_FINAL.md';
const OUTPUT_JSON = '/Users/yuping/Downloads/git/newwebcli/webcli-final/data_source/docs/RICEQUANT_API_RESULT_20260502_FINAL.json';

// 所有 78 个接口测试用例
const testCases = [
  { func: 'get_stock_daily', params: '{"symbol":"000001.XSHE","count":5}', category: '行情数据', expect: 'success' },
  { func: 'get_stock_daily_batch', params: '{"symbols":["000001.XSHE","000002.XSHE"],"count":3}', category: '行情数据', expect: 'success' },
  { func: 'get_stock_minute', params: '{"symbol":"000001.XSHE","freq":"5min","count":10}', category: '行情数据', expect: 'success' },
  { func: 'get_call_auction', params: '{}', category: '行情数据', expect: 'unsupported' },
  { func: 'get_valuation', params: '{"symbol":"000001.XSHE","start_date":"2024-01-01","end_date":"2024-01-10"}', category: '估值数据', expect: 'unknown' },
  { func: 'get_valuation_batch', params: '{"symbols":["000001.XSHE"],"start_date":"2024-01-01","end_date":"2024-01-05"}', category: '估值数据', expect: 'unknown' },
  { func: 'get_index_valuation', params: '{"index_symbol":"000300.XSHG","start_date":"2024-01-01"}', category: '估值数据', expect: 'unsupported' },
  { func: 'get_financial', params: '{"symbol":"000001.XSHE","table":"income","period":"quarterly"}', category: '财务数据', expect: 'error' },
  { func: 'get_finance_indicators', params: '{"symbol":"000001.XSHE","start_date":"2024-01-01"}', category: '财务数据', expect: 'error' },
  { func: 'get_dividend', params: '{"symbol":"000001.XSHE"}', category: '财务数据', expect: 'unsupported' },
  { func: 'get_index_daily', params: '{"symbol":"000300.XSHG","count":5}', category: '指数与行业', expect: 'success' },
  { func: 'get_index_components', params: '{"index_symbol":"000300.XSHG"}', category: '指数与行业', expect: 'success' },
  { func: 'get_index_weights', params: '{"index_symbol":"000300.XSHG","date":"2024-01-01"}', category: '指数与行业', expect: 'unsupported' },
  { func: 'get_industry_list', params: '{"level":"sw_l1"}', category: '指数与行业', expect: 'unsupported' },
  { func: 'get_industry_classification', params: '{"symbols":["000001.XSHE"],"level":"sw_l1"}', category: '指数与行业', expect: 'unsupported' },
  { func: 'get_stock_industry', params: '{"symbol":"000001.XSHE"}', category: '指数与行业', expect: 'success' },
  { func: 'get_industry_daily', params: '{}', category: '指数与行业', expect: 'unsupported' },
  { func: 'get_bond_yield', params: '{"date":"2024-01-01"}', category: '宏观与情绪', expect: 'unsupported' },
  { func: 'get_market_spot', params: '{"date":"2026-04-29"}', category: '宏观与情绪', expect: 'success' },
  { func: 'get_money_flow', params: '{}', category: '宏观与情绪', expect: 'unsupported' },
  { func: 'get_north_money', params: '{}', category: '宏观与情绪', expect: 'unsupported' },
  { func: 'get_north_money_holdings', params: '{}', category: '宏观与情绪', expect: 'unsupported' },
  { func: 'get_analyst_forecast', params: '{}', category: '宏观与情绪', expect: 'unsupported' },
  { func: 'get_shareholder_data', params: '{}', category: '宏观与情绪', expect: 'unsupported' },
  { func: 'get_macro_indicator', params: '{"indicator_type":"cpi","start_date":"2024-01-01","end_date":"2024-12-31"}', category: '宏观与情绪', expect: 'unsupported' },
  { func: 'get_margin_trading', params: '{}', category: '宏观与情绪', expect: 'unsupported' },
  { func: 'get_trading_calendar', params: '{"count":3}', category: '辅助数据', expect: 'success' },
  { func: 'get_trade_days', params: '{"count":5}', category: '辅助数据', expect: 'success' },
  { func: 'get_stock_info', params: '{"symbol":"000001.XSHE"}', category: '辅助数据', expect: 'unknown' },
  { func: 'get_all_securities', params: '{"types":["stock"]}', category: '辅助数据', expect: 'unknown' },
  { func: 'get_ah_premium', params: '{}', category: '辅助数据', expect: 'unsupported' },
  { func: 'get_limit_up_pool', params: '{"date":"2026-04-29"}', category: '交易事件', expect: 'success' },
  { func: 'get_limit_down_pool', params: '{"date":"2026-04-29"}', category: '交易事件', expect: 'success' },
  { func: 'get_limit_list', params: '{"symbol":"000001.XSHE","start_date":"2024-01-01","end_date":"2024-12-31"}', category: '交易事件', expect: 'success' },
  { func: 'get_limit_stats', params: '{}', category: '交易事件', expect: 'unsupported' },
  { func: 'get_dragon_tiger_list', params: '{}', category: '交易事件', expect: 'unsupported' },
  { func: 'get_dragon_tiger_summary', params: '{}', category: '交易事件', expect: 'unsupported' },
  { func: 'get_block_deal', params: '{}', category: '交易事件', expect: 'unsupported' },
  { func: 'get_block_deal_summary', params: '{}', category: '交易事件', expect: 'unsupported' },
  { func: 'get_equity_pledge', params: '{}', category: '公司事件', expect: 'unsupported' },
  { func: 'get_restricted_release', params: '{}', category: '公司事件', expect: 'unsupported' },
  { func: 'get_goodwill_data', params: '{}', category: '公司事件', expect: 'unsupported' },
  { func: 'get_repurchase_data', params: '{}', category: '公司事件', expect: 'unsupported' },
  { func: 'get_performance_forecast', params: '{}', category: '公司事件', expect: 'unsupported' },
  { func: 'get_performance_express', params: '{}', category: '公司事件', expect: 'unsupported' },
  { func: 'get_institutional_research', params: '{}', category: '公司事件', expect: 'unsupported' },
  { func: 'get_st_stocks', params: '{}', category: '板块与概念', expect: 'success' },
  { func: 'get_concept_list', params: '{}', category: '板块与概念', expect: 'unsupported' },
  { func: 'get_concept_constituents', params: '{}', category: '板块与概念', expect: 'unsupported' },
  { func: 'get_name_history', params: '{}', category: '板块与概念', expect: 'unsupported' },
  { func: 'get_etf_list', params: '{}', category: '基金与可转债', expect: 'unknown' },
  { func: 'get_etf_hist', params: '{"symbol":"510300.XSHG","count":5}', category: '基金与可转债', expect: 'success' },
  { func: 'get_fund_nav', params: '{"symbol":"510300.XSHG","count":5}', category: '基金与可转债', expect: 'success' },
  { func: 'get_convert_bond_list', params: '{}', category: '基金与可转债', expect: 'success' },
  { func: 'get_convert_bond_hist', params: '{"symbol":"113009.XSHG","count":5}', category: '基金与可转债', expect: 'error' },
  { func: 'get_fund_portfolio', params: '{}', category: '基金与可转债', expect: 'unsupported' },
  { func: 'get_lof_list', params: '{}', category: '基金与可转债', expect: 'unsupported' },
  { func: 'get_cpi_data', params: '{"start_date":"2024-01-01","end_date":"2024-12-31"}', category: '宏观扩展', expect: 'unsupported' },
  { func: 'get_ppi_data', params: '{"start_date":"2024-01-01","end_date":"2024-12-31"}', category: '宏观扩展', expect: 'unsupported' },
  { func: 'get_pmi_index', params: '{"start_date":"2024-01-01","end_date":"2024-12-31"}', category: '宏观扩展', expect: 'unsupported' },
  { func: 'get_m2_supply', params: '{"start_date":"2024-01-01","end_date":"2024-12-31"}', category: '宏观扩展', expect: 'unsupported' },
  { func: 'get_gdp', params: '{"start_date":"2024-01-01","end_date":"2024-12-31"}', category: '宏观扩展', expect: 'unsupported' },
  { func: 'get_shibor_rate', params: '{"start_date":"2024-01-01","end_date":"2024-12-31"}', category: '宏观扩展', expect: 'unsupported' },
  { func: 'get_gold_price', params: '{}', category: '宏观扩展', expect: 'unsupported' },
  { func: 'get_crude_oil', params: '{}', category: '宏观扩展', expect: 'unsupported' },
  { func: 'get_social_financing', params: '{}', category: '宏观扩展', expect: 'unsupported' },
  { func: 'get_foreign_trade', params: '{}', category: '宏观扩展', expect: 'unsupported' },
  { func: 'get_currency_exchange_rate', params: '{}', category: '宏观扩展', expect: 'unsupported' },
  { func: 'get_macro_series', params: '{}', category: '宏观扩展', expect: 'unsupported' },
  { func: 'get_top_shareholders', params: '{}', category: '股东深度', expect: 'unsupported' },
  { func: 'get_top10_float_shareholders', params: '{}', category: '股东深度', expect: 'unsupported' },
  { func: 'get_institution_holdings', params: '{}', category: '股东深度', expect: 'unsupported' },
  { func: 'get_shareholder_changes', params: '{}', category: '股东深度', expect: 'unsupported' },
  { func: 'get_futures_list', params: '{}', category: '期货', expect: 'unknown' },
  { func: 'get_futures_daily', params: '{"symbol":"IF2401","count":5}', category: '期货', expect: 'success' },
  { func: 'get_dominant_futures', params: '{"underlying":"IF"}', category: '期货', expect: 'unsupported' },
  { func: 'get_options_list', params: '{}', category: '期权', expect: 'unknown' },
  { func: 'get_options_daily', params: '{"symbol":"10001234"}', category: '期权', expect: 'error' },
  // ===== 新增技术指标 =====
  { func: 'get_ma', params: '{"symbol":"000001.XSHE","window":20,"count":30}', category: '技术指标', expect: 'success' },
  { func: 'get_macd', params: '{"symbol":"000001.XSHE","count":60}', category: '技术指标', expect: 'success' },
  { func: 'get_rsi', params: '{"symbol":"000001.XSHE","window":14,"count":60}', category: '技术指标', expect: 'success' },
  { func: 'get_bollinger', params: '{"symbol":"000001.XSHE","window":20,"count":60}', category: '技术指标', expect: 'success' },
  { func: 'get_kdj', params: '{"symbol":"000001.XSHE","n":9,"count":60}', category: '技术指标', expect: 'success' },
  // ===== 新增基本面筛选 =====
  { func: 'get_stock_screener', params: '{"filters":{"max_pe":30},"limit":10}', category: '基本面筛选', expect: 'success' },
  { func: 'get_factor_exposure', params: '{"symbols":["000001.XSHE","000002.XSHE"],"factors":["pe_ratio","pb_ratio"]}', category: '基本面筛选', expect: 'success' },
  // ===== 新增期货/期权增强 =====
  { func: 'get_futures_continuation', params: '{"underlying":"IF","count":20}', category: '期货增强', expect: 'success' },
  { func: 'get_options_chain', params: '{"underlying":"510050"}', category: '期权增强', expect: 'success' },
];

function runTest(tc, notebookId) {
  const isLast = testCases.indexOf(tc) === testCases.length - 1;
  const extraArgs = notebookId ? `--notebook-id "${notebookId}"` : '';
  const shutdownArgs = !isLast ? '--no-shutdown' : '';

  const cmd = `RICEQUANT_SESSION_FILE=${SESSION_FILE} RICEQUANT_NOTEBOOK_URL="${NOTEBOOK_URL}" node ${CLI_PATH} ${tc.func} '${tc.params}' ${extraArgs} ${shutdownArgs}`;

  const result = execSync(cmd, { timeout: 300000, encoding: 'utf8' }).trim();
  const lines = result.split('\n');

  // Extract notebook path from stderr (if present)
  let newNotebookId = notebookId;
  const pathLine = lines.find(l => l.startsWith('NOTEBOOK_PATH:'));
  if (pathLine) {
    newNotebookId = pathLine.replace('NOTEBOOK_PATH:', '').trim();
  }

  // Remove internal log lines
  const cleanLines = lines.filter(l =>
    !l.startsWith('NOTEBOOK_PATH:') &&
    !l.startsWith('◇') &&
    !l.startsWith('🔌 使用代理:') &&
    !l.startsWith('✓') &&
    !l.startsWith('Creating') &&
    !l.startsWith('New notebook') &&
    !l.startsWith('Shutting') &&
    !l.startsWith('Session') &&
    !l.startsWith('Deleting') &&
    !l.startsWith('Notebook')
  );

  return { output: cleanLines.join('\n').trim(), notebookId: newNotebookId };
}

const results = [];
let successCount = 0;
let errorCount = 0;
let unsupportedCount = 0;
let failedCount = 0;
let unknownCount = 0;

console.error(`开始测试 RiceQuant 共 ${testCases.length} 个接口...`);
console.error('');

let currentNotebookId = null;

for (let i = 0; i < testCases.length; i++) {
  const tc = testCases[i];
  console.error(`[${i + 1}/${testCases.length}] ${tc.func} (${tc.category})...`);

  try {
    const { output, notebookId } = runTest(tc, currentNotebookId);
    if (notebookId) currentNotebookId = notebookId;

    let parsed;
    try {
      parsed = JSON.parse(output);
    } catch {
      parsed = { raw_output: output };
    }

    const hasError = parsed.error !== undefined;
    // 增强数据检测：支持 data/count/shape，以及直接的 dict/object 返回
    const hasDirectData = parsed.data !== undefined || parsed.count !== undefined || parsed.shape !== undefined;
    const hasDictData = typeof parsed === 'object' && !Array.isArray(parsed) && Object.keys(parsed).length > 0 && !parsed.error && !parsed.raw_output;
    const hasValidData = hasDirectData || hasDictData;
    const isEmptyData = hasDirectData && Array.isArray(parsed.data) && parsed.data.length === 0;

    let status;
    if (hasError) {
      const errorMsg = String(parsed.error);
      if (errorMsg.includes('不支持') || errorMsg.includes('not supported') || errorMsg.includes('no permission')) {
        status = 'unsupported';
        unsupportedCount++;
      } else {
        status = 'error';
        errorCount++;
      }
    } else if (hasValidData && !isEmptyData) {
      status = 'success';
      successCount++;
    } else if (hasDirectData && isEmptyData) {
      status = 'empty';
      successCount++;
    } else {
      status = 'unknown';
      unknownCount++;
    }

    const matchExpected = status === tc.expect || (tc.expect === 'unknown' && status === 'success');

    results.push({
      index: i + 1,
      function: tc.func,
      category: tc.category,
      params: tc.params,
      status,
      expected: tc.expect,
      matchExpected,
      output: parsed,
      command: `node ricequant_data_cli.js ${tc.func} '${tc.params}'`
    });
  } catch (error) {
    failedCount++;
    results.push({
      index: i + 1,
      function: tc.func,
      category: tc.category,
      params: tc.params,
      status: 'failed',
      expected: tc.expect,
      matchExpected: false,
      error: error.message,
      command: `node ricequant_data_cli.js ${tc.func} '${tc.params}'`
    });
  }

  // 小间隔避免过载
  if (i < testCases.length - 1) {
    execSync('sleep 0.5');
  }
}

// 统计
const total = testCases.length;

// 生成 Markdown 报告
const dateStr = new Date().toISOString().split('T')[0];
let md = `# RiceQuant 数据接口测试结果 V3 (Final)\n\n`;
md += `> 测试日期: ${dateStr}\n`;
md += `> 测试环境: RiceQuant Research Notebook API 远程执行\n`;
md += `> 总计: ${total} 个接口\n\n`;

md += `## 测试结果总览\n\n`;
md += `| 状态 | 数量 |\n`;
md += `|------|------|\n`;
md += `| ✅ 测试通过 | ${successCount} |\n`;
md += `| ❌ 平台不支持 | ${unsupportedCount} |\n`;
md += `| ⚠️ 有权限/模块问题 | ${errorCount} |\n`;
md += `| 🔴 执行失败 | ${failedCount} |\n`;
md += `| ❓ 未知 | ${unknownCount} |\n\n`;

md += `---\n\n`;

const successResults = results.filter(r => r.status === 'success' || r.status === 'empty');
const unsupportedResults = results.filter(r => r.status === 'unsupported');
const errorResults = results.filter(r => r.status === 'error');
const failedResults = results.filter(r => r.status === 'failed');
const unknownResults = results.filter(r => r.status === 'unknown');

if (successResults.length > 0) {
  md += `## ✅ 测试通过的接口 (${successResults.length})\n\n`;
  for (const r of successResults) {
    md += `### ${r.function}\n\n`;
    md += `**命令**:\n`;
    md += `\`\`\`bash\n${r.command}\n\`\`\`\n\n`;
    md += `**返回**:\n`;
    md += `\`\`\`json\n${JSON.stringify(r.output, null, 2).substring(0, 2000)}\n\`\`\`\n\n`;
    md += `---\n\n`;
  }
}

if (unsupportedResults.length > 0) {
  md += `## ❌ 平台不支持的接口 (${unsupportedResults.length})\n\n`;
  md += `| 接口 | 返回错误 |\n`;
  md += `|------|----------|\n`;
  for (const r of unsupportedResults) {
    const err = r.output?.error || 'RiceQuant 不支持';
    md += `| ${r.function} | ${err.substring(0, 80)} |\n`;
  }
  md += `\n\n`;
}

if (errorResults.length > 0) {
  md += `## ⚠️ 有问题的接口 (${errorResults.length})\n\n`;
  md += `| 接口 | 错误信息 |\n`;
  md += `|------|----------|\n`;
  for (const r of errorResults) {
    const err = r.output?.error || '未知错误';
    md += `| ${r.function} | ${err.substring(0, 80)} |\n`;
  }
  md += `\n\n`;
}

if (failedResults.length > 0) {
  md += `## 🔴 执行失败的接口 (${failedResults.length})\n\n`;
  md += `| 接口 | 错误信息 |\n`;
  md += `|------|----------|\n`;
  for (const r of failedResults) {
    md += `| ${r.function} | ${(r.error || '').substring(0, 80)} |\n`;
  }
  md += `\n\n`;
}

if (unknownResults.length > 0) {
  md += `## ❓ 未知状态的接口 (${unknownResults.length})\n\n`;
  for (const r of unknownResults) {
    md += `### ${r.function}\n\n`;
    md += `**返回**:\n`;
    md += `\`\`\`json\n${JSON.stringify(r.output, null, 2).substring(0, 1000)}\n\`\`\`\n\n`;
  }
}

fs.writeFileSync(OUTPUT_MD, md, 'utf8');
fs.writeFileSync(OUTPUT_JSON, JSON.stringify({
  date: dateStr,
  total,
  success: successCount,
  unsupported: unsupportedCount,
  error: errorCount,
  failed: failedCount,
  unknown: unknownCount,
  results
}, null, 2), 'utf8');

console.error('');
console.error('========================================');
console.error('测试完成！');
console.error(`总计: ${total} | ✅ 通过: ${successCount} | ❌ 不支持: ${unsupportedCount} | ⚠️ 问题: ${errorCount} | 🔴 失败: ${failedCount} | ❓ 未知: ${unknownCount}`);
console.error(`Markdown 报告: ${OUTPUT_MD}`);
console.error(`JSON 结果: ${OUTPUT_JSON}`);
console.error('========================================');
