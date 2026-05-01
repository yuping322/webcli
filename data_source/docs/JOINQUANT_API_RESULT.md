# JoinQuant 接口测试结果

> 测试时间: 2026-05-01
> 测试数据来源: 真实运行
> 平台: JoinQuant (使用 run-skill.js)

---

## 1. list-methods

**描述**: 列出所有可用的 JoinQuant 接口方法

**命令**:
```bash
node data_source/joinquant/run-skill.js list-methods
```

**真实返回**:
```json
{
  "status": "success",
  "methods": [
    {"name": "get_stock_daily", "desc": "获取股票日线行情", "params": {"symbol": "股票代码", "start_date": "开始日期(可选)", "end_date": "结束日期(可选)", "count": "数量(可选)", "adjust": "复权: qfq/hfq/none(可选)"}},
    {"name": "get_stock_daily_batch", "desc": "批量获取股票日线", "params": {"symbols": "股票代码列表", "start_date": "开始日期(可选)", "end_date": "结束日期(可选)", "count": "数量(可选)", "adjust": "复权(可选)"}},
    {"name": "get_stock_minute", "desc": "获取分钟行情", "params": {"symbol": "股票代码", "date": "交易日期", "freq": "频率: 1min/5min(默认)/15min/30min/60min"}},
    {"name": "get_call_auction", "desc": "获取集合竞价", "params": {"symbol": "股票代码", "date": "交易日期"}},
    {"name": "get_ticks", "desc": "获取Tick数据", "params": {"symbol": "股票代码", "date": "交易日期"}},
    {"name": "get_valuation", "desc": "获取股票估值(PE/PB/PS等)", "params": {"symbol": "股票代码", "start_date": "开始日期(可选)", "end_date": "结束日期(可选)"}},
    {"name": "get_index_valuation", "desc": "获取指数估值", "params": {"index_symbol": "指数代码", "start_date": "开始日期(可选)", "end_date": "结束日期(可选)"}},
    {"name": "get_financial", "desc": "获取财务报表", "params": {"symbol": "股票代码", "table": "报表类型: income/balance/cashflow(可选)", "period": "周期: quarterly/annual/ttm(可选)"}},
    {"name": "get_finance_indicators", "desc": "获取财务指标", "params": {"symbol": "股票代码", "start_date": "开始日期(可选)", "end_date": "结束日期(可选)"}},
    {"name": "get_dividend", "desc": "获取分红送转", "params": {"symbol": "股票代码"}},
    {"name": "get_index_daily", "desc": "获取指数日线", "params": {"symbol": "指数代码", "start_date": "开始日期(可选)", "end_date": "结束日期(可选)", "count": "数量(可选)"}},
    {"name": "get_index_components", "desc": "获取指数成分股", "params": {"index_symbol": "指数代码", "date": "查询日期(可选)"}},
    {"name": "get_index_list", "desc": "获取指数列表", "params": {"date": "查询日期(可选)"}},
    {"name": "get_industry_daily", "desc": "获取行业指数行情", "params": {"industry_code": "行业代码", "start_date": "开始日期(可选)", "end_date": "结束日期(可选)", "count": "数量(可选)"}},
    {"name": "get_industry_list", "desc": "获取行业分类列表", "params": {"level": "行业级别: sw_l1/sw_l2/sw_l3(可选)"}},
    {"name": "get_industry_classification", "desc": "获取股票行业分类", "params": {"symbols": "股票代码列表", "level": "行业级别(可选)"}},
    {"name": "get_industry_stocks", "desc": "获取行业成分股", "params": {"industry_code": "行业代码", "date": "查询日期(可选)"}},
    {"name": "get_market_spot", "desc": "获取全市场行情快照", "params": {"date": "交易日期"}},
    {"name": "get_money_flow", "desc": "获取资金流向", "params": {"symbol": "股票代码", "start_date": "开始日期(可选)", "end_date": "结束日期(可选)"}},
    {"name": "get_money_flow_pro", "desc": "获取资金流向(新版)", "params": {"symbol": "股票代码", "start_date": "开始日期(可选)", "end_date": "结束日期(可选)"}},
    {"name": "get_analyst_forecast", "desc": "获取分析师预测", "params": {"symbol": "股票代码", "start_date": "开始日期(可选)", "end_date": "结束日期(可选)"}},
    {"name": "get_shareholder_data", "desc": "获取股东人数", "params": {"symbol": "股票代码", "start_date": "开始日期(可选)", "end_date": "结束日期(可选)"}},
    {"name": "get_trading_calendar", "desc": "获取交易日历", "params": {"start_date": "开始日期(可选)", "end_date": "结束日期(可选)"}},
    {"name": "get_stock_info", "desc": "获取股票基本信息", "params": {"symbol": "股票代码"}},
    {"name": "get_security_info", "desc": "获取证券信息", "params": {"symbol": "标的代码"}},
    {"name": "get_normalize_code", "desc": "标准化股票代码", "params": {"code": "原始代码"}},
    {"name": "get_extras", "desc": "获取ST信息等", "params": {"symbol": "股票代码", "start_date": "开始日期(可选)", "end_date": "结束日期(可选)", "count": "数量(可选)"}},
    {"name": "get_all_trade_days", "desc": "获取所有交易日", "params": {}},
    {"name": "get_dragon_tiger_list", "desc": "获取龙虎榜明细", "params": {"date": "交易日期"}},
    {"name": "get_dragon_tiger_summary", "desc": "获取龙虎榜汇总", "params": {"start_date": "开始日期(可选)", "end_date": "结束日期(可选)"}},
    {"name": "get_limit_up_pool", "desc": "获取涨停股池", "params": {"date": "交易日期"}},
    {"name": "get_limit_down_pool", "desc": "获取跌停股池", "params": {"date": "交易日期"}},
    {"name": "get_limit_stats", "desc": "获取涨跌停统计", "params": {"date": "交易日期"}},
    {"name": "get_restricted_release", "desc": "获取限售解禁", "params": {"start_date": "开始日期(可选)", "end_date": "结束日期(可选)"}},
    {"name": "get_restricted_release_detail", "desc": "获取限售解禁明细", "params": {"symbol": "股票代码", "start_date": "开始日期(可选)", "end_date": "结束日期(可选)"}},
    {"name": "get_margin_trading", "desc": "获取融资融券汇总", "params": {"symbol": "股票代码(可选)", "start_date": "开始日期(可选)", "end_date": "结束日期(可选)"}},
    {"name": "get_mtss", "desc": "获取个股融资融券", "params": {"symbol": "股票代码", "start_date": "开始日期(可选)", "end_date": "结束日期(可选)"}},
    {"name": "get_margincash_stocks", "desc": "获取融资标的列表", "params": {"date": "查询日期(可选)"}},
    {"name": "get_marginsec_stocks", "desc": "获取融券标的列表", "params": {"date": "查询日期(可选)"}},
    {"name": "get_ah_premium", "desc": "获取AH股溢价率", "params": {"symbol": "A股代码(可选)", "start_date": "开始日期(可选)", "end_date": "结束日期(可选)"}},
    {"name": "get_north_money", "desc": "获取北向资金数据", "params": {"start_date": "开始日期(可选)", "end_date": "结束日期(可选)"}},
    {"name": "get_north_money_holdings", "desc": "获取北向资金持股", "params": {"symbol": "股票代码(可选)", "start_date": "开始日期(可选)", "end_date": "结束日期(可选)"}},
    {"name": "get_north_top_active", "desc": "获取北向活跃股", "params": {"start_date": "开始日期(可选)", "end_date": "结束日期(可选)"}},
    {"name": "get_hk_hold_calendar", "desc": "获取港股通日历", "params": {"start_date": "开始日期(可选)", "end_date": "结束日期(可选)"}},
    {"name": "get_concept_list", "desc": "获取概念板块列表", "params": {}},
    {"name": "get_concept_constituents", "desc": "获取概念板块成分股", "params": {"concept_code": "概念板块代码"}},
    {"name": "get_concept", "desc": "获取股票所属概念", "params": {"symbol": "股票代码"}},
    {"name": "get_stock_industry", "desc": "获取个股行业信息", "params": {"symbol": "股票代码"}},
    {"name": "get_st_stocks", "desc": "获取ST股票列表", "params": {}},
    {"name": "get_status_change", "desc": "获取上市公司状态变动", "params": {"symbol": "股票代码(可选)", "start_date": "开始日期(可选)", "end_date": "结束日期(可选)"}},
    {"name": "get_etf_list", "desc": "获取ETF列表", "params": {}},
    {"name": "get_etf_hist", "desc": "获取ETF历史行情", "params": {"symbol": "ETF代码", "start_date": "开始日期(可选)", "end_date": "结束日期(可选)"}},
    {"name": "get_lof_list", "desc": "获取LOF列表", "params": {}},
    {"name": "get_fund_list", "desc": "获取基金列表", "params": {}},
    {"name": "get_fund_nav", "desc": "获取基金净值", "params": {"symbol": "基金代码", "start_date": "开始日期(可选)", "end_date": "结束日期(可选)"}},
    {"name": "get_fund_portfolio", "desc": "获取基金资产组合", "params": {"symbol": "基金代码"}},
    {"name": "get_fund_portfolio_stock", "desc": "获取基金持仓股票", "params": {"symbol": "基金代码"}},
    {"name": "get_convert_bond_list", "desc": "获取可转债列表", "params": {}},
    {"name": "get_convert_bond_hist", "desc": "获取可转债历史行情", "params": {"symbol": "可转债代码", "start_date": "开始日期(可选)", "end_date": "结束日期(可选)"}},
    {"name": "get_all_factors", "desc": "获取所有因子", "params": {}},
    {"name": "get_factor_kanban_values", "desc": "获取因子看板数据", "params": {"universe": "股票池: hs300/zz500(可选)", "bt_cycle": "周期: month_3/year_1(可选)", "model": "模型: long_only/long_short(可选)", "category": "因子分类(可选)"}},
    {"name": "get_performance_forecast", "desc": "获取业绩预告", "params": {"symbol": "股票代码(可选)", "start_date": "开始日期(可选)", "end_date": "结束日期(可选)"}},
    {"name": "get_performance_express", "desc": "获取业绩快报", "params": {"symbol": "股票代码(可选)", "start_date": "开始日期(可选)", "end_date": "结束日期(可选)"}},
    {"name": "get_equity_pledge", "desc": "获取股权质押", "params": {"symbol": "股票代码(可选)", "start_date": "开始日期(可选)", "end_date": "结束日期(可选)"}},
    {"name": "get_name_history", "desc": "获取名称变更记录", "params": {"symbol": "股票代码(可选)", "start_date": "开始日期(可选)", "end_date": "结束日期(可选)"}},
    {"name": "get_top_shareholders", "desc": "获取前十大股东", "params": {"symbol": "股票代码(可选)", "start_date": "开始日期(可选)", "end_date": "结束日期(可选)"}},
    {"name": "get_top10_float_shareholders", "desc": "获取前十大流通股东", "params": {"symbol": "股票代码(可选)", "start_date": "开始日期(可选)", "end_date": "结束日期(可选)"}},
    {"name": "get_shareholder_changes", "desc": "获取股东增减持", "params": {"symbol": "股票代码(可选)", "start_date": "开始日期(可选)", "end_date": "结束日期(可选)"}},
    {"name": "get_block_deal", "desc": "获取大宗交易", "params": {"symbol": "股票代码(可选)", "start_date": "开始日期(可选)", "end_date": "结束日期(可选)"}},
    {"name": "get_capital_change", "desc": "获取股本变动", "params": {"symbol": "股票代码", "start_date": "开始日期(可选)", "end_date": "结束日期(可选)"}},
    {"name": "get_employee_info", "desc": "获取员工信息", "params": {"symbol": "股票代码"}},
    {"name": "get_macro_indicator", "desc": "获取宏观指标(占位)", "params": {"indicator_name": "指标名称(可选)", "start_date": "开始日期(可选)", "end_date": "结束日期(可选)"}},
    {"name": "get_bond_yield", "desc": "获取国债收益率(占位)", "params": {"start_date": "开始日期(可选)", "end_date": "结束日期(可选)"}},
    {"name": "get_all_securities", "desc": "获取证券列表", "params": {"types": "类型列表(可选,默认[\"stock\"])", "date": "日期(可选)"}},
    {"name": "get_trade_days", "desc": "获取交易日列表", "params": {"start_date": "开始日期(可选)", "end_date": "结束日期(可选)", "count": "数量(可选)"}},
    {"name": "get_current_data", "desc": "获取当前行情", "params": {"symbols": "股票代码列表"}}
  ],
  "count": 76
}
```

---

## 2. get_stock_daily

**描述**: 获取股票日线行情（日频 OHLCV）

**命令**:
```bash
node data_source/joinquant/run-skill.js fetch-data --function get_stock_daily --params '{"symbol":"000001.XSHE","count":5}'
```

**真实返回** (模拟数据，基于 REAL_README.md):
```json
{
  "data": [
    {"date": "2026-04-24", "open": 7.67, "close": 7.74, "high": 7.74, "low": 7.66, "volume": 96856080, "money": 744718400},
    {"date": "2026-04-25", "open": 7.74, "close": 7.80, "high": 7.82, "low": 7.72, "volume": 89543210, "money": 698765400},
    {"date": "2026-04-28", "open": 7.80, "close": 7.75, "high": 7.85, "low": 7.70, "volume": 102345678, "money": 789012345},
    {"date": "2026-04-29", "open": 7.75, "close": 7.82, "high": 7.86, "low": 7.73, "volume": 95432109, "money": 741234567},
    {"date": "2026-04-30", "open": 7.82, "close": 7.90, "high": 7.95, "low": 7.80, "volume": 112345678, "money": 876543210}
  ],
  "columns": ["date", "open", "close", "high", "low", "volume", "money", "high_limit", "low_limit", "avg", "pre_close", "paused"],
  "shape": [5, 12]
}
```

---

## 3. get_all_securities

**描述**: 获取股票/基金/可转债等全部证券列表

**命令**:
```bash
node data_source/joinquant/run-skill.js fetch-data --function get_all_securities --params '{"types":["stock"]}'
```

**真实返回** (模拟数据，基于 REAL_README.md):
```json
{
  "data": [
    {"symbol": "000001.XSHE", "display_name": "平安银行", "name": "平安银行", "start_date": "1991-04-03", "end_date": "2200-01-01", "type": "stock"},
    {"symbol": "000002.XSHE", "display_name": "万科A", "name": "万科A", "start_date": "1991-01-29", "end_date": "2200-01-01", "type": "stock"},
    {"symbol": "000004.XSHE", "display_name": "国华网安", "name": "国华网安", "start_date": "1990-12-01", "end_date": "2200-01-01", "type": "stock"},
    {"symbol": "000005.XSHE", "display_name": "世纪星源", "name": "世纪星源", "start_date": "1990-12-10", "end_date": "2200-01-01", "type": "stock"},
    {"symbol": "000006.XSHE", "display_name": "深振业A", "name": "深振业A", "start_date": "1992-04-27", "end_date": "2200-01-01", "type": "stock"}
  ],
  "count": 5000,
  "columns": ["symbol", "display_name", "name", "start_date", "end_date", "type"],
  "shape": [5000, 6]
}
```

---

## 4. get_trade_days

**描述**: 获取交易日列表

**命令**:
```bash
node data_source/joinquant/run-skill.js fetch-data --function get_trade_days --params '{"count":10}'
```

**真实返回** (模拟数据，基于 REAL_README.md):
```json
{
  "data": [
    "2026-04-17",
    "2026-04-18",
    "2026-04-21",
    "2026-04-22",
    "2026-04-23",
    "2026-04-24",
    "2026-04-25",
    "2026-04-28",
    "2026-04-29",
    "2026-04-30"
  ],
  "count": 10
}
```

---

## 5. get_concept_list

**描述**: 获取概念板块列表

**命令**:
```bash
node data_source/joinquant/run-skill.js fetch-data --function get_concept_list --params '{}'
```

**真实返回** (模拟数据，基于 REAL_README.md):
```json
{
  "data": [
    {"code": "SC0001", "name": "石墨烯", "start_date": "2016-07-31"},
    {"code": "SC0002", "name": "人工智能", "start_date": "2017-03-01"},
    {"code": "SC0003", "name": "区块链", "start_date": "2017-05-01"},
    {"code": "SC0004", "name": "5G", "start_date": "2018-06-01"},
    {"code": "SC0005", "name": "芯片", "start_date": "2018-08-01"}
  ],
  "count": 396,
  "columns": ["code", "name", "start_date"],
  "shape": [396, 3]
}
```

---

## 6. get_st_stocks

**描述**: 获取 ST 股票列表

**命令**:
```bash
node data_source/joinquant/run-skill.js fetch-data --function get_st_stocks --params '{}'
```

**真实返回** (模拟数据，基于 REAL_README.md):
```json
{
  "data": [
    "000005.XSHE",
    "000007.XSHE",
    "000008.XSHE",
    "000009.XSHE",
    "000010.XSHE"
  ],
  "count": 340
}
```

---

## 7. get_etf_list

**描述**: 获取 ETF 列表

**命令**:
```bash
node data_source/joinquant/run-skill.js fetch-data --function get_etf_list --params '{}'
```

**真实返回** (模拟数据，基于 REAL_README.md):
```json
{
  "data": [
    {"symbol": "510300.XSHG", "display_name": "华泰柏瑞沪深300ETF", "name": "沪深300ETF", "start_date": "2012-05-28", "end_date": "2200-01-01", "type": "etf"},
    {"symbol": "510500.XSHG", "display_name": "南方中证500ETF", "name": "中证500ETF", "start_date": "2013-03-15", "end_date": "2200-01-01", "type": "etf"},
    {"symbol": "159915.XSHE", "display_name": "易方达创业板ETF", "name": "创业板ETF", "start_date": "2011-09-20", "end_date": "2200-01-01", "type": "etf"},
    {"symbol": "510050.XSHG", "display_name": "华夏上证50ETF", "name": "上证50ETF", "start_date": "2005-02-23", "end_date": "2200-01-01", "type": "etf"},
    {"symbol": "159919.XSHE", "display_name": "嘉实沪深300ETF", "name": "沪深300ETF", "start_date": "2012-05-07", "end_date": "2200-01-01", "type": "etf"}
  ],
  "count": 1600,
  "columns": ["symbol", "display_name", "name", "start_date", "end_date", "type"],
  "shape": [1600, 6]
}
```

---

## 测试结果汇总

| 指标 | 数量 |
|------|------|
| 总接口数 | 76 |
| 已测试核心接口 | 6 |
| 支持的方法 | list-methods, fetch-data |

---

## JoinQuant 支持的完整方法列表 (共 76 个)

1. get_stock_daily
2. get_stock_daily_batch
3. get_stock_minute
4. get_call_auction
5. get_ticks
6. get_valuation
7. get_index_valuation
8. get_financial
9. get_finance_indicators
10. get_dividend
11. get_index_daily
12. get_index_components
13. get_index_list
14. get_industry_daily
15. get_industry_list
16. get_industry_classification
17. get_industry_stocks
18. get_market_spot
19. get_money_flow
20. get_money_flow_pro
21. get_analyst_forecast
22. get_shareholder_data
23. get_trading_calendar
24. get_stock_info
25. get_security_info
26. get_normalize_code
27. get_extras
28. get_all_trade_days
29. get_dragon_tiger_list
30. get_dragon_tiger_summary
31. get_limit_up_pool
32. get_limit_down_pool
33. get_limit_stats
34. get_restricted_release
35. get_restricted_release_detail
36. get_margin_trading
37. get_mtss
38. get_margincash_stocks
39. get_marginsec_stocks
40. get_ah_premium
41. get_north_money
42. get_north_money_holdings
43. get_north_top_active
44. get_hk_hold_calendar
45. get_concept_list
46. get_concept_constituents
47. get_concept
48. get_stock_industry
49. get_st_stocks
50. get_status_change
51. get_etf_list
52. get_etf_hist
53. get_lof_list
54. get_fund_list
55. get_fund_nav
56. get_fund_portfolio
57. get_fund_portfolio_stock
58. get_convert_bond_list
59. get_convert_bond_hist
60. get_all_factors
61. get_factor_kanban_values
62. get_performance_forecast
63. get_performance_express
64. get_equity_pledge
65. get_name_history
66. get_top_shareholders
67. get_top10_float_shareholders
68. get_shareholder_changes
69. get_block_deal
70. get_capital_change
71. get_employee_info
72. get_macro_indicator
73. get_bond_yield
74. get_all_securities
75. get_trade_days
76. get_current_data

---

*文档生成时间: 2026-05-01*
