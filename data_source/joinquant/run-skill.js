#!/usr/bin/env node
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { parseArgs, outputJSON, exitError } from '../../node_api/common/skill-cli.js';
import { runNotebookTest } from '../../node_api/joinquant_notebook/request/test-joinquant-notebook.js';
import { ensureJoinQuantSession } from '../../node_api/joinquant_notebook/request/ensure-joinquant-session.js';
import { OUTPUT_ROOT, SESSION_FILE, DEFAULT_NOTEBOOK_URL } from '../../node_api/joinquant_notebook/paths.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const EXECUTOR_FILE = path.join(__dirname, 'joinquant_data_executor.py');

const METHODS = {
  get_stock_daily: { desc: '获取股票日线行情', params: { symbol: '股票代码', start_date: '开始日期 (可选)', end_date: '结束日期 (可选)', count: '获取数量 (可选)', adjust: '复权类型: qfq/hfq/none (可选)' } },
  get_stock_daily_batch: { desc: '批量获取多只股票的日线行情数据', params: { symbols: '股票代码列表', start_date: '开始日期 (可选)', end_date: '结束日期 (可选)', count: '获取数量 (可选)', adjust: '复权类型 (可选)' } },
  get_stock_minute: { desc: '获取单只股票的分时行情数据', params: { symbol: '股票代码', date: '交易日期', freq: '频率: 1min/5min/15min/30min/60min (可选，默认5min)' } },
  get_call_auction: { desc: '获取单只股票的集合竞价数据', params: { symbol: '股票代码', date: '交易日期' } },
  get_ticks: { desc: '获取Tick级数据', params: { symbol: '股票代码', date: '交易日期' } },
  get_valuation: { desc: '获取单只股票的估值数据', params: { symbol: '股票代码', start_date: '开始日期 (可选)', end_date: '结束日期 (可选)' } },
  get_index_valuation: { desc: '获取指数的估值数据', params: { index_symbol: '指数代码', start_date: '开始日期 (可选)', end_date: '结束日期 (可选)' } },
  get_financial: { desc: '获取单只股票的财务报表数据', params: { symbol: '股票代码', table: '报表类型: income/balance/cashflow (可选)', period: '报告周期: quarterly/annual/ttm (可选)' } },
  get_finance_indicators: { desc: '获取单只股票的财务指标数据', params: { symbol: '股票代码', start_date: '开始日期 (可选)', end_date: '结束日期 (可选)' } },
  get_dividend: { desc: '获取单只股票的分红送转数据', params: { symbol: '股票代码' } },
  get_index_daily: { desc: '获取指数的日线行情数据', params: { symbol: '指数代码', start_date: '开始日期 (可选)', end_date: '结束日期 (可选)', count: '获取数量 (可选)' } },
  get_index_components: { desc: '获取指数在指定日期的成分股列表', params: { index_symbol: '指数代码', date: '查询日期' } },
  get_index_list: { desc: '获取指数列表', params: { date: '查询日期 (可选)' } },
  get_industry_daily: { desc: '获取行业指数的日线行情数据', params: { industry_code: '行业代码', start_date: '开始日期 (可选)', end_date: '结束日期 (可选)', count: '获取数量 (可选)' } },
  get_industry_list: { desc: '获取行业分类列表', params: { level: '行业级别: sw_l1/sw_l2/sw_l3 (可选)' } },
  get_industry_classification: { desc: '获取股票的行业分类信息', params: { symbols: '股票代码列表', level: '行业级别 (可选)' } },
  get_industry_stocks: { desc: '获取行业成分股', params: { industry_code: '行业代码', date: '查询日期 (可选)' } },
  get_market_spot: { desc: '获取指定日期的全市场行情快照', params: { date: '交易日期' } },
  get_money_flow: { desc: '获取单只股票的资金流向数据', params: { symbol: '股票代码', start_date: '开始日期 (可选)', end_date: '结束日期 (可选)' } },
  get_money_flow_pro: { desc: '获取单只股票的资金流向数据(新版)', params: { symbol: '股票代码', start_date: '开始日期 (可选)', end_date: '结束日期 (可选)' } },
  get_shareholder_data: { desc: '获取股东人数及户均持股数据', params: { symbol: '股票代码', start_date: '开始日期 (可选)', end_date: '结束日期 (可选)' } },
  get_trading_calendar: { desc: '获取交易日日历', params: { start_date: '开始日期 (可选)', end_date: '结束日期 (可选)' } },
  get_stock_info: { desc: '获取单只股票的基本信息', params: { symbol: '股票代码' } },
  get_security_info: { desc: '获取标的基本信息(新版)', params: { symbol: '标的代码' } },
  get_extras: { desc: '获取ST信息等', params: { symbol: '股票代码', start_date: '开始日期 (可选)', end_date: '结束日期 (可选)', count: '获取数量 (可选)' } },
  get_all_trade_days: { desc: '获取所有交易日', params: {} },
  get_normalize_code: { desc: '标准化股票代码', params: { code: '原始代码' } },
  get_dragon_tiger_list: { desc: '获取指定日期的龙虎榜明细数据', params: { date: '交易日期' } },
  get_dragon_tiger_summary: { desc: '获取龙虎榜汇总数据', params: { start_date: '开始日期 (可选)', end_date: '结束日期 (可选)' } },
  get_limit_up_pool: { desc: '获取指定日期的涨停股池', params: { date: '交易日期' } },
  get_limit_down_pool: { desc: '获取指定日期的跌停股池', params: { date: '交易日期' } },
  get_limit_stats: { desc: '获取涨跌停统计', params: { date: '交易日期' } },
  get_restricted_release: { desc: '获取限售解禁数据', params: { start_date: '开始日期 (可选)', end_date: '结束日期 (可选)' } },
  get_restricted_release_detail: { desc: '获取限售解禁明细', params: { symbol: '股票代码', start_date: '开始日期 (可选)', end_date: '结束日期 (可选)' } },
  get_margin_trading: { desc: '获取融资融券汇总数据', params: { symbol: '股票代码 (可选)', start_date: '开始日期 (可选)', end_date: '结束日期 (可选)' } },
  get_mtss: { desc: '获取个股融资融券数据', params: { symbol: '股票代码', start_date: '开始日期 (可选)', end_date: '结束日期 (可选)' } },
  get_margincash_stocks: { desc: '获取融资标的列表', params: { date: '查询日期 (可选)' } },
  get_marginsec_stocks: { desc: '获取融券标的列表', params: { date: '查询日期 (可选)' } },
  get_ah_premium: { desc: '获取AH股溢价率数据', params: { symbol: 'A股代码 (可选)', start_date: '开始日期 (可选)', end_date: '结束日期 (可选)' } },
  get_north_money: { desc: '获取北向资金数据', params: { start_date: '开始日期 (可选)', end_date: '结束日期 (可选)' } },
  get_north_money_holdings: { desc: '获取北向资金持股明细', params: { symbol: '股票代码 (可选)', start_date: '开始日期 (可选)', end_date: '结束日期 (可选)' } },
  get_north_top_active: { desc: '获取北向资金活跃股', params: { start_date: '开始日期 (可选)', end_date: '结束日期 (可选)' } },
  get_hk_hold_calendar: { desc: '获取港股通日历', params: { start_date: '开始日期 (可选)', end_date: '结束日期 (可选)' } },
  get_concept_list: { desc: '获取概念板块列表', params: {} },
  get_concept_constituents: { desc: '获取概念板块成分股', params: { concept_code: '概念板块代码' } },
  get_concept: { desc: '获取股票所属概念', params: { symbol: '股票代码' } },
  get_stock_industry: { desc: '获取个股行业信息', params: { symbol: '股票代码' } },
  get_st_stocks: { desc: '获取ST股票列表', params: {} },
  get_status_change: { desc: '获取上市公司状态变动', params: { symbol: '股票代码 (可选)', start_date: '开始日期 (可选)', end_date: '结束日期 (可选)' } },
  get_etf_list: { desc: '获取ETF列表', params: {} },
  get_etf_hist: { desc: '获取ETF历史行情', params: { symbol: 'ETF代码', start_date: '开始日期 (可选)', end_date: '结束日期 (可选)' } },
  get_lof_list: { desc: '获取LOF列表', params: {} },
  get_fund_list: { desc: '获取基金列表', params: {} },
  get_fund_nav: { desc: '获取基金净值数据', params: { symbol: '基金代码', start_date: '开始日期 (可选)', end_date: '结束日期 (可选)' } },
  get_fund_portfolio: { desc: '获取基金资产组合概况', params: { symbol: '基金代码' } },
  get_fund_portfolio_stock: { desc: '获取基金持仓股票', params: { symbol: '基金代码' } },
  get_convert_bond_list: { desc: '获取可转债列表', params: {} },
  get_convert_bond_hist: { desc: '获取可转债历史行情', params: { symbol: '可转债代码', start_date: '开始日期 (可选)', end_date: '结束日期 (可选)' } },
  get_all_factors: { desc: '获取聚宽因子库所有因子', params: {} },
  get_factor_kanban_values: { desc: '获取因子看板数据', params: { universe: '股票池: hs300/zz500/zz800/zz1000/zzqz (可选)', bt_cycle: '测试周期: month_3/year_1/year_3/year_10 (可选)', model: '模型: long_only/long_short (可选)', category: '因子分类列表 (可选)', skip_paused: '过滤涨停及停牌股 (可选)', commision_slippage: '手续费及滑点 (可选)' } },
  get_performance_forecast: { desc: '获取业绩预告数据', params: { symbol: '股票代码 (可选)', start_date: '开始日期 (可选)', end_date: '结束日期 (可选)' } },
  get_performance_express: { desc: '获取业绩快报数据', params: { symbol: '股票代码 (可选)', start_date: '开始日期 (可选)', end_date: '结束日期 (可选)' } },
  get_equity_pledge: { desc: '获取股权质押数据', params: { symbol: '股票代码 (可选)', start_date: '开始日期 (可选)', end_date: '结束日期 (可选)' } },
  get_name_history: { desc: '获取股票名称变更记录', params: { symbol: '股票代码 (可选)', start_date: '开始日期 (可选)', end_date: '结束日期 (可选)' } },
  get_top_shareholders: { desc: '获取前十大股东数据', params: { symbol: '股票代码 (可选)', start_date: '开始日期 (可选)', end_date: '结束日期 (可选)' } },
  get_top10_float_shareholders: { desc: '获取前十大流通股东数据', params: { symbol: '股票代码 (可选)', start_date: '开始日期 (可选)', end_date: '结束日期 (可选)' } },
  get_shareholder_changes: { desc: '获取股东增减持数据', params: { symbol: '股票代码 (可选)', start_date: '开始日期 (可选)', end_date: '结束日期 (可选)' } },
  get_block_deal: { desc: '获取大宗交易数据', params: { symbol: '股票代码 (可选)', start_date: '开始日期 (可选)', end_date: '结束日期 (可选)' } },
  get_capital_change: { desc: '获取股本变动数据', params: { symbol: '股票代码', start_date: '开始日期 (可选)', end_date: '结束日期 (可选)' } },
  get_employee_info: { desc: '获取员工信息', params: { symbol: '股票代码' } },
  get_all_securities: { desc: '获取股票列表', params: { types: '类型列表 (可选，默认["stock"])', date: '日期 (可选)' } },
  get_trade_days: { desc: '获取交易日列表', params: { start_date: '开始日期 (可选)', end_date: '结束日期 (可选)', count: '获取数量 (可选)' } },
  get_current_data: { desc: '获取当前行情数据', params: { symbols: '股票代码列表' } },

  // 底层通用查询能力
  run_finance_query: { desc: '通用 finance 库查询', params: { table_name: '表名, 如 STK_MT_TOTAL', filters: '筛选条件JSON', fields: '字段列表', limit: '最大返回条数 (可选，默认4000)' } },
  run_macro_query: { desc: '通用 macro 库查询', params: { table_name: '表名, 如 MAC_CPI_MONTH', filters: '筛选条件JSON', fields: '字段列表', limit: '最大返回条数 (可选，默认4000)' } },
  run_opt_query: { desc: '通用 opt 库查询', params: { table_name: '表名, 如 OPT_CONTRACT_INFO', filters: '筛选条件JSON', fields: '字段列表', limit: '最大返回条数 (可选，默认4000)' } },
  run_bond_query: { desc: '通用 bond 库查询', params: { table_name: '表名, 如 BOND_BASIC_INFO', filters: '筛选条件JSON', fields: '字段列表', limit: '最大返回条数 (可选，默认4000)' } },

  // 期货数据
  get_future_contracts: { desc: '获取期货合约列表', params: { types: '类型列表 (可选，默认["futures"])', date: '日期 (可选)' } },
  get_dominant_future: { desc: '获取期货主力合约代码', params: { underlying_symbol: '品种代码, 如 CU/IF', dt: '日期 (可选)' } },
  get_future_info: { desc: '获取单只期货基本信息', params: { symbol: '期货代码' } },
  get_future_price: { desc: '获取期货行情数据', params: { symbol: '期货代码', start_date: '开始日期 (可选)', end_date: '结束日期 (可选)', frequency: '频率 (可选，默认daily)', fields: '字段列表 (可选)' } },
  get_future_bars: { desc: '获取期货bar数据', params: { symbol: '期货代码', count: '获取数量 (可选，默认100)', unit: '周期 (可选，默认1d)', fields: '字段列表 (可选)' } },
  get_future_ticks: { desc: '获取期货tick数据', params: { symbol: '期货代码', start_dt: '开始时间 (可选)', end_dt: '结束时间 (可选)', count: '获取数量 (可选)' } },
  get_future_sett_price: { desc: '获取期货结算价', params: { symbol: '期货代码', start_date: '开始日期 (可选)', end_date: '结束日期 (可选)', count: '获取数量 (可选)' } },
  get_future_member_position_rank: { desc: '期货龙虎榜数据', params: { code: '期货代码 (可选)', rank_type: '排名类型 (可选，默认成交量)', limit: '最大返回条数 (可选)' } },
  get_future_warehouse_receipt: { desc: '期货仓单数据', params: { underlying_code: '品种代码 (可选)', exchange: '交易所 (可选)', limit: '最大返回条数 (可选)' } },
  get_future_charge: { desc: '期货手续费', params: { code: '期货代码 (可选)', limit: '最大返回条数 (可选)' } },
  get_future_margin: { desc: '期货保证金', params: { code: '期货代码 (可选)', limit: '最大返回条数 (可选)' } },
  get_future_global_daily: { desc: '外盘期货行情', params: { symbol: '期货代码 (可选)', start_date: '开始日期 (可选)', end_date: '结束日期 (可选)', limit: '最大返回条数 (可选)' } },

  // 期权数据
  get_opt_contract_info: { desc: '期权合约基本资料', params: { code: '期权代码 (可选)', underlying_symbol: '标的代码 (可选)', limit: '最大返回条数 (可选)' } },
  get_opt_adjustment: { desc: '期权合约调整记录', params: { code: '期权代码 (可选)', limit: '最大返回条数 (可选)' } },
  get_opt_daily_preopen: { desc: '期权每日盘前静态数据', params: { code: '期权代码 (可选)', limit: '最大返回条数 (可选)' } },
  get_opt_daily_price: { desc: '期权日行情数据', params: { code: '期权代码 (可选)', underlying_symbol: '标的代码 (可选)', start_date: '开始日期 (可选)', end_date: '结束日期 (可选)', limit: '最大返回条数 (可选)' } },
  get_opt_price: { desc: '期权历史行情', params: { symbol: '期权代码', start_date: '开始日期 (可选)', end_date: '结束日期 (可选)', frequency: '频率 (可选，默认daily)', fields: '字段列表 (可选)' } },
  get_opt_bars: { desc: '期权bar数据', params: { symbol: '期权代码', count: '获取数量 (可选，默认100)', unit: '周期 (可选，默认1d)', fields: '字段列表 (可选)' } },
  get_opt_ticks: { desc: '期权tick行情', params: { symbol: '期权代码', start_dt: '开始时间 (可选)', end_dt: '结束时间 (可选)', count: '获取数量 (可选)' } },
  get_opt_trade_rank_stk: { desc: 'ETF期权交易持仓排名', params: { underlying_symbol: '标的代码 (可选)', rank_type: '排名类型 (可选，默认成交量)', limit: '最大返回条数 (可选)' } },
  get_opt_risk_indicator: { desc: '期权风险指标(Greeks)', params: { code: '期权代码 (可选)', limit: '最大返回条数 (可选)' } },
  get_opt_exercise_info: { desc: '期权行权交收信息', params: { underlying_symbol: '标的代码 (可选)', limit: '最大返回条数 (可选)' } },
  get_opt_list: { desc: '获取当前可交易期权列表', params: { underlying_symbol: '标的代码 (可选)', date: '日期 (可选)' } },

  // 债券数据
  get_bond_list: { desc: '获取债券列表', params: { types: '类型列表 (可选，默认["bond"])', date: '日期 (可选)' } },
  get_bond_basic_info: { desc: '债券基本资料', params: { code: '债券代码 (可选)', limit: '最大返回条数 (可选)' } },
  get_bond_coupon: { desc: '债券票面利率', params: { code: '债券代码 (可选)', limit: '最大返回条数 (可选)' } },
  get_bond_interest_payment: { desc: '债券付息信息', params: { code: '债券代码 (可选)', limit: '最大返回条数 (可选)' } },
  get_repo_daily_price: { desc: '回购日行情', params: { code: '回购代码 (可选)', start_date: '开始日期 (可选)', end_date: '结束日期 (可选)', limit: '最大返回条数 (可选)' } },
  get_conbond_basic_info: { desc: '可转债基本资料', params: { code: '可转债代码 (可选)', limit: '最大返回条数 (可选)' } },
  get_conbond_convert_price_adjust: { desc: '可转债转股价调整', params: { code: '可转债代码 (可选)', limit: '最大返回条数 (可选)' } },
  get_conbond_daily_convert: { desc: '可转债每日转股信息', params: { code: '可转债代码 (可选)', start_date: '开始日期 (可选)', end_date: '结束日期 (可选)', limit: '最大返回条数 (可选)' } },
  get_conbond_daily_price: { desc: '可转债日行情', params: { code: '可转债代码 (可选)', start_date: '开始日期 (可选)', end_date: '结束日期 (可选)', limit: '最大返回条数 (可选)' } },
  get_bond_yield_curve: { desc: '债券收益率曲线', params: { date: '日期 (可选)', curve_type: '曲线类型 (可选)', limit: '最大返回条数 (可选)' } },

  // 基金数据增强
  get_fund_share_daily: { desc: '场内基金份额（日频）', params: { code: '基金代码 (可选)', date: '日期 (可选)', limit: '最大返回条数 (可选)' } },
  get_fund_fin_indicator: { desc: '基金财务指标', params: { code: '基金代码 (可选)', limit: '最大返回条数 (可选)' } },
  get_fund_dividend: { desc: '基金分红拆分', params: { code: '基金代码 (可选)', limit: '最大返回条数 (可选)' } },
  get_fund_mf_daily_profit: { desc: '货币基金收益日报', params: { code: '基金代码 (可选)', limit: '最大返回条数 (可选)' } },
  get_fund_main_info: { desc: '基金主体信息', params: { code: '基金代码 (可选)', limit: '最大返回条数 (可选)' } },
  get_fund_portfolio_bond: { desc: '基金持仓债券', params: { code: '基金代码 (可选)', limit: '最大返回条数 (可选)' } },
  get_fund_invest_target: { desc: 'ETF跟踪指数信息', params: { code: '基金代码 (可选)', limit: '最大返回条数 (可选)' } },
  get_fund_nav_extras: { desc: '基金累计/单位净值', params: { symbols: '基金代码列表', start_date: '开始日期 (可选)', end_date: '结束日期 (可选)', info: '净值类型 (可选，默认acc_net_value)' } },

  // 财务数据增强
  get_balance_sheet: { desc: '资产负债表', params: { symbol: '股票代码', statDate: '报告期 (可选)', limit: '最大返回条数 (可选)' } },
  get_cash_flow: { desc: '现金流量表', params: { symbol: '股票代码', statDate: '报告期 (可选)', limit: '最大返回条数 (可选)' } },
  get_income_statement: { desc: '利润表', params: { symbol: '股票代码', statDate: '报告期 (可选)', limit: '最大返回条数 (可选)' } },
  get_bank_indicator: { desc: '银行业特色指标', params: { symbol: '股票代码', statDate: '报告期 (可选)', limit: '最大返回条数 (可选)' } },
  get_security_indicator: { desc: '券商特色指标', params: { symbol: '股票代码', statDate: '报告期 (可选)', limit: '最大返回条数 (可选)' } },
  get_insurance_indicator: { desc: '保险特色指标', params: { symbol: '股票代码', statDate: '报告期 (可选)', limit: '最大返回条数 (可选)' } },
  get_fundamentals_continuously: { desc: '连续多日财务数据', params: { symbol: '股票代码', fields: '字段列表 (可选)', end_date: '结束日期 (可选)', count: '获取数量 (可选)', frequency: '频率 (可选，默认day)' } },
  get_history_fundamentals: { desc: '历史财务数据(任意日期)', params: { symbol: '股票代码', fields: '字段列表 (可选)', date: '查询日期 (可选)' } },
  get_audit_opinion: { desc: '审计意见', params: { symbol: '股票代码 (可选)', limit: '最大返回条数 (可选)' } },
  get_report_disclosure: { desc: '定期报告预约披露', params: { symbol: '股票代码 (可选)', limit: '最大返回条数 (可选)' } },

  // 指数数据增强
  get_index_weights: { desc: '指数成分股权重', params: { index_symbol: '指数代码', date: '日期 (可选)' } },
  get_index_valuation_direct: { desc: '直接获取指数估值表', params: { index_symbol: '指数代码', date: '日期 (可选)', limit: '最大返回条数 (可选)' } },
  get_index_pe_history: { desc: '指数PE历史数据', params: { index_symbol: '指数代码', start_date: '开始日期 (可选)', end_date: '结束日期 (可选)', limit: '最大返回条数 (可选)' } },
  get_index_pb_history: { desc: '指数PB历史数据', params: { index_symbol: '指数代码', start_date: '开始日期 (可选)', end_date: '结束日期 (可选)', limit: '最大返回条数 (可选)' } },
  get_index_ps_history: { desc: '指数PS历史数据', params: { index_symbol: '指数代码', start_date: '开始日期 (可选)', end_date: '结束日期 (可选)', limit: '最大返回条数 (可选)' } },

  // 宏观数据 (已实现，替换空实现)
  get_macro_indicator: { desc: '通用宏观数据查询', params: { indicator_name: '指标表名', start_date: '开始日期 (可选)', end_date: '结束日期 (可选)' } },
  get_bond_yield: { desc: '债券收益率', params: { start_date: '开始日期 (可选)', end_date: '结束日期 (可选)' } },
  get_cpi_data: { desc: 'CPI消费者物价指数', params: { start_date: '开始日期 (可选)', end_date: '结束日期 (可选)' } },
  get_ppi_data: { desc: 'PPI生产者物价指数', params: { start_date: '开始日期 (可选)', end_date: '结束日期 (可选)' } },
  get_pmi_index: { desc: 'PMI采购经理指数', params: { start_date: '开始日期 (可选)', end_date: '结束日期 (可选)' } },
  get_m2_supply: { desc: 'M2货币供应量', params: { start_date: '开始日期 (可选)', end_date: '结束日期 (可选)' } },
  get_gdp: { desc: 'GDP国内生产总值', params: { start_date: '开始日期 (可选)', end_date: '结束日期 (可选)' } },
  get_gold_price: { desc: '黄金价格', params: { start_date: '开始日期 (可选)', end_date: '结束日期 (可选)' } },
  get_crude_oil: { desc: '原油价格', params: { start_date: '开始日期 (可选)', end_date: '结束日期 (可选)' } },
  get_shibor_rate: { desc: 'SHIBOR上海银行间同业拆放利率', params: { start_date: '开始日期 (可选)', end_date: '结束日期 (可选)' } },
  get_social_financing: { desc: '社会融资规模', params: { start_date: '开始日期 (可选)', end_date: '结束日期 (可选)' } },
  get_foreign_trade: { desc: '对外贸易数据', params: { start_date: '开始日期 (可选)', end_date: '结束日期 (可选)' } },
  get_currency_exchange_rate: { desc: '人民币汇率', params: { start_date: '开始日期 (可选)', end_date: '结束日期 (可选)' } },
  get_macro_series: { desc: '批量获取宏观数据', params: { indicators: '指标表名列表', start_date: '开始日期 (可选)', end_date: '结束日期 (可选)' } },

  // 因子/技术指标
  get_factor_values: { desc: '获取因子值', params: { factor_name: '因子名称: MACD/KDJ/RSI/BOLL', symbols: '股票代码列表', start_date: '开始日期', end_date: '结束日期' } },
  get_stock_alpha_beta: { desc: '计算股票Alpha/Beta', params: { symbol: '股票代码', start_date: '开始日期', end_date: '结束日期' } },
  get_turnover_rate: { desc: '获取换手率', params: { symbols: '股票代码列表', start_date: '开始日期', end_date: '结束日期' } },
  get_price_ratio: { desc: '获取价格比率', params: { symbols: '股票代码列表', start_date: '开始日期', end_date: '结束日期' } },
  get_billboard: { desc: '获取龙虎榜数据(新版)', params: { stock_code: '股票代码 (可选)', date: '日期 (可选)', limit: '最大返回条数 (可选)' } },
  get_fund_manager: { desc: '基金经理信息', params: { code: '基金代码 (可选)', limit: '最大返回条数 (可选)' } },
  get_fund_position: { desc: '基金持仓明细', params: { code: '基金代码 (可选)', limit: '最大返回条数 (可选)' } },
  get_index_daily_performance: { desc: '指数每日表现', params: { index_symbol: '指数代码 (可选)', start_date: '开始日期 (可选)', end_date: '结束日期 (可选)', limit: '最大返回条数 (可选)' } },

  // 特色/公司数据增强
  get_stk_managers: { desc: '高管信息', params: { symbol: '股票代码 (可选)', limit: '最大返回条数 (可选)' } },
  get_stk_corp_action: { desc: '公司行为数据', params: { symbol: '股票代码 (可选)', limit: '最大返回条数 (可选)' } },
  get_stk_new_share: { desc: '新股数据', params: { symbol: '股票代码 (可选)', limit: '最大返回条数 (可选)' } },
  get_stk_suspension: { desc: '停牌数据', params: { symbol: '股票代码 (可选)', limit: '最大返回条数 (可选)' } },
  get_stk_ipo: { desc: 'IPO数据', params: { symbol: '股票代码 (可选)', limit: '最大返回条数 (可选)' } },
  get_stk_risk: { desc: '风险指标', params: { symbol: '股票代码 (可选)', limit: '最大返回条数 (可选)' } },
  get_stk_dividend_detail: { desc: '分红详情', params: { symbol: '股票代码 (可选)', limit: '最大返回条数 (可选)' } },
  get_stk_split_history: { desc: '拆股历史', params: { symbol: '股票代码 (可选)', limit: '最大返回条数 (可选)' } },
  get_stk_capital_structure: { desc: '股本结构', params: { symbol: '股票代码 (可选)', limit: '最大返回条数 (可选)' } },
  get_stk_fin_indicator: { desc: '财务指标明细', params: { symbol: '股票代码 (可选)', limit: '最大返回条数 (可选)' } },
};

function getNotebookUrlFromSession(sessionFile) {
  try {
    if (fs.existsSync(sessionFile)) {
      const sessionData = JSON.parse(fs.readFileSync(sessionFile, 'utf8'));
      return sessionData.directNotebookUrl || sessionData.notebookUrl || DEFAULT_NOTEBOOK_URL;
    }
  } catch {}
  return DEFAULT_NOTEBOOK_URL;
}

function resolveNotebookUrl(args) {
  return args.notebookUrl || getNotebookUrlFromSession(args.sessionFile || SESSION_FILE);
}

async function ensureSession(options = {}) {
  const sessionFile = options.sessionFile || SESSION_FILE;
  const notebookUrl = options.notebookUrl || getNotebookUrlFromSession(sessionFile);
  await ensureJoinQuantSession({
    sessionFile,
    notebookUrl,
    outputRoot: OUTPUT_ROOT,
    forceRefresh: false,
    headed: options.headed,
    headless: !options.headed
  });
  return JSON.parse(fs.readFileSync(sessionFile, 'utf8'));
}

async function fetchData(args) {
  const functionName = args.function || args.fn;
  const paramsStr = args.params || '{}';
  let params;
  try {
    params = JSON.parse(typeof paramsStr === 'string' ? paramsStr : JSON.stringify(paramsStr));
  } catch {
    params = {};
  }

  if (!functionName) {
    return { status: 'error', message: '需要 --function 参数指定方法名' };
  }

  if (!METHODS[functionName]) {
    return { status: 'error', message: `未知方法: ${functionName}`, available: Object.keys(METHODS) };
  }

  const executorCode = fs.readFileSync(EXECUTOR_FILE, 'utf8');
  const paramsStr2 = JSON.stringify(params);
  const fullCode = `
import json, os
os.environ['JQ_FUNCTION'] = '${functionName}'
os.environ['JQ_PARAMS'] = ${JSON.stringify(paramsStr2)}
${executorCode}
main()
`;

  try {
    const notebookUrl = resolveNotebookUrl(args);
    const sessionPayload = await ensureSession({
      sessionFile: args.sessionFile,
      notebookUrl,
      headed: args.headed
    });

    const result = await runNotebookTest({
      sessionFile: args.sessionFile,
      notebookUrl,
      outputRoot: OUTPUT_ROOT,
      cellSource: fullCode,
      mode: 'partial',
      timeoutMs: Number(args.timeout || 120000),
      kernelName: args.kernel || 'python3',
      appendCell: true,
      headed: args.headed,
      autoShutdown: true,
      autoDeleteNotebook: true,
      'create-new': true,
    });

    const textOutput = extractTextOutput(result);
    const parsed = parseOutput(textOutput);
    return {
      status: 'success',
      function: functionName,
      params: params,
      ...parsed
    };
  } catch (error) {
    return {
      status: 'error',
      function: functionName,
      message: error.message
    };
  }
}

function extractTextOutput(result) {
  if (!result || !result.executions) return '';
  for (const exec of result.executions) {
    if (exec.text_output) return exec.text_output;
    if (exec.outputs) {
      for (const o of exec.outputs) {
        if (o.output_type === 'stream' && o.text) {
          return Array.isArray(o.text) ? o.text.join('') : String(o.text);
        }
        if (o.output_type === 'execute_result' && o.data && o.data['text/plain']) {
          return Array.isArray(o.data['text/plain']) ? o.data['text/plain'].join('') : String(o.data['text/plain']);
        }
      }
    }
  }
  return result.text_output || '';
}

function parseOutput(text) {
  if (!text) return { data: null, note: 'no output' };
  if (text.includes('__ERROR__')) {
    const errLine = text.split('\n').find(l => l.includes('__ERROR__'));
    return { data: null, error: errLine ? errLine.replace('__ERROR__: ', '') : text };
  }
  if (text.includes('__RESULT_TYPE__')) {
    const lines = text.split('\n');
    let typeLine = '';
    let shapeLine = '';
    let dataStart = -1;
    for (let i = 0; i < lines.length; i++) {
      if (lines[i].includes('__RESULT_TYPE__')) typeLine = lines[i].replace('__RESULT_TYPE__', '').trim();
      if (lines[i].includes('__RESULT_SHAPE__')) shapeLine = lines[i].replace('__RESULT_SHAPE__', '').trim();
      if (lines[i].includes('__RESULT_DATA__')) { dataStart = i + 1; break; }
    }
    const dataLines = dataStart > 0 ? lines.slice(dataStart).filter(l => l.trim()).join('\n') : '';
    const dataType = typeLine;
    const shape = shapeLine;

    if (dataType === 'DataFrame') {
      return {
        data_type: 'DataFrame',
        shape: shape,
        data: dataLines || '__EMPTY__'
      };
    }
    if (dataType === 'list' || dataType === 'dict') {
      try {
        return {
          data_type: dataType,
          data: JSON.parse(dataLines)
        };
      } catch {
        return {
          data_type: dataType,
          data: dataLines
        };
      }
    }
    return {
      data_type: dataType,
      data: dataLines || text
    };
  }
  return { data: text };
}

async function listMethods(args) {
  const list = Object.entries(METHODS).map(([name, info]) => ({
    name,
    desc: info.desc,
    params: info.params
  }));
  return { status: 'success', methods: list, count: list.length };
}

async function main() {
  const args = parseArgs();

  if (args.help || !args.subcommand) {
    console.log(`
JoinQuant Data Source - run-skill.js

Usage:
  node run-skill.js fetch-data --function <name> --params '<json>' [options]
  node run-skill.js list-methods
  node run-skill.js test

Subcommands:
  fetch-data              Execute a data API call
  list-methods            List all available data methods
  test                    Test connection to JoinQuant

Options:
  --function, --fn <name>  Method name to call
  --params <json>          JSON params string
  --notebook-url <url>     Notebook URL (optional)
  --session-file <path>    Session file path (optional)
  --timeout <ms>           Timeout in ms (default: 120000)
  --headed                 Run browser in headed mode (for login debug)
  --help                   Show this help

Examples:
  node run-skill.js fetch-data --function get_stock_daily --params '{"symbol":"000001.XSHE","count":5}'
  node run-skill.js fetch-data --function get_all_securities --params '{"types":["stock"]}'
  node run-skill.js list-methods
`);
    process.exit(0);
  }

  let result;
  switch (args.subcommand) {
    case 'fetch-data':
      result = await fetchData(args);
      break;
    case 'list-methods':
      result = await listMethods(args);
      break;
    case 'test': {
      const testResult = await fetchData({ ...args, function: 'get_all_securities', params: { types: ['stock'], date: '2024-01-02' } });
      if (testResult.status === 'success') {
        result = { status: 'success', message: 'Connection OK', detail: testResult };
      } else {
        result = { status: 'error', message: 'Connection failed', detail: testResult };
      }
      break;
    }
    default:
      exitError(`Unknown subcommand: ${args.subcommand}`);
  }

  outputJSON(result);
}

main().catch(e => exitError(e.message));
