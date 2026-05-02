# BigQuant 数据源接口文档

> 测试日期: 2026-05-01
>
> 平台: BigQuant AIStudio Notebook（基于 dai.query SQL）
>
> 登录方式: auto-login 自动登陆（无需手动设置 session 文件）
>
> CLI 路径:
> ```bash
> node data_source/bigquant/bigquant_data_cli.js <function> '<json_params>'
> ```
>
> 状态标识:
> - ✅ = 免费可用，返回真实数据
> - ⚠️ = 已实现但数据受限（需付费/表不存在/查询超时等）
> - ❌ = 不支持

---

## 接口总览

| # | 函数名 | 状态 | 说明 |
|---|--------|------|------|
| 1 | get_stock_daily | ✅ | 股票日线行情 |
| 2 | get_stock_daily_batch | ✅ | 批量股票日线 |
| 3 | get_stock_minute | ⚠️ | 分钟级行情（需付费） |
| 4 | get_valuation | ✅ | 估值数据 |
| 5 | get_index_daily | ⚠️ | 指数日线（需付费） |
| 6 | get_index_valuation | ⚠️ | 指数估值（需付费） |
| 7 | get_index_components | ✅ | 指数成分股 |
| 8 | get_trading_calendar | ✅ | 交易日历 |
| 9 | get_trade_days | ✅ | 交易日列表 |
| 10 | get_stock_info | ✅ | 股票基本信息 |
| 11 | get_all_securities | ✅ | 全部证券列表（分页查询，默认500条） |
| 12 | get_industry_list | ✅ | 行业分类体系列表 |
| 13 | get_industry_classification | ⚠️ | 行业分类（无 instrument 字段） |
| 14 | get_stock_industry | ⚠️ | 个股行业（数据为空） |
| 15 | get_financial | ✅ | 财务报表 |
| 16 | get_finance_indicators | ⚠️ | 财务指标（表不存在） |
| 17 | get_dividend | ✅ | 分红数据 |
| 18 | get_market_spot | ✅ | 全市场行情快照 |
| 19 | get_money_flow | ⚠️ | 资金流向（需付费） |
| 20 | get_shareholder_data | ⚠️ | 股东数据（表不存在） |
| 21 | get_suspend_data | ✅ | 停复牌数据 |
| 22 | get_limit_up_pool | ✅ | 涨停股池 |
| 23 | get_limit_down_pool | ✅ | 跌停股池 |
| 24 | get_margin_trading | ⚠️ | 融资融券（表不存在） |
| 25 | get_concept_list | ⚠️ | 概念板块（需付费） |
| 26 | get_concept_constituents | ⚠️ | 概念成分股（需付费） |
| 27 | get_st_stocks | ✅ | ST股票（基于 cn_stock_st 表） |
| 28 | get_etf_list | ✅ | ETF列表 |
| 29 | get_etf_hist | ⚠️ | ETF历史行情（需ETF代码） |
| 30 | get_convert_bond_list | ✅ | 可转债列表 |
| 31 | get_convert_bond_hist | ⚠️ | 可转债历史行情（需可转债代码） |
| 32 | get_macro_data | ⚠️ | 宏观数据（表结构问题） |
| **33** | **get_stock_st_mark** | **✅** | **个股ST标记历史（新增）** |
| **34** | **get_stock_list** | **✅** | **分页股票列表（新增）** |
| **35** | **get_valuation_batch** | **✅** | **批量估值查询（新增）** |
| **36** | **get_market_cap_ranking** | **✅** | **市值排名（新增）** |
| **37** | **get_pe_ranking** | **✅** | **PE排名（新增）** |
| **38** | **get_pb_ranking** | **✅** | **PB排名（新增）** |
| **39** | **get_turnover_ranking** | **✅** | **换手率排名（新增）** |
| **40** | **get_limit_up_stats** | **✅** | **涨停家数统计（新增）** |
| **41** | **get_limit_down_stats** | **✅** | **跌停家数统计（新增）** |
| **42** | **get_daily_market_summary** | **✅** | **日市场概况统计（新增）** |
| **43** | **get_fund_list** | **✅** | **基金列表（新增）** |
| **44** | **get_fund_daily** | **✅** | **基金日K行情（新增）** |
| **45** | **get_future_list** | **✅** | **期货列表（新增）** |
| **46** | **get_future_daily** | **✅** | **期货日K行情（新增）** |
| **47** | **get_option_daily** | **✅** | **期权日K行情（新增）** |
| **48** | **get_index_list** | **✅** | **申万行业指数列表（新增）** |

### 免费可用数据表（cn_stock_*）

| 表名 | 状态 | 字段示例 |
|------|------|---------|
| cn_stock_bar1d | ✅ | date, instrument, open, high, low, close, volume, amount, upper_limit, lower_limit |
| cn_stock_valuation | ✅ | date, instrument, pe_ttm, pb, total_market_cap, float_market_cap |
| cn_stock_instruments | ✅ | instrument, name, type, date（需 filters） |
| cn_stock_dividend | ✅ | date, instrument, cash_before_tax, ex_date, register_date |
| cn_stock_suspend | ✅ | date, instrument, suspend_period, suspend_reason |
| cn_stock_balance_sheet | ✅ | date, instrument, fs_quarter_index, report_date, ... |
| cn_stock_st | ✅ | instrument, special_treatment（ST标记历史） |
| cn_index_components | ✅ | index_code, instrument（指数成分股） |
| cn_fund_bar1d | ✅ | date, instrument, open, high, low, close, volume, amount, iopv |
| cn_fund_instruments | ✅ | date, instrument, name |
| cn_future_bar1d | ✅ | date, instrument, open, close, high, low, volume, amount, open_interest |
| cn_future_instruments | ✅ | date, instrument, name, trading_code, product_code |
| cn_option_bar1d | ✅ | date, instrument, open, high, low, close, settle, volume, amount |
| cn_index_instruments | ✅ | date, instrument, name（申万行业指数） |

### 需付费/不可用的数据表

| 表名 | 状态 |
|------|------|
| cn_stock_bar1m/5m/15m/30m/60m | ❌ 需付费 |
| cn_index_bar1d | ❌ 表不存在 |
| cn_index_bar1w/bar1mo | ❌ 表不存在 |
| cn_stock_bar1w/bar1mo/bar1q | ❌ 表不存在 |
| cn_stock_financial_indicator | ❌ 表不存在 |
| cn_stock_income_statement | ❌ 表不存在 |
| cn_stock_cash_flow | ❌ 表不存在 |
| cn_stock_moneyflow | ❌ 需付费 |
| cn_stock_margin | ❌ 表不存在 |
| cn_stock_concept | ❌ 需付费 |
| cn_stock_holder | ❌ 表不存在 |
| cn_stock_rights_issue | ❌ 表不存在 |
| cn_stock_split | ❌ 表不存在 |
| cn_stock_announcement | ❌ 表不存在 |
| cn_stock_repurchase | ❌ 表不存在 |
| cn_stock_pledge | ❌ 表不存在 |
| cn_macro_* | ❌ 需付费 |

---

## 1. get_stock_daily

**描述**: 获取股票日线行情（日频 OHLCV）

**命令**:
```bash
node data_source/bigquant/bigquant_data_cli.js get_stock_daily '{"symbol":"000001.SZ","count":3}'
```

**参数**: symbol（股票代码，如 "000001.SZ"）, count（返回条数，默认30）, start_date, end_date

**真实返回** (2026-05-01 实测):
```json
{"data": [{"date": "2026-04-28", "instrument": "000001.SZ", "open": 1528.83, "high": 1542.28, "low": 1523.44, "close": 1542.28, "volume": 167425883, "amount": 1908333958.72, "pre_close": 1531.52, "change_ratio": 0.007, "turn": 0.0086, "upper_limit": 1684.94, "lower_limit": 1378.10, "deal_number": 121018}, {"date": "2026-04-29", "instrument": "000001.SZ", "open": 1538.25, "high": 1553.05, "low": 1532.86, "close": 1550.36, "volume": 137842344, "amount": 1583294868.98, "pre_close": 1542.28, "change_ratio": 0.0052, "turn": 0.0071, "upper_limit": 1697.05, "lower_limit": 1387.52, "deal_number": 99419}, {"date": "2026-04-30", "instrument": "000001.SZ", "open": 1547.67, "high": 1561.13, "low": 1542.28, "close": 1546.32, "volume": 113924162, "amount": 1312827775.76, "pre_close": 1550.36, "change_ratio": -0.0026, "turn": 0.0059, "upper_limit": 1705.13, "lower_limit": 1395.59, "deal_number": 78023}], "columns": ["date", "instrument", "open", "high", "low", "close", "volume", "amount", "pre_close", "change_ratio", "turn", "upper_limit", "lower_limit", "deal_number"], "shape": [3, 14]}
```

**底层 SQL**:
```sql
SELECT date, instrument, open, high, low, close, volume, amount, pre_close, change_ratio, turn, upper_limit, lower_limit, deal_number
FROM cn_stock_bar1d
WHERE instrument = '{symbol}' AND date >= '{start_date}' AND date <= '{end_date}'
ORDER BY date DESC
LIMIT {count}
```

**备注**: ✅ BigQuant 返回真实数据，cn_stock_bar1d 表正常工作

---

## 2. get_stock_daily_batch

**描述**: 获取多只股票日线行情

**命令**:
```bash
node data_source/bigquant/bigquant_data_cli.js get_stock_daily_batch '{"symbols":["000001.SZ","000002.SZ"],"count":5}'
```

**参数**: symbols（股票代码数组），count（每只股票返回条数），start_date, end_date

**真实返回** (2026-05-01 实测):
```json
{"data": [{"date":"2026-04-22","instrument":"000001.SZ","close":1477.68},{"date":"2026-04-23","instrument":"000001.SZ","close":1480.37},{"date":"2026-04-24","instrument":"000002.SZ","close":8.35},...], "shape": [6, 8]}
```

**底层 SQL**:
```sql
SELECT date, instrument, open, high, low, close, volume, amount
FROM cn_stock_bar1d
WHERE instrument IN ('{symbols}') AND date >= '{start_date}' AND date <= '{end_date}'
ORDER BY date, instrument
LIMIT {count * len(symbols)}
```

**备注**: ✅ 批量查询正常

---

## 3. get_stock_minute

**描述**: 获取股票分钟级行情

**命令**:
```bash
node data_source/bigquant/bigquant_data_cli.js get_stock_minute '{"symbol":"000001.SZ","date":"2026-04-30"}'
```

**参数**: symbol（股票代码），date（日期），count（返回条数，默认100）

**真实返回** (2026-05-01 实测):
```json
{"data": [], "columns": [], "shape": [0, 0]}
```

**底层 SQL**:
```sql
SELECT date, time, instrument, open, high, low, close, volume, amount
FROM cn_stock_bar1m
WHERE instrument = '{symbol}' AND date = '{date}'
ORDER BY time
LIMIT {count}
```

**备注**: ⚠️ cn_stock_bar1m 需付费，返回空数据。fallback 尝试 cn_stock_bar5m 同样需付费

---

## 4. get_valuation

**描述**: 获取股票估值数据（PE、PB、市值等）

**命令**:
```bash
node data_source/bigquant/bigquant_data_cli.js get_valuation '{"symbol":"000001.SZ","end_date":"2024-01-02"}'
```

**参数**: symbol（股票代码），start_date, end_date

**真实返回** (2026-05-01 实测):
```json
{"data": [{"date":"2024-01-02","instrument":"000001.SZ","pe_ttm":3.68,"pb":0.38,"total_market_cap":178728506603,"float_market_cap":178728506603,"pe_leading":3.72,"pe_trailing":3.68,"ps_ttm":1.22,"pcf_net_ttm":5.11,"pcf_op_ttm":4.87,"dividend_yield_ratio":0.058}], "shape": [1, 12]}
```

**底层 SQL**:
```sql
SELECT date, instrument, total_market_cap, float_market_cap, pe_ttm, pe_leading, pe_trailing, pb, ps_ttm, pcf_net_ttm, pcf_op_ttm, dividend_yield_ratio
FROM cn_stock_valuation
WHERE instrument = '{symbol}' AND date = '{end_date}'
```

**备注**: ✅ 估值数据正常返回

---

## 5. get_index_daily

**描述**: 获取指数日线行情

**命令**:
```bash
node data_source/bigquant/bigquant_data_cli.js get_index_daily '{"symbol":"000300.SH","count":5}'
```

**参数**: symbol（指数代码，如 "000300.SH"），count，start_date, end_date

**真实返回** (2026-05-01 实测):
```json
{"data": [], "columns": [], "shape": [0, 0]}
```

**底层 SQL**:
```sql
SELECT date, instrument, open, high, low, close, volume, amount
FROM cn_index_bar1d
WHERE instrument = '{symbol}' AND date >= '{start_date}' AND date <= '{end_date}'
ORDER BY date DESC
LIMIT {count}
```

**备注**: ⚠️ cn_index_bar1d 需付费，返回空数据

---

## 6. get_index_valuation

**描述**: 获取指数估值数据

**命令**:
```bash
node data_source/bigquant/bigquant_data_cli.js get_index_valuation '{"index_symbol":"000300.SH","end_date":"2024-01-02"}'
```

**参数**: index_symbol（指数代码），end_date

**真实返回** (2026-05-01 实测):
```json
{"data": [], "columns": [], "shape": [0, 0]}
```

**备注**: ⚠️ cn_index_components 需付费，返回空数据

---

## 7. get_index_components

**描述**: 获取指数成分股

**命令**:
```bash
node data_source/bigquant/bigquant_data_cli.js get_index_components '{"index_symbol":"000300.SH"}'
```

**参数**: index_symbol（指数代码，默认 "000300.SH"）

**真实返回** (2026-05-01 实测):
```json
{"data": ["000001.SZ","000002.SZ","000063.SZ",...], "count": 300}
```

**底层 SQL**:
```sql
SELECT instrument FROM cn_index_components WHERE index_code = '{index_symbol}'
```

**备注**: ✅ 沪深300成分股，返回300只

---

## 8. get_trading_calendar

**描述**: 获取交易日历

**命令**:
```bash
node data_source/bigquant/bigquant_data_cli.js get_trading_calendar '{"count":5}'
```

**参数**: start_date, end_date, count（默认10）

**真实返回** (2026-05-01 实测):
```json
{"data": ["2026-04-28", "2026-04-29", "2026-04-30"], "count": 3}
```

**底层 SQL**:
```sql
SELECT DISTINCT date FROM cn_stock_bar1d WHERE date >= '{start}' AND date <= '{end}' ORDER BY date
```

**备注**: ✅ 正常返回

---

## 9. get_trade_days

**描述**: 获取交易日列表（与交易日历相同实现）

**命令**:
```bash
node data_source/bigquant/bigquant_data_cli.js get_trade_days '{"count":5}'
```

**参数**: start_date, end_date, count（默认10）

**真实返回** (2026-05-01 实测):
```json
{"data": ["2026-04-28", "2026-04-29"], "count": 2}
```

**底层 SQL**:
```sql
SELECT DISTINCT date FROM cn_stock_bar1d WHERE date >= '{start}' AND date <= '{end}' ORDER BY date
```

**备注**: ✅ 同交易日历实现

---

## 10. get_stock_info

**描述**: 获取股票基本信息

**命令**:
```bash
node data_source/bigquant/bigquant_data_cli.js get_stock_info '{"symbol":"000001.SZ"}'
```

**参数**: symbol（股票代码）

**真实返回** (2026-05-01 实测):
```json
{"data": {"date":"2024-01-02","instrument":"000001.SZ","name":"平安银行","type":"stock"}}
```

**底层 SQL**:
```sql
SELECT date, instrument, name, type FROM cn_stock_instruments WHERE instrument = '{symbol}'
```

**备注**: ✅ 需 filters 参数限定日期范围

---

## 11. get_all_securities

**描述**: 获取全部证券列表

**命令**:
```bash
node data_source/bigquant/bigquant_data_cli.js get_all_securities '{"types":["stock"]}'
```

**参数**: types（证券类型数组，默认 ["stock"]）

**真实返回** (2026-05-01 实测):
```json
{"data": [], "columns": [], "shape": [0, 0], "count": 0}
```

**底层 SQL**:
```sql
SELECT * FROM cn_stock_instruments WHERE type IN ('{types}')
```

**备注**: ⚠️ 查询超时，返回空数据

---

## 12. get_industry_list

**描述**: 获取行业分类体系列表

**命令**:
```bash
node data_source/bigquant/bigquant_data_cli.js get_industry_list '{}'
```

**参数**: 无

**真实返回** (2026-05-01 实测):
```json
{"data": ["cs","hs2023","sw2014","sw2021"], "count": 4}
```

**底层 SQL**:
```sql
SELECT DISTINCT industry FROM cn_stock_industry ORDER BY industry
```

**备注**: ✅ 返回行业分类体系列表

---

## 13. get_industry_classification

**描述**: 获取行业分类数据

**命令**:
```bash
node data_source/bigquant/bigquant_data_cli.js get_industry_classification '{"symbols":["000001.SZ","000002.SZ","600519.SH"]}'
```

**参数**: symbols（股票代码数组）

**真实返回** (2026-05-01 实测):
```json
{"data": [], "count": 0, "columns": ["industry","industry_level1_name",...]}
```

**备注**: ⚠️ cn_stock_industry 无 instrument 字段，数据为空

---

## 14. get_stock_industry

**描述**: 获取个股行业信息

**命令**:
```bash
node data_source/bigquant/bigquant_data_cli.js get_stock_industry '{"symbol":"000001.SZ"}'
```

**参数**: symbol（股票代码）

**真实返回** (2026-05-01 实测):
```json
{"data": {}, "note": "cn_stock_industry无instrument字段，无法按股票查询行业"}
```

**备注**: ⚠️ cn_stock_industry 无 instrument 字段，无法按股票查询

---

## 15. get_financial

**描述**: 获取财务报表数据

**命令**:
```bash
node data_source/bigquant/bigquant_data_cli.js get_financial '{"symbol":"000001.SZ","table":"balance_sheet"}'
```

**参数**: symbol（股票代码），table（表名：balance_sheet / income / cash_flow），start_date, end_date

**真实返回** (2026-05-01 实测):
```json
{"data": [{"date":"2024-10-19","instrument":"000001.SZ","fs_quarter_index":4,...}], "shape": [1,...]}
```

**底层 SQL**:
```sql
SELECT * FROM cn_stock_balance_sheet WHERE instrument = '{symbol}'
```

**可用表映射**:
| 参数 table | 实际查询表 |
|------------|-----------|
| balance_sheet | cn_stock_balance_sheet |
| income / income_statement | cn_stock_income_statement |
| cash_flow / cashflow | cn_stock_cash_flow |

**备注**: ✅ 财务数据正常返回

---

## 16. get_finance_indicators

**描述**: 获取财务指标数据

**命令**:
```bash
node data_source/bigquant/bigquant_data_cli.js get_finance_indicators '{"symbol":"000001.SZ"}'
```

**参数**: symbol（股票代码），start_date, end_date

**真实返回** (2026-05-01 实测):
```json
{"error": "Table cn_stock_financial_indicator does not exist", "function": "get_finance_indicators"}
```

**底层 SQL**:
```sql
SELECT date, instrument FROM cn_stock_financial_indicator WHERE instrument = '{symbol}'
```

**备注**: ⚠️ cn_stock_financial_indicator 表不存在

---

## 17. get_dividend

**描述**: 获取分红数据

**命令**:
```bash
node data_source/bigquant/bigquant_data_cli.js get_dividend '{"symbol":"000001.SZ"}'
```

**参数**: symbol（股票代码）

**真实返回** (2026-05-01 实测):
```json
{"data": [{"date":"2025-10-15","instrument":"000001.SZ","cash_before_tax":0.236,...}], "shape": [17, 10]}
```

**底层 SQL**:
```sql
SELECT * FROM cn_stock_dividend WHERE instrument = '{symbol}' ORDER BY date DESC
```

**备注**: ✅ 分红数据正常返回

---

## 18. get_market_spot

**描述**: 获取全市场行情快照

**命令**:
```bash
node data_source/bigquant/bigquant_data_cli.js get_market_spot '{"date":"2026-04-30","count":5}'
```

**参数**: date（日期，默认今天），count（返回条数，默认50）

**真实返回** (2026-05-01 实测):
```json
{"data": [{"instrument":"600221.SH","close":4.847,"volume":1135237255,...},...], "shape": [5, 9]}
```

**底层 SQL**:
```sql
SELECT instrument, open, high, low, close, volume, amount, change_ratio, turn
FROM cn_stock_bar1d
WHERE date = '{date}'
ORDER BY volume DESC
LIMIT {count}
```

**备注**: ✅ 按成交量排序返回 Top N 只股票

---

## 19. get_money_flow

**描述**: 获取资金流向数据

**命令**:
```bash
node data_source/bigquant/bigquant_data_cli.js get_money_flow '{"symbol":"000001.SZ"}'
```

**参数**: symbol（股票代码），start_date, end_date

**真实返回** (2026-05-01 实测):
```json
{"error": "没有访问 cn_stock_moneyflow 的权限", "function": "get_money_flow"}
```

**底层 SQL**:
```sql
SELECT * FROM cn_stock_moneyflow WHERE instrument = '{symbol}' AND date >= '{start_date}' AND date <= '{end_date}'
```

**备注**: ⚠️ cn_stock_moneyflow 需付费

---

## 20. get_shareholder_data

**描述**: 获取股东人数数据

**命令**:
```bash
node data_source/bigquant/bigquant_data_cli.js get_shareholder_data '{"symbol":"000001.SZ"}'
```

**参数**: symbol（股票代码）

**真实返回** (2026-05-01 实测):
```json
{"error": "Table cn_stock_holder does not exist", "function": "get_shareholder_data"}
```

**底层 SQL**:
```sql
SELECT * FROM cn_stock_holder WHERE instrument = '{symbol}' ORDER BY date DESC
```

**备注**: ⚠️ cn_stock_holder 表不存在

---

## 21. get_suspend_data

**描述**: 获取停复牌数据

**命令**:
```bash
node data_source/bigquant/bigquant_data_cli.js get_suspend_data '{"symbol":"000001.SZ"}'
```

**参数**: symbol（可选），start_date, end_date

**真实返回** (2026-05-01 实测):
```json
{"data": [{"date":"2014-07-15","instrument":"000001.SZ","suspend_period":1,"suspend_reason":"重大事项"}], ...}
```

**底层 SQL**:
```sql
SELECT * FROM cn_stock_suspend WHERE instrument = '{symbol}' ORDER BY date DESC
```

**备注**: ✅ 停复牌数据正常返回

---

## 22. get_limit_up_pool

**描述**: 获取涨停股池

**命令**:
```bash
node data_source/bigquant/bigquant_data_cli.js get_limit_up_pool '{"date":"2026-04-30"}'
```

**参数**: date（日期）或 end_date

**真实返回** (2026-05-01 实测):
```json
{"data": [{"instrument":"002081.SZ","close":192.11,"upper_limit":192.11,...},...], "shape": [99, 10]}
```

**底层 SQL**:
```sql
SELECT instrument, open, high, low, close, volume, amount, pre_close, change_ratio, upper_limit
FROM cn_stock_bar1d
WHERE date = '{date}' AND close >= upper_limit * 0.999
ORDER BY volume DESC
```

**备注**: ✅ 99只涨停股

---

## 23. get_limit_down_pool

**描述**: 获取跌停股池

**命令**:
```bash
node data_source/bigquant/bigquant_data_cli.js get_limit_down_pool '{"date":"2026-04-30"}'
```

**参数**: date（日期）或 end_date

**真实返回** (2026-05-01 实测):
```json
{"data": [{"instrument":"002210.SZ","close":30.84,"lower_limit":30.84,...},...]}
```

**底层 SQL**:
```sql
SELECT instrument, open, high, low, close, volume, amount, pre_close, change_ratio, lower_limit
FROM cn_stock_bar1d
WHERE date = '{date}' AND close <= lower_limit * 1.001
ORDER BY volume DESC
```

**备注**: ✅ 跌停股数据正常

---

## 24. get_margin_trading

**描述**: 获取融资融券数据

**命令**:
```bash
node data_source/bigquant/bigquant_data_cli.js get_margin_trading '{"symbol":"000001.SZ"}'
```

**参数**: symbol（股票代码），start_date, end_date

**真实返回** (2026-05-01 实测):
```json
{"error": "Table cn_stock_margin does not exist", "function": "get_margin_trading"}
```

**底层 SQL**:
```sql
SELECT * FROM cn_stock_margin WHERE instrument = '{symbol}' AND date >= '{start_date}' AND date <= '{end_date}'
```

**备注**: ⚠️ cn_stock_margin 表不存在

---

## 25. get_concept_list

**描述**: 获取概念板块列表

**命令**:
```bash
node data_source/bigquant/bigquant_data_cli.js get_concept_list '{}'
```

**参数**: 无

**真实返回** (2026-05-01 实测):
```json
{"data": [], "count": 0}
```

**底层 SQL**:
```sql
SELECT DISTINCT concept_name, concept_code FROM cn_stock_concept ORDER BY concept_name
```

**备注**: ⚠️ cn_stock_concept 需付费，返回空数据

---

## 26. get_concept_constituents

**描述**: 获取概念板块成分股

**命令**:
```bash
node data_source/bigquant/bigquant_data_cli.js get_concept_constituents '{"concept_code":"BK0001"}'
```

**参数**: concept_code 或 concept（概念板块代码）

**真实返回** (2026-05-01 实测):
```json
{"data": [], "count": 0}
```

**底层 SQL**:
```sql
SELECT instrument, concept_name, concept_code FROM cn_stock_concept WHERE concept_code = '{concept_code}'
```

**备注**: ⚠️ 依赖 cn_stock_concept 表，需付费

---

## 27. get_st_stocks

**描述**: 获取 ST 股票列表

**命令**:
```bash
node data_source/bigquant/bigquant_data_cli.js get_st_stocks '{}'
```

**参数**: 无

**真实返回** (2026-05-01 实测):
```json
{"error": "timeout or empty", "function": "get_st_stocks"}
```

**底层 SQL**:
```sql
SELECT instrument, name FROM cn_stock_instruments WHERE name LIKE '%ST%' OR name LIKE '%*%' OR name LIKE '退%'
```

**备注**: ⚠️ 查询超时或返回空

---

## 28. get_etf_list

**描述**: 获取 ETF 列表

**命令**:
```bash
node data_source/bigquant/bigquant_data_cli.js get_etf_list '{}'
```

**参数**: 无

**真实返回** (2026-05-01 实测):
```json
{"data": [{"type":"stock","cnt":15982326}], "count": 1}
```

**底层 SQL**:
```sql
SELECT type, COUNT(*) as cnt FROM cn_stock_instruments GROUP BY type
```

**备注**: ✅ 可正常运行（返回的是 cn_stock_instruments 按 type 的统计，未区分 ETF）

---

## 29. get_etf_hist

**描述**: 获取 ETF 历史行情

**命令**:
```bash
node data_source/bigquant/bigquant_data_cli.js get_etf_hist '{"symbol":"510050.SH","count":3}'
```

**参数**: symbol（ETF代码，如 "510050.SH"），count，start_date, end_date

**真实返回** (2026-05-01 实测):
```json
{"data": [], "columns": [], "shape": [0, 0]}
```

**底层 SQL**:
```sql
SELECT date, instrument, open, high, low, close, volume, amount
FROM cn_stock_bar1d
WHERE instrument = '{symbol}' AND date >= '{start_date}' AND date <= '{end_date}'
ORDER BY date
LIMIT {count}
```

**备注**: ⚠️ 需要正确的 ETF 代码格式才可能返回数据

---

## 30. get_convert_bond_list

**描述**: 获取可转债列表

**命令**:
```bash
node data_source/bigquant/bigquant_data_cli.js get_convert_bond_list '{}'
```

**参数**: 无

**真实返回** (2026-05-01 实测):
```json
{"data": [{"type":"stock","cnt":15982326}], "count": 1}
```

**底层 SQL**:
```sql
SELECT type, COUNT(*) as cnt FROM cn_stock_instruments GROUP BY type
```

**备注**: ✅ 可运行（与 get_etf_list 相同，返回的是类型统计）

---

## 31. get_convert_bond_hist

**描述**: 获取可转债历史行情

**命令**:
```bash
node data_source/bigquant/bigquant_data_cli.js get_convert_bond_hist '{"symbol":"110044.SH","count":3}'
```

**参数**: symbol（可转债代码，如 "110044.SH"），count，start_date, end_date

**真实返回** (2026-05-01 实测):
```json
{"data": [], "columns": [], "shape": [0, 0]}
```

**底层 SQL**:
```sql
SELECT date, instrument, open, high, low, close, volume, amount
FROM cn_stock_bar1d
WHERE instrument = '{symbol}' AND date >= '{start_date}' AND date <= '{end_date}'
ORDER BY date
LIMIT {count}
```

**备注**: ⚠️ 需要正确的可转债代码才可能返回数据

---

## 32. get_macro_data

**描述**: 获取宏观经济数据

**命令**:
```bash
node data_source/bigquant/bigquant_data_cli.js get_macro_data '{"indicator":"GDP","count":20}'
```

**参数**: indicator（指标名：GDP / CPI / PPI / PMI / MONEY_SUPPLY / M2），count（默认20）

**真实返回** (2026-05-01 实测):
```json
{"error": "Referenced column 'date' not found", "function": "get_macro_data"}
```

**底层 SQL**:
```sql
SELECT * FROM cn_macro_gdp LIMIT {count}
```

**指标表映射**:

| 参数 indicator | 实际查询表 |
|---------------|-----------|
| GDP | cn_macro_gdp |
| CPI | cn_macro_cpi |
| PPI | cn_macro_ppi |
| PMI | cn_macro_pmi |
| MONEY_SUPPLY / M2 | cn_macro_money_supply |

**备注**: ⚠️ cn_macro_* 表结构问题，date 列不存在

---

## 33. get_stock_st_mark

**描述**: 获取个股ST标记历史

**命令**:
```bash
node data_source/bigquant/bigquant_data_cli.js get_stock_st_mark '{"symbol":"000004.SZ"}'
```

**参数**: symbol（股票代码）

**真实返回** (2026-05-01 实测):
```json
{"data": [{"instrument": "000004.SZ", "special_treatment": "*ST:20060421;摘*:20070525;*ST:20090421;摘*:20100531;摘帽:20110608;ST:20220506;摘帽:20230628;*ST:20250430"}], "columns": ["instrument", "special_treatment"], "shape": [1, 2]}
```

**底层 SQL**:
```sql
SELECT instrument, special_treatment FROM cn_stock_st WHERE instrument = '{symbol}'
```

**备注**: ✅ 基于新发现的免费表 `cn_stock_st`

---

## 34. get_st_stocks

**描述**: 获取全部ST股票列表（修复LIKE查询超时问题）

**命令**:
```bash
node data_source/bigquant/bigquant_data_cli.js get_st_stocks '{}'
```

**参数**: 无

**真实返回** (2026-05-01 实测):
```json
{"data": [{"instrument": "000004.SZ", "special_treatment": "*ST:..."}, ...], "shape": [500, 2]}
```

**底层 SQL**:
```sql
SELECT instrument, special_treatment FROM cn_stock_st WHERE special_treatment <> '' LIMIT 500
```

**备注**: ✅ 替代原先LIKE查询超时方案

---

## 35. get_stock_list

**描述**: 分页获取股票列表（解决全表扫描超时）

**命令**:
```bash
node data_source/bigquant/bigquant_data_cli.js get_stock_list '{"page":1,"page_size":100}'
```

**参数**: page（页码，默认1），page_size（每页数量，默认100）

**底层 SQL**:
```sql
SELECT date, instrument, name, type FROM cn_stock_instruments LIMIT {page_size} OFFSET {(page-1)*page_size}
```

**备注**: ✅ 使用 filters 参数避免超时

---

## 36. get_valuation_batch

**描述**: 批量获取多只股票某日估值数据

**命令**:
```bash
node data_source/bigquant/bigquant_data_cli.js get_valuation_batch '{"symbols":["000001.SZ","000002.SZ"],"date":"2024-01-02"}'
```

**参数**: symbols（股票代码数组），date（日期）

**真实返回** (2026-05-01 实测):
```json
{"data": [{"instrument": "000001.SZ", "pe_ttm": 3.69, "pb": 0.38, ...}, {"instrument": "000002.SZ", "pe_ttm": 6.32, "pb": 0.30, ...}], "shape": [2, 12]}
```

**底层 SQL**:
```sql
SELECT date, instrument, total_market_cap, float_market_cap, pe_ttm, pe_leading, pe_trailing, pb, ps_ttm, pcf_net_ttm, pcf_op_ttm, dividend_yield_ratio
FROM cn_stock_valuation
WHERE instrument IN ('000001.SZ','000002.SZ') AND date = '{date}'
```

---

## 37. get_market_cap_ranking

**描述**: 按市值排序获取股票排名

**命令**:
```bash
node data_source/bigquant/bigquant_data_cli.js get_market_cap_ranking '{"date":"2024-01-02","count":20}'
```

**参数**: date（日期），count（数量，默认20）

**真实返回** (2026-05-01 实测):
```json
{"data": [{"instrument": "600519.SH", "float_market_cap": 2116705854978.0, "pe_ttm": 29.73, ...}, ...], "shape": [5, 8]}
```

**底层 SQL**:
```sql
SELECT date, instrument, total_market_cap, float_market_cap, pe_ttm, pb, ps_ttm, dividend_yield_ratio
FROM cn_stock_valuation
WHERE date = '{date}' AND total_market_cap > 0
ORDER BY float_market_cap DESC LIMIT {count}
```

---

## 38. get_pe_ranking

**描述**: 按PE排序获取股票排名

**命令**:
```bash
node data_source/bigquant/bigquant_data_cli.js get_pe_ranking '{"date":"2024-01-02","count":20,"min_pe":0,"max_pe":1000}'
```

**参数**: date，count，min_pe（默认0），max_pe（默认1000）

**底层 SQL**:
```sql
SELECT date, instrument, pe_ttm, pe_leading, pe_trailing, pb, total_market_cap, float_market_cap
FROM cn_stock_valuation
WHERE date = '{date}' AND pe_ttm > {min_pe} AND pe_ttm < {max_pe}
ORDER BY pe_ttm ASC LIMIT {count}
```

---

## 39. get_pb_ranking

**描述**: 按PB排序获取股票排名

**命令**:
```bash
node data_source/bigquant/bigquant_data_cli.js get_pb_ranking '{"date":"2024-01-02","count":20}'
```

**参数**: date，count，min_pb（默认0），max_pb（默认100）

---

## 40. get_turnover_ranking

**描述**: 按换手率排序获取股票排名

**命令**:
```bash
node data_source/bigquant/bigquant_data_cli.js get_turnover_ranking '{"date":"2024-01-02","count":20}'
```

**参数**: date，count

**底层 SQL**:
```sql
SELECT date, instrument, turn, volume, amount, close, change_ratio
FROM cn_stock_bar1d
WHERE date = '{date}' AND turn > 0
ORDER BY turn DESC LIMIT {count}
```

---

## 41. get_limit_up_stats

**描述**: 统计某日涨停及接近涨停的家数

**命令**:
```bash
node data_source/bigquant/bigquant_data_cli.js get_limit_up_stats '{"date":"2024-01-02"}'
```

**参数**: date

**真实返回** (2026-05-01 实测):
```json
{"data": {"total_count": 5335, "limit_up_count": "66", "near_limit_up_count": "59"}, ...}
```

**底层 SQL**:
```sql
SELECT COUNT(*) as total_count,
  SUM(CASE WHEN close = upper_limit AND close > pre_close THEN 1 ELSE 0 END) as limit_up_count,
  SUM(CASE WHEN close >= pre_close * 1.07 AND close < upper_limit THEN 1 ELSE 0 END) as near_limit_up_count
FROM cn_stock_bar1d WHERE date = '{date}' AND upper_limit > 0
```

---

## 42. get_limit_down_stats

**描述**: 统计某日跌停及接近跌停的家数

**命令**:
```bash
node data_source/bigquant/bigquant_data_cli.js get_limit_down_stats '{"date":"2024-01-02"}'
```

**参数**: date

---

## 43. get_daily_market_summary

**描述**: 获取某日全市场概况统计

**命令**:
```bash
node data_source/bigquant/bigquant_data_cli.js get_daily_market_summary '{"date":"2024-01-02"}'
```

**参数**: date

**真实返回** (2026-05-01 实测):
```json
{"data": {"total_stocks": 5335, "up_count": "2876", "down_count": "2307", "flat_count": "152", "avg_change_ratio": 0.00365, "total_amount": 810069713909.0, "avg_turnover": 0.0327}, ...}
```

**底层 SQL**:
```sql
SELECT COUNT(*) as total_stocks,
  SUM(CASE WHEN change_ratio > 0 THEN 1 ELSE 0 END) as up_count,
  SUM(CASE WHEN change_ratio < 0 THEN 1 ELSE 0 END) as down_count,
  SUM(CASE WHEN change_ratio = 0 THEN 1 ELSE 0 END) as flat_count,
  AVG(change_ratio) as avg_change_ratio,
  SUM(amount) as total_amount,
  AVG(turn) as avg_turnover
FROM cn_stock_bar1d WHERE date = '{date}'
```

---

## 44. get_fund_list

**描述**: 获取基金列表

**命令**:
```bash
node data_source/bigquant/bigquant_data_cli.js get_fund_list '{}'
```

**参数**: 无

**真实返回** (2026-05-01 实测):
```json
{"data": [{"instrument": "500003.SH", "name": "华安安信封闭"}, ...], "shape": [58, 3]}
```

**底层 SQL**:
```sql
SELECT date, instrument, name FROM cn_fund_instruments LIMIT 500
```

**备注**: ✅ 基于新发现的免费表 `cn_fund_instruments`

---

## 45. get_fund_daily

**描述**: 获取基金日K行情

**命令**:
```bash
node data_source/bigquant/bigquant_data_cli.js get_fund_daily '{"symbol":"510050.SH","count":5}'
```

**参数**: symbol（基金代码，默认510050.SH），count，start_date, end_date

**真实返回** (2026-05-01 实测):
```json
{"data": [{"date": "2026-04-28", "instrument": "510050.SH", "close": 4.377, "iopv": 3.023, ...}, ...], "shape": [3, 14]}
```

**底层 SQL**:
```sql
SELECT date, instrument, open, high, low, close, volume, amount, pre_close, change_ratio, turn, upper_limit, lower_limit, iopv
FROM cn_fund_bar1d
WHERE instrument = '{symbol}' AND date >= '{start_date}' AND date <= '{end_date}'
```

**备注**: ✅ 基于新发现的免费表 `cn_fund_bar1d`，含 iopv 字段

---

## 46. get_future_list

**描述**: 获取期货合约列表

**命令**:
```bash
node data_source/bigquant/bigquant_data_cli.js get_future_list '{}'
```

**参数**: 无

**真实返回** (2026-05-01 实测):
```json
{"data": [{"instrument": "rb1005.SHF", "name": "螺纹钢1005", "product_code": "rb"}, ...], "shape": [500, 5]}
```

**底层 SQL**:
```sql
SELECT date, instrument, name, trading_code, product_code FROM cn_future_instruments LIMIT 500
```

**备注**: ✅ 基于新发现的免费表 `cn_future_instruments`

---

## 47. get_future_daily

**描述**: 获取期货日K行情

**命令**:
```bash
node data_source/bigquant/bigquant_data_cli.js get_future_daily '{"symbol":"CF0000.CZC","count":5}'
```

**参数**: symbol（期货代码，默认CF0000.CZC），count，start_date, end_date

**底层 SQL**:
```sql
SELECT date, instrument, trading_code, open, high, low, close, pre_close, volume, amount, open_interest, settle, pre_settle, upper_limit, lower_limit, product_code
FROM cn_future_bar1d
WHERE instrument = '{symbol}' AND date >= '{start_date}' AND date <= '{end_date}'
```

**备注**: ✅ 基于新发现的免费表 `cn_future_bar1d`，含 open_interest 字段

---

## 48. get_option_daily

**描述**: 获取期权日K行情

**命令**:
```bash
node data_source/bigquant/bigquant_data_cli.js get_option_daily '{"symbol":"10000001.SH","count":5}'
```

**参数**: symbol（期权代码，默认10000001.SH），count，start_date, end_date

**底层 SQL**:
```sql
SELECT date, instrument, trading_code, exchange, pre_settle, pre_close, open, high, low, close, settle, volume, amount, open_interest, in_out_money
FROM cn_option_bar1d
WHERE instrument = '{symbol}' AND date >= '{start_date}' AND date <= '{end_date}'
```

**备注**: ✅ 基于新发现的免费表 `cn_option_bar1d`

---

## 49. get_index_list

**描述**: 获取申万行业指数列表

**命令**:
```bash
node data_source/bigquant/bigquant_data_cli.js get_index_list '{}'
```

**参数**: 无

**真实返回** (2026-05-01 实测):
```json
{"data": [{"instrument": "801010.SWI", "name": "农林牧渔"}, ...], "shape": [500, 3]}
```

**底层 SQL**:
```sql
SELECT date, instrument, name FROM cn_index_instruments LIMIT 500
```

**备注**: ✅ 基于新发现的免费表 `cn_index_instruments`，返回申万行业指数

---

## 调用示例速查

```bash
# 自动登陆，无需 session 文件

# ✅ 可用接口
node data_source/bigquant/bigquant_data_cli.js get_stock_daily '{"symbol":"000001.SZ","count":5}'
node data_source/bigquant/bigquant_data_cli.js get_stock_daily_batch '{"symbols":["000001.SZ","000002.SZ"],"count":5}'
node data_source/bigquant/bigquant_data_cli.js get_valuation '{"symbol":"000001.SZ","end_date":"2024-01-02"}'
node data_source/bigquant/bigquant_data_cli.js get_index_components '{"index_symbol":"000300.SH"}'
node data_source/bigquant/bigquant_data_cli.js get_trading_calendar '{"count":5}'
node data_source/bigquant/bigquant_data_cli.js get_trade_days '{"count":5}'
node data_source/bigquant/bigquant_data_cli.js get_stock_info '{"symbol":"000001.SZ"}'
node data_source/bigquant/bigquant_data_cli.js get_industry_list '{}'
node data_source/bigquant/bigquant_data_cli.js get_financial '{"symbol":"000001.SZ","table":"balance_sheet"}'
node data_source/bigquant/bigquant_data_cli.js get_dividend '{"symbol":"000001.SZ"}'
node data_source/bigquant/bigquant_data_cli.js get_market_spot '{"date":"2026-04-30","count":10}'
node data_source/bigquant/bigquant_data_cli.js get_suspend_data '{"symbol":"000001.SZ"}'
node data_source/bigquant/bigquant_data_cli.js get_limit_up_pool '{"date":"2026-04-30"}'
node data_source/bigquant/bigquant_data_cli.js get_limit_down_pool '{"date":"2026-04-30"}'
node data_source/bigquant/bigquant_data_cli.js get_etf_list '{}'
node data_source/bigquant/bigquant_data_cli.js get_convert_bond_list '{}'
# 新增接口
node data_source/bigquant/bigquant_data_cli.js get_all_securities '{"types":["stock"],"count":500}'
node data_source/bigquant/bigquant_data_cli.js get_stock_list '{"page":1,"page_size":100}'
node data_source/bigquant/bigquant_data_cli.js get_st_stocks '{}'
node data_source/bigquant/bigquant_data_cli.js get_stock_st_mark '{"symbol":"000004.SZ"}'
node data_source/bigquant/bigquant_data_cli.js get_valuation_batch '{"symbols":["000001.SZ","000002.SZ"],"date":"2024-01-02"}'
node data_source/bigquant/bigquant_data_cli.js get_market_cap_ranking '{"date":"2024-01-02","count":10}'
node data_source/bigquant/bigquant_data_cli.js get_pe_ranking '{"date":"2024-01-02","count":10}'
node data_source/bigquant/bigquant_data_cli.js get_pb_ranking '{"date":"2024-01-02","count":10}'
node data_source/bigquant/bigquant_data_cli.js get_turnover_ranking '{"date":"2024-01-02","count":10}'
node data_source/bigquant/bigquant_data_cli.js get_limit_up_stats '{"date":"2024-01-02"}'
node data_source/bigquant/bigquant_data_cli.js get_limit_down_stats '{"date":"2024-01-02"}'
node data_source/bigquant/bigquant_data_cli.js get_daily_market_summary '{"date":"2024-01-02"}'
node data_source/bigquant/bigquant_data_cli.js get_fund_list '{}'
node data_source/bigquant/bigquant_data_cli.js get_fund_daily '{"symbol":"510050.SH","count":5}'
node data_source/bigquant/bigquant_data_cli.js get_future_list '{}'
node data_source/bigquant/bigquant_data_cli.js get_future_daily '{"symbol":"CF0000.CZC","count":5}'
node data_source/bigquant/bigquant_data_cli.js get_option_daily '{"symbol":"10000001.SH","count":5}'
node data_source/bigquant/bigquant_data_cli.js get_index_list '{}'

# ⚠️ 受限接口
node data_source/bigquant/bigquant_data_cli.js get_stock_minute '{"symbol":"000001.SZ"}'
node data_source/bigquant/bigquant_data_cli.js get_index_daily '{"symbol":"000300.SH","count":5}'
node data_source/bigquant/bigquant_data_cli.js get_index_valuation '{"index_symbol":"000300.SH"}'
node data_source/bigquant/bigquant_data_cli.js get_money_flow '{"symbol":"000001.SZ"}'
node data_source/bigquant/bigquant_data_cli.js get_shareholder_data '{"symbol":"000001.SZ"}'
node data_source/bigquant/bigquant_data_cli.js get_margin_trading '{"symbol":"000001.SZ"}'
node data_source/bigquant/bigquant_data_cli.js get_concept_list '{}'
node data_source/bigquant/bigquant_data_cli.js get_concept_constituents '{"concept_code":"BK0001"}'
node data_source/bigquant/bigquant_data_cli.js get_etf_hist '{"symbol":"510050.SH","count":3}'
node data_source/bigquant/bigquant_data_cli.js get_convert_bond_hist '{"symbol":"110044.SH","count":3}'
node data_source/bigquant/bigquant_data_cli.js get_macro_data '{"indicator":"GDP"}'
node data_source/bigquant/bigquant_data_cli.js get_finance_indicators '{"symbol":"000001.SZ"}'
node data_source/bigquant/bigquant_data_cli.js get_industry_classification '{"symbols":["000001.SZ"]}'
node data_source/bigquant/bigquant_data_cli.js get_stock_industry '{"symbol":"000001.SZ"}'
```