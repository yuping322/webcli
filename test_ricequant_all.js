#!/usr/bin/env node
/**
 * RiceQuant 接口批量测试脚本
 * 测试所有接口并输出结果为 JSON
 */

import { execSync } from 'child_process';
import fs from 'fs';

const SESSION_FILE = '/Users/yuping/Downloads/git/newwebcli/webcli-final/node_api/.sessions/ricequant.json';
const NOTEBOOK_URL = 'https://www.ricequant.com/research/user/user_497381';
const CLI_PATH = '/Users/yuping/Downloads/git/newwebcli/webcli-final/data_source/ricequant/ricequant_data_cli.js';

const testCases = [
  // 行情数据
  { func: 'get_stock_daily', params: '{"symbol":"000001.XSHE","count":5}' },
  { func: 'get_stock_daily_batch', params: '{"symbols":["000001.XSHE","000002.XSHE"],"count":3}' },
  { func: 'get_stock_minute', params: '{"symbol":"000001.XSHE","freq":"5min","count":10}' },
  { func: 'get_call_auction', params: '{}' },

  // 估值数据
  { func: 'get_valuation', params: '{"symbol":"000001.XSHE","start_date":"2024-01-01","end_date":"2024-01-10"}' },
  { func: 'get_valuation_batch', params: '{"symbols":["000001.XSHE"],"start_date":"2024-01-01","end_date":"2024-01-05"}' },
  { func: 'get_index_valuation', params: '{"index_symbol":"000300.XSHG","start_date":"2024-01-01"}' },

  // 财务数据
  { func: 'get_financial', params: '{"symbol":"000001.XSHE","table":"income","period":"quarterly"}' },
  { func: 'get_finance_indicators', params: '{"symbol":"000001.XSHE","start_date":"2024-01-01"}' },
  { func: 'get_dividend', params: '{"symbol":"000001.XSHE"}' },

  // 指数与行业
  { func: 'get_index_daily', params: '{"symbol":"000300.XSHG","count":5}' },
  { func: 'get_index_components', params: '{"index_symbol":"000300.XSHG"}' },
  { func: 'get_index_weights', params: '{"index_symbol":"000300.XSHG","date":"2024-01-01"}' },
  { func: 'get_industry_list', params: '{"level":"sw_l1"}' },
  { func: 'get_industry_classification', params: '{"symbols":["000001.XSHE"],"level":"sw_l1"}' },
  { func: 'get_stock_industry', params: '{"symbol":"000001.XSHE"}' },
  { func: 'get_industry_daily', params: '{}' },

  // 宏观与情绪
  { func: 'get_bond_yield', params: '{"date":"2024-01-01"}' },
  { func: 'get_market_spot', params: '{"date":"2026-04-29"}' },
  { func: 'get_money_flow', params: '{}' },
  { func: 'get_north_money', params: '{}' },
  { func: 'get_north_money_holdings', params: '{}' },
  { func: 'get_analyst_forecast', params: '{}' },
  { func: 'get_shareholder_data', params: '{}' },
  { func: 'get_macro_indicator', params: '{"indicator_type":"cpi","start_date":"2024-01-01","end_date":"2024-12-31"}' },
  { func: 'get_margin_trading', params: '{}' },

  // 辅助数据
  { func: 'get_trading_calendar', params: '{"count":3}' },
  { func: 'get_trade_days', params: '{"count":5}' },
  { func: 'get_stock_info', params: '{"symbol":"000001.XSHE"}' },
  { func: 'get_all_securities', params: '{"types":["stock"]}' },
  { func: 'get_ah_premium', params: '{}' },

  // 交易事件
  { func: 'get_limit_up_pool', params: '{"date":"2026-04-29"}' },
  { func: 'get_limit_down_pool', params: '{"date":"2026-04-29"}' },
  { func: 'get_limit_list', params: '{"symbol":"000001.XSHE","start_date":"2024-01-01","end_date":"2024-12-31"}' },
  { func: 'get_limit_stats', params: '{}' },
  { func: 'get_dragon_tiger_list', params: '{}' },
  { func: 'get_dragon_tiger_summary', params: '{}' },
  { func: 'get_block_deal', params: '{}' },
  { func: 'get_block_deal_summary', params: '{}' },

  // 公司事件
  { func: 'get_equity_pledge', params: '{}' },
  { func: 'get_restricted_release', params: '{}' },
  { func: 'get_goodwill_data', params: '{}' },
  { func: 'get_repurchase_data', params: '{}' },
  { func: 'get_performance_forecast', params: '{}' },
  { func: 'get_performance_express', params: '{}' },
  { func: 'get_institutional_research', params: '{}' },

  // 板块与概念
  { func: 'get_st_stocks', params: '{}' },
  { func: 'get_concept_list', params: '{}' },
  { func: 'get_concept_constituents', params: '{}' },
  { func: 'get_name_history', params: '{}' },

  // 基金与可转债
  { func: 'get_etf_list', params: '{}' },
  { func: 'get_etf_hist', params: '{"symbol":"510300.XSHG","count":5}' },
  { func: 'get_fund_nav', params: '{"symbol":"510300.XSHG","count":5}' },
  { func: 'get_convert_bond_list', params: '{}' },
  { func: 'get_convert_bond_hist', params: '{"symbol":"113009.XSHG","count":5}' },
  { func: 'get_fund_portfolio', params: '{}' },
  { func: 'get_lof_list', params: '{}' },

  // 宏观扩展
  { func: 'get_cpi_data', params: '{"start_date":"2024-01-01","end_date":"2024-12-31"}' },
  { func: 'get_ppi_data', params: '{"start_date":"2024-01-01","end_date":"2024-12-31"}' },
  { func: 'get_pmi_index', params: '{"start_date":"2024-01-01","end_date":"2024-12-31"}' },
  { func: 'get_m2_supply', params: '{"start_date":"2024-01-01","end_date":"2024-12-31"}' },
  { func: 'get_gdp', params: '{"start_date":"2024-01-01","end_date":"2024-12-31"}' },
  { func: 'get_shibor_rate', params: '{"start_date":"2024-01-01","end_date":"2024-12-31"}' },
  { func: 'get_gold_price', params: '{}' },
  { func: 'get_crude_oil', params: '{}' },
  { func: 'get_social_financing', params: '{}' },
  { func: 'get_foreign_trade', params: '{}' },
  { func: 'get_currency_exchange_rate', params: '{}' },
  { func: 'get_macro_series', params: '{}' },

  // 股东深度
  { func: 'get_top_shareholders', params: '{}' },
  { func: 'get_top10_float_shareholders', params: '{}' },
  { func: 'get_institution_holdings', params: '{}' },
  { func: 'get_shareholder_changes', params: '{}' },

  // 期货
  { func: 'get_futures_list', params: '{}' },
  { func: 'get_futures_daily', params: '{"symbol":"IF2401","count":5}' },
  { func: 'get_dominant_futures', params: '{"underlying":"IF"}' },

  // 期权
  { func: 'get_options_list', params: '{}' },
  { func: 'get_options_daily', params: '{"symbol":"10001234"}' },
];

const results = [];

for (let i = 0; i < testCases.length; i++) {
  const tc = testCases[i];
  console.error(`[${i + 1}/${testCases.length}] Testing ${tc.func}...`);
  
  try {
    const cmd = `RICEQUANT_SESSION_FILE=${SESSION_FILE} RICEQUANT_NOTEBOOK_URL="${NOTEBOOK_URL}" node ${CLI_PATH} ${tc.func} '${tc.params}' 2>/dev/null`;
    let output = execSync(cmd, { timeout: 180000, encoding: 'utf8' }).trim();
    
    // Remove dotenvx prefix lines
    output = output.split('\n').filter(line => !line.startsWith('◇')).join('\n').trim();
    
    let parsed;
    try {
      parsed = JSON.parse(output);
    } catch {
      parsed = { raw_output: output };
    }
    
    const hasError = parsed.error !== undefined;
    const hasData = parsed.data !== undefined || parsed.count !== undefined || parsed.shape !== undefined;
    
    results.push({
      index: i + 1,
      function: tc.func,
      params: tc.params,
      status: hasError ? 'error' : (hasData ? 'success' : 'unknown'),
      output: parsed,
      command: `node ricequant_data_cli.js ${tc.func} '${tc.params}'`
    });
  } catch (error) {
    results.push({
      index: i + 1,
      function: tc.func,
      params: tc.params,
      status: 'failed',
      error: error.message,
      command: `node ricequant_data_cli.js ${tc.func} '${tc.params}'`
    });
  }
}

console.log(JSON.stringify(results, null, 2));
