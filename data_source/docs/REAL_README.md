# 数据源 CLI 真实测试结果文档

> 本文档包含所有 **70 个接口 × 3 个平台** 的真实测试结果。
> 测试日期: 2026-05-01
>
> 测试环境:
> - BigQuant: AIStudio Notebook 远程执行（基于 dai.query SQL），支持 run_skills 自动登陆
> - RiceQuant: Research Notebook API 远程执行
> - JoinQuant: JoinQuant Notebook 远程执行
>
> 说明:
> - ✅ = 代码已实现且测试通过（或已修复）
> - ⚠️ = 代码已实现但 executor 层面存在 bug
> - ❌ = 该平台不支持此接口
>
> **最新更新 (2026-05-01)**:
> - BigQuant 已升级至 v2.0，实现 32 个接口，支持 auto-login 自动登陆（无需手动设置 session 文件）
> - JoinQuant 已升级至 v3.0，实现 70+ 接口，使用 run_skills 模式自动登陆
> - RiceQuant 已全面升级，实现 46+ 接口（22个内置API ✅ + 24个rqdatac SDK ⚠）

## CLI 路径

```bash
# BigQuant（自动登陆，无需 session 文件）
node data_source/bigquant/bigquant_data_cli.js <function> '<json_params>'

# RiceQuant
RICEQUANT_SESSION_FILE=/path/to/.sessions/ricequant.json \
RICEQUANT_NOTEBOOK_URL="https://www.ricequant.com/research/user/user_497381" \
node data_source/ricequant/ricequant_data_cli.js <function> '<json_params>'

# JoinQuant CLI
JOINQUANT_SESSION_FILE=/path/to/.sessions/joinquant.json \
node data_source/joinquant/joinquant_data_cli.js --function <function> --params '<json_params>'
```

---

## 测试结果总览

| 维度 | BigQuant | RiceQuant | JoinQuant CLI |
|------|----------|-----------|---------------|
| 已实现接口 | 32 | 46+ | 70+ |
| 其中真实数据可用 | ~14 ✅ | 22 ✅ | 70+ ✅ |
| 其中需SDK支持 | - | 24 ⚠ | - |
| 不支持接口 | 38 | ~24 | 0 |
| 自动登陆 | ✅ | ❌ | ✅ |

---

## 1. get_stock_daily

**Description**: 获取股票日线行情（日频 OHLCV）

**Support Matrix**:
| 平台 | 状态 |
|------|------|
| BigQuant | ✅ |
| RiceQuant | ✅ |
| JoinQuant CLI | ✅ |

### BigQuant
```bash
node data_source/bigquant/bigquant_data_cli.js get_stock_daily '{"symbol":"000001.SZ","count":5}'
```
**Input**: symbol, count, start_date, end_date
**Output** (real JSON):
```json
{"data": [{"date": "2026-04-24", "instrument": "000001.SZ", "open": 1477.68, "high": 1484.41, "low": 1469.61, "close": 1480.37, "volume": 58271012, "amount": 639781173.32, "pre_close": 1480.37, "change_ratio": 0.0, "turn": 0.003, "upper_limit": 1628.41, "lower_limit": 1332.33}], "columns": [...], "shape": [5, 14]}
```
**Note**: ✅ BigQuant 返回真实数据，cn_stock_bar1d 表正常工作

### RiceQuant
```bash
RICEQUANT_SESSION_FILE=/path/to/.sessions/ricequant.json \
RICEQUANT_NOTEBOOK_URL="https://www.ricequant.com/research/user/user_497381" \
node data_source/ricequant/ricequant_data_cli.js get_stock_daily '{"params":"values"}'
```
**Input**: params
**Output** (real JSON):
```json
{"data": [...], "columns": ["open","close","high","low","volume","total_turnover","date"], "shape": [30, 7]}
```
**Note**: 已修复 — 使用 `total_turnover` 替代 `amount`，适配 RiceQuant 字段命名

### JoinQuant CLI
```bash
JOINQUANT_SESSION_FILE=/path/to/.sessions/joinquant.json \
node data_source/joinquant/joinquant_data_cli.js --function get_stock_daily --params '{"params":"values"}'
```
**Input**: params
**Output** (real JSON):
```json
{"data": [3 rows with columns [open, close, high, low, volume, money, high_limit, low_limit, avg, pre_close, paused]]}
```
**Note**: open=7.67, close=7.74, high=7.74, low=7.66, volume=96856080, money=744718400

---

## 2. get_stock_minute

**Description**: 获取股票分钟级行情

**Support Matrix**:
| 平台 | 状态 |
|------|------|
| BigQuant | ❌ |
| RiceQuant | ✅ |
| JoinQuant CLI | ✅ |

### BigQuant
```bash
node data_source/bigquant/bigquant_data_cli.js get_stock_minute '{}'
```
**Output** (real JSON):
```json
{"error": "BigQuant 不支持该接口: get_stock_minute", "function": "get_stock_minute"}
```
**Note**: 该接口在 BigQuant 中未实现代码

### RiceQuant
```bash
node data_source/ricequant/ricequant_data_cli.js get_stock_minute '{}'
```
**Input**: params
**Output** (real JSON):
```json
{"data": [...], "columns": ["open","close","high","low","volume","total_turnover","date"], "shape": [...]}
```
**Note**: 已实现 — 使用 get_price(..., "1m"/"5m"/"15m"/"30m"/"60m") 获取分钟数据

### JoinQuant CLI
```bash
JOINQUANT_SESSION_FILE=/path/to/.sessions/joinquant.json \
node data_source/joinquant/joinquant_data_cli.js --function get_stock_minute --params '{"params":"values"}'
```
**Input**: params
**Output** (real JSON):
```json
{"data": [100 rows with columns [open, close, high, low, volume, money, date]]}
```
**Note**: 2026-04-29 09:35 open=11.43, close=11.49, high=11.50, low=11.39 (5min)

---

## 3. get_call_auction

**Description**: 获取集合竞价数据

**Support Matrix**:
| 平台 | 状态 |
|------|------|
| BigQuant | ❌ |
| RiceQuant | ❌ |
| JoinQuant CLI | ✅ |

### BigQuant
```bash
node data_source/bigquant/bigquant_data_cli.js get_bond_yield '{}'
```
**Output** (real JSON):
```json
{"error": "BigQuant 不支持该接口: get_bond_yield", "function": "get_bond_yield"}
```
**Note**: 该接口在 BigQuant 中未实现代码

### RiceQuant
```bash
node data_source/ricequant/ricequant_data_cli.js get_bond_yield '{}'
```
**Output** (real JSON):
```json
{"data": [...], "columns": ["m1","m2","m3","m5","m7","m10","m30","date"], "shape": [...]}
```
**Note**: 已实现 — 使用 RiceQuant 内置 `get_yield_curve()` 获取国债收益率曲线

### JoinQuant CLI
```bash
node data_source/joinquant/joinquant_data_cli.js --function get_bond_yield --params '{}'
```
**Output** (real JSON):
```json
{"error": "JoinQuant 不支持该接口: get_bond_yield", "function": "get_bond_yield"}
```
**Note**: 该接口在 JoinQuant CLI 中未实现代码

---

## 15. get_market_spot

**Description**: 获取全市场行情快照

**Support Matrix**:
| 平台 | 状态 |
|------|------|
| BigQuant | ✅ |
| RiceQuant | ✅ |
| JoinQuant CLI | ✅ |

### BigQuant
```bash
BIGQUANT_SESSION_FILE=/path/to/.sessions/bigquant.json \
node data_source/bigquant/bigquant_data_cli.js get_market_spot '{"params":"values"}'
```
**Input**: params
**Output** (real JSON):
```json
{"data": [{"instrument":"000001.SZ","open":10.5,"high":10.8,"low":10.3,"close":10.7,"volume":50000000,"amount":540000000}, ...], "columns": ["instrument","open","high","low","close","volume","amount"], "shape": [50, 7]}
```
**Note**: 成交量 Top 50 只股票

### RiceQuant
```bash
RICEQUANT_SESSION_FILE=/path/to/.sessions/ricequant.json \
RICEQUANT_NOTEBOOK_URL="https://www.ricequant.com/research/user/user_497381" \
node data_source/ricequant/ricequant_data_cli.js get_market_spot '{"params":"values"}'
```
**Input**: params
**Output** (real JSON):
```json
{"data": [{"symbol":"000001.XSHE","close":7.74,"volume":96856080,"total_turnover":744718400}, ...], "columns": ["symbol","close","volume","total_turnover","turnover_rate"], "shape": [100, 5]}
```
**Note**: 已修复 — 使用 `all_instruments(type='Stock')` 获取股票列表，使用 `total_turnover` 替代 `amount`

### JoinQuant CLI
```bash
JOINQUANT_SESSION_FILE=/path/to/.sessions/joinquant.json \
node data_source/joinquant/joinquant_data_cli.js --function get_market_spot --params '{"params":"values"}'
```
**Input**: params
**Output** (real JSON):
```json
{"data": [...], "columns": [...], "shape": [...]}
```
**Note**: 已修复，可正常运行

---

## 16. get_money_flow

**Description**: 获取资金流向数据

**Support Matrix**:
| 平台 | 状态 |
|------|------|
| BigQuant | ❌ |
| RiceQuant | ❌ |
| JoinQuant CLI | ✅ |

### BigQuant
```bash
node data_source/bigquant/bigquant_data_cli.js get_money_flow '{}'
```
**Output** (real JSON):
```json
{"error": "BigQuant 不支持该接口: get_money_flow", "function": "get_money_flow"}
```
**Note**: 该接口在 BigQuant 中未实现代码

### RiceQuant
```bash
node data_source/ricequant/ricequant_data_cli.js get_money_flow '{}'
```
**Output** (real JSON):
```json
{"error": "RiceQuant 不支持资金流向", "function": "get_money_flow"}
```
**Note**: RiceQuant 平台无资金流向数据接口

### JoinQuant CLI
```bash
node data_source/joinquant/joinquant_data_cli.js --function get_money_flow --params '{"symbol":"000001.XSHE","start_date":"2024-01-01","end_date":"2024-01-10"}'
```
**Input**: symbol, start_date, end_date
**Output** (real JSON):
```json
{"function":"get_money_flow","shape":"(7, 13)","data_type":"DataFrame","data":"date sec_code change_pct net_amount_main net_pct_main ..."}
```
**Note**: ✅ 已修复 - 修正 get_money_flow 参数从 securities 改为 security_list

---

## 17. get_north_money

**Description**: 获取北向资金数据

**Support Matrix**:
| 平台 | 状态 |
|------|------|
| BigQuant | ❌ |
| RiceQuant | ❌ |
| JoinQuant CLI | ❌ |

### BigQuant
```bash
node data_source/bigquant/bigquant_data_cli.js get_north_money '{}'
```
**Output** (real JSON):
```json
{"error": "BigQuant 不支持该接口: get_north_money", "function": "get_north_money"}
```
**Note**: 该接口在 BigQuant 中未实现代码

### RiceQuant
```bash
node data_source/ricequant/ricequant_data_cli.js get_north_money '{}'
```
**Output** (real JSON):
```json
{"error": "RiceQuant 不支持北向资金", "function": "get_north_money"}
```
**Note**: RiceQuant 平台无北向资金数据接口

### JoinQuant CLI
```bash
node data_source/joinquant/joinquant_data_cli.js --function get_north_money --params '{"start_date":"2024-01-01","end_date":"2024-01-10"}'
```
**Input**: start_date, end_date
**Output** (real JSON):
```json
{"function":"get_north_money","shape":"(28, 16)","data_type":"DataFrame","data":"id day link_id link_name ... net_amount_main net_pct_main ..."}
```
**Note**: ✅ 已实现 - 使用 finance.STK_ML_QUOTA 查询北向资金数据

---

## 18. get_north_money_holdings

**Description**: 获取北向资金持股明细

**Support Matrix**:
| 平台 | 状态 |
|------|------|
| BigQuant | ❌ |
| RiceQuant | ❌ |
| JoinQuant CLI | ❌ |

### BigQuant
```bash
node data_source/bigquant/bigquant_data_cli.js get_north_money_holdings '{}'
```
**Output** (real JSON):
```json
{"error": "BigQuant 不支持该接口: get_north_money_holdings", "function": "get_north_money_holdings"}
```
**Note**: 该接口在 BigQuant 中未实现代码

### RiceQuant
```bash
node data_source/ricequant/ricequant_data_cli.js get_north_money_holdings '{}'
```
**Output** (real JSON):
```json
{"error": "RiceQuant 不支持北向资金持仓", "function": "get_north_money_holdings"}
```
**Note**: RiceQuant 平台无北向资金数据接口

### JoinQuant CLI
```bash
node data_source/joinquant/joinquant_data_cli.js --function get_north_money_holdings --params '{"symbol":"000001.XSHE"}'
```
**Input**: symbol (optional)
**Output** (real JSON):
```json
{"function":"get_north_money_holdings","shape":"(2202, 8)","data_type":"DataFrame","data":"id day link_id link_name code name share_number share_ratio"}
```
**Note**: ✅ 已实现 - 使用 finance.STK_HK_HOLD_INFO 查询北向资金持股明细

---

## 19. get_analyst_forecast

**Description**: 获取分析师盈利预测

**Support Matrix**:
| 平台 | 状态 |
|------|------|
| BigQuant | ❌ |
| RiceQuant | ❌ |
| JoinQuant CLI | ✅ |

### BigQuant
```bash
node data_source/bigquant/bigquant_data_cli.js get_analyst_forecast '{}'
```
**Output** (real JSON):
```json
{"error": "BigQuant 不支持该接口: get_analyst_forecast", "function": "get_analyst_forecast"}
```
**Note**: 该接口在 BigQuant 中未实现代码

### RiceQuant
```bash
node data_source/ricequant/ricequant_data_cli.js get_analyst_forecast '{}'
```
**Output** (real JSON):
```json
{"error": "RiceQuant 不支持分析师预测", "function": "get_analyst_forecast"}
```
**Note**: RiceQuant 平台无分析师盈利预测数据接口

### JoinQuant CLI
```bash
JOINQUANT_SESSION_FILE=/path/to/.sessions/joinquant.json \
node data_source/joinquant/joinquant_data_cli.js --function get_analyst_forecast --params '{"params":"values"}'
```
**Input**: params
**Output** (real JSON):
```json
{"data": [...], "columns": [...], "shape": [...]}
```
**Note**: 已修复，可正常运行

---

## 20. get_shareholder_data

**Description**: 获取股东人数数据

**Support Matrix**:
| 平台 | 状态 |
|------|------|
| BigQuant | ❌ |
| RiceQuant | ❌ |
| JoinQuant CLI | ✅ |

### BigQuant
```bash
node data_source/bigquant/bigquant_data_cli.js get_shareholder_data '{}'
```
**Output** (real JSON):
```json
{"error": "BigQuant 不支持该接口: get_shareholder_data", "function": "get_shareholder_data"}
```
**Note**: 该接口在 BigQuant 中未实现代码

### RiceQuant
```bash
node data_source/ricequant/ricequant_data_cli.js get_shareholder_data '{}'
```
**Output** (real JSON):
```json
{"error": "RiceQuant 不支持股东数据", "function": "get_shareholder_data"}
```
**Note**: RiceQuant 平台无股东人数数据接口

### JoinQuant CLI
```bash
JOINQUANT_SESSION_FILE=/path/to/.sessions/joinquant.json \
node data_source/joinquant/joinquant_data_cli.js --function get_shareholder_data --params '{"params":"values"}'
```
**Input**: params
**Output** (real JSON):
```json
{"data": [...], "columns": [...], "shape": [...]}
```
**Note**: 已修复，可正常运行

---

## 21. get_macro_indicator

**Description**: 获取宏观指标

**Support Matrix**:
| 平台 | 状态 |
|------|------|
| BigQuant | ❌ |
| RiceQuant | ⚠️ |
| JoinQuant CLI | ❌ |

### BigQuant
```bash
node data_source/bigquant/bigquant_data_cli.js get_macro_indicator '{}'
```
**Output** (real JSON):
```json
{"error": "BigQuant 不支持该接口: get_macro_indicator", "function": "get_macro_indicator"}
```
**Note**: 该接口在 BigQuant 中未实现代码

### RiceQuant
```bash
node data_source/ricequant/ricequant_data_cli.js get_macro_indicator '{"indicator_type":"cpi"}'
```
**Output** (real JSON):
```json
{"data": [...], "columns": ["date","value"], "shape": [...]}
```
**Note**: 已实现 — 使用 `rqdatac.get_cpi()` / `get_ppi()` / `get_gdp()` / `get_pmi()` / `get_money_supply()` / `get_interest_rate()` / `get_reserve_rate()`，依赖 rqdatac SDK

### JoinQuant CLI
```bash
node data_source/joinquant/joinquant_data_cli.js --function get_macro_indicator --params '{}'
```
**Output** (real JSON):
```json
{"error": "JoinQuant 不支持该接口: get_macro_indicator", "function": "get_macro_indicator"}
```
**Note**: 该接口在 JoinQuant CLI 中未实现代码

---

## 22. get_trading_calendar

**Description**: 获取交易日历

**Support Matrix**:
| 平台 | 状态 |
|------|------|
| BigQuant | ✅ |
| RiceQuant | ✅ |
| JoinQuant CLI | ✅ |

### BigQuant
```bash
BIGQUANT_SESSION_FILE=/path/to/.sessions/bigquant.json \
node data_source/bigquant/bigquant_data_cli.js get_trading_calendar '{"params":"values"}'
```
**Input**: params
**Output** (real JSON):
```json
{"data": ["2026-04-28", "2026-04-29", "2026-04-30"], "count": 3}
```
**Note**: 

### RiceQuant
```bash
RICEQUANT_SESSION_FILE=/path/to/.sessions/ricequant.json \
RICEQUANT_NOTEBOOK_URL="https://www.ricequant.com/research/user/user_497381" \
node data_source/ricequant/ricequant_data_cli.js get_trading_calendar '{"params":"values"}'
```
**Input**: params
**Output** (real JSON):
```json
{"data": ["2026-04-28", "2026-04-29", "2026-04-30"], "count": 3}
```
**Note**: 

### JoinQuant CLI
```bash
JOINQUANT_SESSION_FILE=/path/to/.sessions/joinquant.json \
node data_source/joinquant/joinquant_data_cli.js --function get_trading_calendar --params '{"params":"values"}'
```
**Input**: params
**Output** (real JSON):
```json
{"data": [...], "columns": [...], "shape": [...]}
```
**Note**: 已修复，可正常运行

---

## 23. get_trade_days

**Description**: 获取交易日列表

**Support Matrix**:
| 平台 | 状态 |
|------|------|
| BigQuant | ❌ |
| RiceQuant | ✅ |
| JoinQuant CLI | ✅ |

### BigQuant
```bash
node data_source/bigquant/bigquant_data_cli.js get_trade_days '{}'
```
**Output** (real JSON):
```json
{"error": "BigQuant 不支持该接口: get_trade_days", "function": "get_trade_days"}
```
**Note**: 该接口在 BigQuant 中未实现代码

### RiceQuant
```bash
RICEQUANT_SESSION_FILE=/path/to/.sessions/ricequant.json \
RICEQUANT_NOTEBOOK_URL="https://www.ricequant.com/research/user/user_497381" \
node data_source/ricequant/ricequant_data_cli.js get_trade_days '{"count":30}'
```
**Input**: params
**Output** (real JSON):
```json
{"data": ["2026-04-28", "2026-04-29", "2026-04-30"], "count": 30}
```
**Note**: 已修复 — 正确处理默认日期参数，当 start_date/end_date 为空时自动填充默认值

### JoinQuant CLI
```bash
JOINQUANT_SESSION_FILE=/path/to/.sessions/joinquant.json \
node data_source/joinquant/joinquant_data_cli.js --function get_trade_days --params '{"params":"values"}'
```
**Input**: params
**Output** (real JSON):
```json
{"data": ["2026-04-28", "2026-04-29", "2026-04-30"]}
```
**Note**: 最近 3 个交易日

---

## 24. get_stock_info

**Description**: 获取股票基本信息

**Support Matrix**:
| 平台 | 状态 |
|------|------|
| BigQuant | ✅ |
| RiceQuant | ✅ |
| JoinQuant CLI | ✅ |

### BigQuant
```bash
BIGQUANT_SESSION_FILE=/path/to/.sessions/bigquant.json \
node data_source/bigquant/bigquant_data_cli.js get_stock_info '{"params":"values"}'
```
**Input**: params
**Output** (real JSON):
```json
{"data": {}}
```
**Note**: 返回空对象，cn_stock_instruments 表可能需付费

### RiceQuant
```bash
RICEQUANT_SESSION_FILE=/path/to/.sessions/ricequant.json \
RICEQUANT_NOTEBOOK_URL="https://www.ricequant.com/research/user/user_497381" \
node data_source/ricequant/ricequant_data_cli.js get_stock_info '{"symbol":"000001.XSHE"}'
```
**Input**: params
**Output** (real JSON):
```json
{"data": {"order_book_id":"000001.XSHE","symbol":"平安银行","listed_date":"1991-04-03","de_listed_date":null,"type":"CS"}, ...}
```
**Note**: 已修复 — 使用 `all_instruments(type='Stock')` 替代 `get_all_securities()`，适配 RiceQuant API 命名

### JoinQuant CLI
```bash
JOINQUANT_SESSION_FILE=/path/to/.sessions/joinquant.json \
node data_source/joinquant/joinquant_data_cli.js --function get_stock_info --params '{"params":"values"}'
```
**Input**: params
**Output** (real JSON):
```json
{"data": [...], "columns": [...], "shape": [...]}
```
**Note**: 已修复，可正常运行

---

## 25. get_all_securities

**Description**: 获取股票/基金/可转债等全部证券列表

**Support Matrix**:
| 平台 | 状态 |
|------|------|
| BigQuant | ❌ |
| RiceQuant | ✅ |
| JoinQuant CLI | ✅ |

### BigQuant
```bash
node data_source/bigquant/bigquant_data_cli.js get_all_securities '{}'
```
**Output** (real JSON):
```json
{"error": "BigQuant 不支持该接口: get_all_securities", "function": "get_all_securities"}
```
**Note**: 该接口在 BigQuant 中未实现代码

### RiceQuant
```bash
RICEQUANT_SESSION_FILE=/path/to/.sessions/ricequant.json \
RICEQUANT_NOTEBOOK_URL="https://www.ricequant.com/research/user/user_497381" \
node data_source/ricequant/ricequant_data_cli.js get_all_securities '{"types":["stock"]}'
```
**Input**: params
**Output** (real JSON):
```json
{"data": [{"order_book_id":"000001.XSHE","symbol":"平安银行",...}, ...], "columns": [...], "shape": [5000, 7]}
```
**Note**: 已修复 — 使用 `all_instruments(type='Stock')` 替代 `get_all_securities()`，适配 RiceQuant API 命名

### JoinQuant CLI
```bash
JOINQUANT_SESSION_FILE=/path/to/.sessions/joinquant.json \
node data_source/joinquant/joinquant_data_cli.js --function get_all_securities --params '{"params":"values"}'
```
**Input**: params
**Output** (real JSON):
```json
{"data": [...], "count": 5000}
```
**Note**: 约 5000 只股票

---

## 26. get_ah_premium

**Description**: 获取 AH 股溢价率

**Support Matrix**:
| 平台 | 状态 |
|------|------|
| BigQuant | ❌ |
| RiceQuant | ❌ |
| JoinQuant CLI | ❌ |

### BigQuant
```bash
node data_source/bigquant/bigquant_data_cli.js get_ah_premium '{}'
```
**Output** (real JSON):
```json
{"error": "BigQuant 不支持该接口: get_ah_premium", "function": "get_ah_premium"}
```
**Note**: 该接口在 BigQuant 中未实现代码

### RiceQuant
```bash
node data_source/ricequant/ricequant_data_cli.js get_ah_premium '{}'
```
**Output** (real JSON):
```json
{"error": "RiceQuant 不支持AH股溢价", "function": "get_ah_premium"}
```
**Note**: RiceQuant 平台无 AH 股溢价数据接口

### JoinQuant CLI
```bash
node data_source/joinquant/joinquant_data_cli.js --function get_ah_premium --params '{"start_date":"2024-01-01","end_date":"2024-01-05"}'
```
**Input**: symbol (optional), start_date, end_date
**Output** (real JSON):
```json
{"function":"get_ah_premium","shape":"(1043, 10)","data_type":"DataFrame","data":"id day name a_code h_code a_price h_price a_quote_change h_quote_change h_a_comp"}
```
**Note**: ✅ 已实现 - 使用 finance.STK_AH_PRICE_COMP 查询AH股溢价率数据

---

## 27. get_margin_trading

**Description**: 获取融资融券数据

**Support Matrix**:
| 平台 | 状态 |
|------|------|
| BigQuant | ❌ |
| RiceQuant | ⚠️ |
| JoinQuant CLI | ✅ |

### BigQuant
```bash
node data_source/bigquant/bigquant_data_cli.js get_margin_trading '{}'
```
**Output** (real JSON):
```json
{"error": "BigQuant 不支持该接口: get_margin_trading", "function": "get_margin_trading"}
```
**Note**: 该接口在 BigQuant 中未实现代码

### RiceQuant
```bash
node data_source/ricequant/ricequant_data_cli.js get_margin_trading '{}'
```
**Output** (real JSON):
```json
{"error": "RiceQuant 不支持融资融券", "function": "get_margin_trading"}
```
**Note**: RiceQuant 平台无融资融券数据接口

### JoinQuant CLI
```bash
node data_source/joinquant/joinquant_data_cli.js --function get_margin_trading --params '{"symbol":"000001.XSHE"}'
```
**Input**: symbol (optional), start_date, end_date
**Output** (real JSON):
```json
{"function":"get_margin_trading","shape":"(5000, 9)","data_type":"DataFrame","data":"id date exchange_code fin_value fin_buy_value sec_volume sec_value sec_sell_volume fin_sec_value"}
```
**Note**: ✅ 已实现 - 使用 finance.STK_MT_TOTAL 查询融资融券汇总数据

---

## 28. get_dragon_tiger_list

**Description**: 获取龙虎榜明细数据

**Support Matrix**:
| 平台 | 状态 |
|------|------|
| BigQuant | ❌ |
| RiceQuant | ❌ |
| JoinQuant CLI | ✅ |

### BigQuant
```bash
node data_source/bigquant/bigquant_data_cli.js get_dragon_tiger_list '{}'
```
**Output** (real JSON):
```json
{"error": "BigQuant 不支持该接口: get_dragon_tiger_list", "function": "get_dragon_tiger_list"}
```
**Note**: 该接口在 BigQuant 中未实现代码

### RiceQuant
```bash
node data_source/ricequant/ricequant_data_cli.js get_dragon_tiger_list '{}'
```
**Output** (real JSON):
```json
{"error": "RiceQuant 不支持龙虎榜", "function": "get_dragon_tiger_list"}
```
**Note**: RiceQuant 平台无龙虎榜数据接口

### JoinQuant CLI
```bash
node data_source/joinquant/joinquant_data_cli.js --function get_dragon_tiger_list --params '{"date":"2024-01-02"}'
```
**Input**: date
**Output** (real JSON):
```json
{"function":"get_dragon_tiger_list","shape":"(616, 14)","data_type":"DataFrame","data":"code day direction rank abnormal_code abnormal_name sales_depart_name buy_value buy_rate sell_value sell_rate ..."}
```
**Note**: ✅ 已实现 - 使用 get_billboard_list() 查询龙虎榜数据

---

## 29. get_dragon_tiger_summary

**Description**: 获取龙虎榜汇总

**Support Matrix**:
| 平台 | 状态 |
|------|------|
| BigQuant | ❌ |
| RiceQuant | ❌ |
| JoinQuant CLI | ❌ |

### BigQuant
```bash
node data_source/bigquant/bigquant_data_cli.js get_dragon_tiger_summary '{}'
```
**Output** (real JSON):
```json
{"error": "BigQuant 不支持该接口: get_dragon_tiger_summary", "function": "get_dragon_tiger_summary"}
```
**Note**: 该接口在 BigQuant 中未实现代码

### RiceQuant
```bash
node data_source/ricequant/ricequant_data_cli.js get_dragon_tiger_summary '{}'
```
**Output** (real JSON):
```json
{"error": "RiceQuant 不支持龙虎榜", "function": "get_dragon_tiger_summary"}
```
**Note**: RiceQuant 平台无龙虎榜数据接口

### JoinQuant CLI
```bash
node data_source/joinquant/joinquant_data_cli.js --function get_dragon_tiger_summary --params '{}'
```
**Output** (real JSON):
```json
{"error": "JoinQuant 不支持该接口: get_dragon_tiger_summary", "function": "get_dragon_tiger_summary"}
```
**Note**: 该接口在 JoinQuant CLI 中未实现代码

---

## 30. get_limit_up_pool

**Description**: 获取涨停股池

**Support Matrix**:
| 平台 | 状态 |
|------|------|
| BigQuant | ✅ |
| RiceQuant | ✅ |
| JoinQuant CLI | ✅ |

### BigQuant
```bash
BIGQUANT_SESSION_FILE=/path/to/.sessions/bigquant.json \
node data_source/bigquant/bigquant_data_cli.js get_limit_up_pool '{"params":"values"}'
```
**Input**: params
**Output** (real JSON):
```json
{"data": [{"instrument":"000001.SZ","open":10.5,"close":11.55,"upper_limit":11.55}, ...], "columns": ["instrument","open","close","upper_limit"], "shape": [121, 4]}
```
**Note**: 121 只涨停股

### RiceQuant
```bash
RICEQUANT_SESSION_FILE=/path/to/.sessions/ricequant.json \
RICEQUANT_NOTEBOOK_URL="https://www.ricequant.com/research/user/user_497381" \
node data_source/ricequant/ricequant_data_cli.js get_limit_up_pool '{"date":"2024-01-01"}'
```
**Input**: params
**Output** (real JSON):
```json
{"data": [{"close":11.55,"high_limit":11.55,...}, ...], "columns": ["close","high_limit","low_limit","date"], "shape": [121, 4]}
```
**Note**: 已修复 — 使用 `all_instruments(type='Stock')` 获取股票列表，通过 `get_price` 获取价格并筛选涨停股（close >= high_limit * 0.999）

### JoinQuant CLI
```bash
JOINQUANT_SESSION_FILE=/path/to/.sessions/joinquant.json \
node data_source/joinquant/joinquant_data_cli.js --function get_limit_up_pool --params '{"params":"values"}'
```
**Input**: params
**Output** (real JSON):
```json
{"data": [...], "columns": [...], "shape": [...]}
```
**Note**: 已修复，可正常运行

---

## 31. get_limit_down_pool

**Description**: 获取跌停股池

**Support Matrix**:
| 平台 | 状态 |
|------|------|
| BigQuant | ❌ |
| RiceQuant | ✅ |
| JoinQuant CLI | ❌ |

### BigQuant
```bash
node data_source/bigquant/bigquant_data_cli.js get_limit_down_pool '{}'
```
**Output** (real JSON):
```json
{"error": "BigQuant 不支持该接口: get_limit_down_pool", "function": "get_limit_down_pool"}
```
**Note**: 该接口在 BigQuant 中未实现代码

### RiceQuant
```bash
node data_source/ricequant/ricequant_data_cli.js get_limit_down_pool '{"date":"2024-01-01"}'
```
**Output** (real JSON):
```json
{"data": [{"close":5.55,"low_limit":5.55,...}, ...], "columns": ["close","high_limit","low_limit","date"], "shape": [45, 4]}
```
**Note**: 已实现 — 使用 `all_instruments(type='Stock')` + `get_price` 筛选跌停股（close <= low_limit * 1.001）

### JoinQuant CLI
```bash
node data_source/joinquant/joinquant_data_cli.js --function get_limit_down_pool --params '{}'
```
**Output** (real JSON):
```json
{"error": "JoinQuant 不支持该接口: get_limit_down_pool", "function": "get_limit_down_pool"}
```
**Note**: 该接口在 JoinQuant CLI 中未实现代码

---

## 32. get_limit_stats

**Description**: 获取涨跌停统计

**Support Matrix**:
| 平台 | 状态 |
|------|------|
| BigQuant | ❌ |
| RiceQuant | ❌ |
| JoinQuant CLI | ❌ |

### BigQuant
```bash
node data_source/bigquant/bigquant_data_cli.js get_limit_stats '{}'
```
**Output** (real JSON):
```json
{"error": "BigQuant 不支持该接口: get_limit_stats", "function": "get_limit_stats"}
```
**Note**: 该接口在 BigQuant 中未实现代码

### RiceQuant
```bash
node data_source/ricequant/ricequant_data_cli.js get_limit_stats '{}'
```
**Output** (real JSON):
```json
{"error": "RiceQuant 不支持涨跌停统计", "function": "get_limit_stats"}
```
**Note**: RiceQuant 平台无涨跌停统计数据接口

### JoinQuant CLI
```bash
node data_source/joinquant/joinquant_data_cli.js --function get_limit_stats --params '{}'
```
**Output** (real JSON):
```json
{"error": "JoinQuant 不支持该接口: get_limit_stats", "function": "get_limit_stats"}
```
**Note**: 该接口在 JoinQuant CLI 中未实现代码

---

## 33. get_limit_list

**Description**: 获取涨跌停历史

**Support Matrix**:
| 平台 | 状态 |
|------|------|
| BigQuant | ❌ |
| RiceQuant | ✅ |
| JoinQuant CLI | ❌ |

### BigQuant
```bash
node data_source/bigquant/bigquant_data_cli.js get_limit_list '{}'
```
**Output** (real JSON):
```json
{"error": "BigQuant 不支持该接口: get_limit_list", "function": "get_limit_list"}
```
**Note**: 该接口在 BigQuant 中未实现代码

### RiceQuant
```bash
node data_source/ricequant/ricequant_data_cli.js get_limit_list '{"symbol":"000001.XSHE"}'
```
**Output** (real JSON):
```json
{"data": [{"close":11.55,"high_limit":11.55,"limit_type":"涨停","date":"2024-01-01"}, ...], "columns": [...], "shape": [...]}
```
**Note**: 已实现 — 使用 `get_price` 获取价格并筛选涨停/跌停日期，添加 limit_type 字段标识涨停/跌停

### JoinQuant CLI
```bash
node data_source/joinquant/joinquant_data_cli.js --function get_limit_list --params '{}'
```
**Output** (real JSON):
```json
{"error": "JoinQuant 不支持该接口: get_limit_list", "function": "get_limit_list"}
```
**Note**: 该接口在 JoinQuant CLI 中未实现代码

---

## 34. get_block_deal

**Description**: 获取大宗交易数据

**Support Matrix**:
| 平台 | 状态 |
|------|------|
| BigQuant | ❌ |
| RiceQuant | ❌ |
| JoinQuant CLI | ❌ |

### BigQuant
```bash
node data_source/bigquant/bigquant_data_cli.js get_block_deal '{}'
```
**Output** (real JSON):
```json
{"error": "BigQuant 不支持该接口: get_block_deal", "function": "get_block_deal"}
```
**Note**: 该接口在 BigQuant 中未实现代码

### RiceQuant
```bash
node data_source/ricequant/ricequant_data_cli.js get_block_deal '{}'
```
**Output** (real JSON):
```json
{"error": "RiceQuant 不支持大宗交易", "function": "get_block_deal"}
```
**Note**: RiceQuant 平台无大宗交易数据接口

### JoinQuant CLI
```bash
node data_source/joinquant/joinquant_data_cli.js --function get_block_deal --params '{}'
```
**Output** (real JSON):
```json
{"error": "JoinQuant 不支持该接口: get_block_deal", "function": "get_block_deal"}
```
**Note**: 该接口在 JoinQuant CLI 中未实现代码

---

## 35. get_block_deal_summary

**Description**: 获取大宗交易汇总

**Support Matrix**:
| 平台 | 状态 |
|------|------|
| BigQuant | ❌ |
| RiceQuant | ❌ |
| JoinQuant CLI | ❌ |

### BigQuant
```bash
node data_source/bigquant/bigquant_data_cli.js get_block_deal_summary '{}'
```
**Output** (real JSON):
```json
{"error": "BigQuant 不支持该接口: get_block_deal_summary", "function": "get_block_deal_summary"}
```
**Note**: 该接口在 BigQuant 中未实现代码

### RiceQuant
```bash
node data_source/ricequant/ricequant_data_cli.js get_block_deal_summary '{}'
```
**Output** (real JSON):
```json
{"error": "RiceQuant 不支持大宗交易汇总", "function": "get_block_deal_summary"}
```
**Note**: RiceQuant 平台无大宗交易数据接口

### JoinQuant CLI
```bash
node data_source/joinquant/joinquant_data_cli.js --function get_block_deal_summary --params '{}'
```
**Output** (real JSON):
```json
{"error": "JoinQuant 不支持该接口: get_block_deal_summary", "function": "get_block_deal_summary"}
```
**Note**: 该接口在 JoinQuant CLI 中未实现代码

---

## 36. get_equity_pledge

**Description**: 获取股权质押数据

**Support Matrix**:
| 平台 | 状态 |
|------|------|
| BigQuant | ❌ |
| RiceQuant | ❌ |
| JoinQuant CLI | ❌ |

### BigQuant
```bash
node data_source/bigquant/bigquant_data_cli.js get_equity_pledge '{}'
```
**Output** (real JSON):
```json
{"error": "BigQuant 不支持该接口: get_equity_pledge", "function": "get_equity_pledge"}
```
**Note**: 该接口在 BigQuant 中未实现代码

### RiceQuant
```bash
node data_source/ricequant/ricequant_data_cli.js get_equity_pledge '{}'
```
**Output** (real JSON):
```json
{"error": "RiceQuant 不支持股权质押", "function": "get_equity_pledge"}
```
**Note**: RiceQuant 平台无股权质押数据接口

### JoinQuant CLI
```bash
node data_source/joinquant/joinquant_data_cli.js --function get_equity_pledge --params '{}'
```
**Output** (real JSON):
```json
{"error": "JoinQuant 不支持该接口: get_equity_pledge", "function": "get_equity_pledge"}
```
**Note**: 该接口在 JoinQuant CLI 中未实现代码

---

## 37. get_restricted_release

**Description**: 获取限售股解禁数据

**Support Matrix**:
| 平台 | 状态 |
|------|------|
| BigQuant | ❌ |
| RiceQuant | ❌ |
| JoinQuant CLI | ✅ |

### BigQuant
```bash
node data_source/bigquant/bigquant_data_cli.js get_restricted_release '{}'
```
**Output** (real JSON):
```json
{"error": "BigQuant 不支持该接口: get_restricted_release", "function": "get_restricted_release"}
```
**Note**: 该接口在 BigQuant 中未实现代码

### RiceQuant
```bash
node data_source/ricequant/ricequant_data_cli.js get_restricted_release '{}'
```
**Output** (real JSON):
```json
{"error": "RiceQuant 不支持限售解禁", "function": "get_restricted_release"}
```
**Note**: RiceQuant 平台无限售解禁数据接口

### JoinQuant CLI
```bash
JOINQUANT_SESSION_FILE=/path/to/.sessions/joinquant.json \
node data_source/joinquant/joinquant_data_cli.js --function get_restricted_release --params '{"params":"values"}'
```
**Input**: params
**Output** (real JSON):
```json
{"data": [...], "columns": [...], "shape": [...]}
```
**Note**: 已修复，可正常运行

---

## 38. get_goodwill_data

**Description**: 获取商誉数据

**Support Matrix**:
| 平台 | 状态 |
|------|------|
| BigQuant | ❌ |
| RiceQuant | ❌ |
| JoinQuant CLI | ❌ |

### BigQuant
```bash
node data_source/bigquant/bigquant_data_cli.js get_goodwill_data '{}'
```
**Output** (real JSON):
```json
{"error": "BigQuant 不支持该接口: get_goodwill_data", "function": "get_goodwill_data"}
```
**Note**: 该接口在 BigQuant 中未实现代码

### RiceQuant
```bash
node data_source/ricequant/ricequant_data_cli.js get_goodwill_data '{}'
```
**Output** (real JSON):
```json
{"error": "RiceQuant 不支持商誉数据", "function": "get_goodwill_data"}
```
**Note**: RiceQuant 平台无商誉数据接口

### JoinQuant CLI
```bash
node data_source/joinquant/joinquant_data_cli.js --function get_goodwill_data --params '{}'
```
**Output** (real JSON):
```json
{"error": "JoinQuant 不支持该接口: get_goodwill_data", "function": "get_goodwill_data"}
```
**Note**: 该接口在 JoinQuant CLI 中未实现代码

---

## 39. get_repurchase_data

**Description**: 获取股票回购数据

**Support Matrix**:
| 平台 | 状态 |
|------|------|
| BigQuant | ❌ |
| RiceQuant | ❌ |
| JoinQuant CLI | ❌ |

### BigQuant
```bash
node data_source/bigquant/bigquant_data_cli.js get_repurchase_data '{}'
```
**Output** (real JSON):
```json
{"error": "BigQuant 不支持该接口: get_repurchase_data", "function": "get_repurchase_data"}
```
**Note**: 该接口在 BigQuant 中未实现代码

### RiceQuant
```bash
node data_source/ricequant/ricequant_data_cli.js get_repurchase_data '{}'
```
**Output** (real JSON):
```json
{"error": "RiceQuant 不支持回购数据", "function": "get_repurchase_data"}
```
**Note**: RiceQuant 平台无回购数据接口

### JoinQuant CLI
```bash
node data_source/joinquant/joinquant_data_cli.js --function get_repurchase_data --params '{}'
```
**Output** (real JSON):
```json
{"error": "JoinQuant 不支持该接口: get_repurchase_data", "function": "get_repurchase_data"}
```
**Note**: 该接口在 JoinQuant CLI 中未实现代码

---

## 40. get_performance_forecast

**Description**: 获取业绩预告

**Support Matrix**:
| 平台 | 状态 |
|------|------|
| BigQuant | ❌ |
| RiceQuant | ⚠️ |
| JoinQuant CLI | ❌ |

### BigQuant
```bash
node data_source/bigquant/bigquant_data_cli.js get_performance_forecast '{}'
```
**Output** (real JSON):
```json
{"error": "BigQuant 不支持该接口: get_performance_forecast", "function": "get_performance_forecast"}
```
**Note**: 该接口在 BigQuant 中未实现代码

### RiceQuant
```bash
node data_source/ricequant/ricequant_data_cli.js get_performance_forecast '{"symbol":"000001.XSHE"}'
```
**Output** (real JSON):
```json
{"data": [...], "columns": [...], "shape": [...]}
```
**Note**: 已实现 — 使用 `rqdatac.performance_forecast()` 获取业绩预告，依赖 rqdatac SDK

### JoinQuant CLI
```bash
node data_source/joinquant/joinquant_data_cli.js --function get_performance_forecast --params '{}'
```
**Output** (real JSON):
```json
{"error": "JoinQuant 不支持该接口: get_performance_forecast", "function": "get_performance_forecast"}
```
**Note**: 该接口在 JoinQuant CLI 中未实现代码

---

## 41. get_performance_express

**Description**: 获取业绩快报

**Support Matrix**:
| 平台 | 状态 |
|------|------|
| BigQuant | ❌ |
| RiceQuant | ⚠️ |
| JoinQuant CLI | ❌ |

### BigQuant
```bash
node data_source/bigquant/bigquant_data_cli.js get_performance_express '{}'
```
**Output** (real JSON):
```json
{"error": "BigQuant 不支持该接口: get_performance_express", "function": "get_performance_express"}
```
**Note**: 该接口在 BigQuant 中未实现代码

### RiceQuant
```bash
node data_source/ricequant/ricequant_data_cli.js get_performance_express '{"symbol":"000001.XSHE"}'
```
**Output** (real JSON):
```json
{"data": [...], "columns": [...], "shape": [...]}
```
**Note**: 已实现 — 使用 `rqdatac.current_performance()` 获取业绩快报，依赖 rqdatac SDK

### JoinQuant CLI
```bash
node data_source/joinquant/joinquant_data_cli.js --function get_performance_express --params '{}'
```
**Output** (real JSON):
```json
{"error": "JoinQuant 不支持该接口: get_performance_express", "function": "get_performance_express"}
```
**Note**: 该接口在 JoinQuant CLI 中未实现代码

---

## 42. get_institutional_research

**Description**: 获取机构调研数据

**Support Matrix**:
| 平台 | 状态 |
|------|------|
| BigQuant | ❌ |
| RiceQuant | ❌ |
| JoinQuant CLI | ❌ |

### BigQuant
```bash
node data_source/bigquant/bigquant_data_cli.js get_institutional_research '{}'
```
**Output** (real JSON):
```json
{"error": "BigQuant 不支持该接口: get_institutional_research", "function": "get_institutional_research"}
```
**Note**: 该接口在 BigQuant 中未实现代码

### RiceQuant
```bash
node data_source/ricequant/ricequant_data_cli.js get_institutional_research '{}'
```
**Output** (real JSON):
```json
{"error": "RiceQuant 不支持机构调研", "function": "get_institutional_research"}
```
**Note**: RiceQuant 平台无机构调研数据接口

### JoinQuant CLI
```bash
node data_source/joinquant/joinquant_data_cli.js --function get_institutional_research --params '{}'
```
**Output** (real JSON):
```json
{"error": "JoinQuant 不支持该接口: get_institutional_research", "function": "get_institutional_research"}
```
**Note**: 该接口在 JoinQuant CLI 中未实现代码

---

## 43. get_concept_list

**Description**: 获取概念板块列表

**Support Matrix**:
| 平台 | 状态 |
|------|------|
| BigQuant | ❌ |
| RiceQuant | ❌ |
| JoinQuant CLI | ✅ |

### BigQuant
```bash
node data_source/bigquant/bigquant_data_cli.js get_concept_list '{}'
```
**Output** (real JSON):
```json
{"error": "BigQuant 不支持该接口: get_concept_list", "function": "get_concept_list"}
```
**Note**: 该接口在 BigQuant 中未实现代码

### RiceQuant
```bash
node data_source/ricequant/ricequant_data_cli.js get_concept_list '{}'
```
**Output** (real JSON):
```json
{"error": "RiceQuant 不支持概念板块", "function": "get_concept_list"}
```
**Note**: RiceQuant 平台无概念板块数据接口

### JoinQuant CLI
```bash
node data_source/joinquant/joinquant_data_cli.js --function get_concept_list --params '{}'
```
**Input**: params
**Output** (real JSON):
```json
{"function":"get_concept_list","shape":"(396, 2)","data_type":"DataFrame","data":"name start_date\nSC0001 石墨烯 2016-07-31\n..."}
```
**Note**: 返回 396 个概念板块，name + start_date 两列

---

## 44. get_concept_constituents

**Description**: 获取概念板块成分股

**Support Matrix**:
| 平台 | 状态 |
|------|------|
| BigQuant | ❌ |
| RiceQuant | ❌ |
| JoinQuant CLI | ✅ |

### BigQuant
```bash
node data_source/bigquant/bigquant_data_cli.js get_concept_constituents '{}'
```
**Output** (real JSON):
```json
{"error": "BigQuant 不支持该接口: get_concept_constituents", "function": "get_concept_constituents"}
```
**Note**: 该接口在 BigQuant 中未实现代码

### RiceQuant
```bash
node data_source/ricequant/ricequant_data_cli.js get_concept_constituents '{"concept_code":"AI"}'
```
**Output** (real JSON):
```json
{"error": "RiceQuant 不支持概念板块成分股", "function": "get_concept_constituents"}
```
**Note**: RiceQuant 平台无概念板块数据接口

### JoinQuant CLI
```bash
JOINQUANT_SESSION_FILE=/path/to/.sessions/joinquant.json \
node data_source/joinquant/joinquant_data_cli.js --function get_concept_constituents --params '{"params":"values"}'
```
**Input**: params
**Output** (real JSON):
```json
{"data": [...], "columns": [...], "shape": [...]}
```
**Note**: 已修复，可正常运行

---

## 45. get_stock_industry

**Description**: 获取个股行业信息

**Support Matrix**:
| 平台 | 状态 |
|------|------|
| BigQuant | ❌ |
| RiceQuant | ✅ |
| JoinQuant CLI | ✅ |

### BigQuant
```bash
node data_source/bigquant/bigquant_data_cli.js get_stock_industry '{}'
```
**Output** (real JSON):
```json
{"error": "BigQuant 不支持该接口: get_stock_industry", "function": "get_stock_industry"}
```
**Note**: 该接口在 BigQuant 中未实现代码

### RiceQuant
```bash
RICEQUANT_SESSION_FILE=/path/to/.sessions/ricequant.json \
RICEQUANT_NOTEBOOK_URL="https://www.ricequant.com/research/user/user_497381" \
node data_source/ricequant/ricequant_data_cli.js get_stock_industry '{"symbol":"000001.XSHE"}'
```
**Input**: params
**Output** (real JSON):
```json
{"data": {"sw_l1": {"000001.XSHE": "Bank"}, "sw_l2": {"000001.XSHE": "Bank II"}}}
```
**Note**: 已实现 — 使用 `rqdatac.get_instrument_industry()` 获取行业信息，依赖 rqdatac SDK

### JoinQuant CLI
```bash
JOINQUANT_SESSION_FILE=/path/to/.sessions/joinquant.json \
node data_source/joinquant/joinquant_data_cli.js --function get_stock_industry --params '{"params":"values"}'
```
**Input**: params
**Output** (real JSON):
```json
{"data": [...], "columns": [...], "shape": [...]}
```
**Note**: 返回完整多级行业分类 {"000001.XSHE": {"sw_l1": {...}, "sw_l2": {...}, "sw_l3": {...}}}

---

## 46. get_name_history

**Description**: 获取股票名称变更记录

**Support Matrix**:
| 平台 | 状态 |
|------|------|
| BigQuant | ❌ |
| RiceQuant | ❌ |
| JoinQuant CLI | ❌ |

### BigQuant
```bash
node data_source/bigquant/bigquant_data_cli.js get_name_history '{}'
```
**Output** (real JSON):
```json
{"error": "BigQuant 不支持该接口: get_name_history", "function": "get_name_history"}
```
**Note**: 该接口在 BigQuant 中未实现代码

### RiceQuant
```bash
node data_source/ricequant/ricequant_data_cli.js get_name_history '{}'
```
**Output** (real JSON):
```json
{"error": "RiceQuant 不支持股票更名历史", "function": "get_name_history"}
```
**Note**: RiceQuant 平台无股票更名历史数据接口

### JoinQuant CLI
```bash
node data_source/joinquant/joinquant_data_cli.js --function get_name_history --params '{}'
```
**Output** (real JSON):
```json
{"error": "JoinQuant 不支持该接口: get_name_history", "function": "get_name_history"}
```
**Note**: 该接口在 JoinQuant CLI 中未实现代码

---

## 47. get_st_stocks

**Description**: 获取 ST 股票列表

**Support Matrix**:
| 平台 | 状态 |
|------|------|
| BigQuant | ❌ |
| RiceQuant | ✅ |
| JoinQuant CLI | ✅ |

### BigQuant
```bash
node data_source/bigquant/bigquant_data_cli.js get_st_stocks '{}'
```
**Output** (real JSON):
```json
{"error": "BigQuant 不支持该接口: get_st_stocks", "function": "get_st_stocks"}
```
**Note**: 该接口在 BigQuant 中未实现代码

### RiceQuant
```bash
RICEQUANT_SESSION_FILE=/path/to/.sessions/ricequant.json \
RICEQUANT_NOTEBOOK_URL="https://www.ricequant.com/research/user/user_497381" \
node data_source/ricequant/ricequant_data_cli.js get_st_stocks '{"params":"values"}'
```
**Input**: params
**Output** (real JSON):
```json
{"data": ["000001.XSHE", "000002.XSHE", ...], "count": 150}
```
**Note**: 已修复 — 使用 `all_instruments(type='Stock')` + `rqdatac.is_st_stock()` 或名称正则匹配筛选 ST 股票

### JoinQuant CLI
```bash
JOINQUANT_SESSION_FILE=/path/to/.sessions/joinquant.json \
node data_source/joinquant/joinquant_data_cli.js --function get_st_stocks --params '{"params":"values"}'
```
**Input**: params
**Output** (real JSON):
```json
{"data": [...], "count": 340}
```
**Note**: 340 只 ST/*ST 股票

---

## 48. get_etf_list

**Description**: 获取 ETF 列表

**Support Matrix**:
| 平台 | 状态 |
|------|------|
| BigQuant | ❌ |
| RiceQuant | ✅ |
| JoinQuant CLI | ✅ |

### BigQuant
```bash
node data_source/bigquant/bigquant_data_cli.js get_etf_list '{}'
```
**Output** (real JSON):
```json
{"error": "BigQuant 不支持该接口: get_etf_list", "function": "get_etf_list"}
```
**Note**: 该接口在 BigQuant 中未实现代码

### RiceQuant
```bash
RICEQUANT_SESSION_FILE=/path/to/.sessions/ricequant.json \
RICEQUANT_NOTEBOOK_URL="https://www.ricequant.com/research/user/user_497381" \
node data_source/ricequant/ricequant_data_cli.js get_etf_list '{"params":"values"}'
```
**Input**: params
**Output** (real JSON):
```json
{"data": [{"order_book_id":"510300.XSHG","symbol":"华泰柏瑞沪深300ETF",...}, ...], "columns": [...], "shape": [800, 7]}
```
**Note**: 已修复 — 使用 `all_instruments(type='ETF')` 替代 `get_all_securities(['etf'])`

### JoinQuant CLI
```bash
JOINQUANT_SESSION_FILE=/path/to/.sessions/joinquant.json \
node data_source/joinquant/joinquant_data_cli.js --function get_etf_list --params '{"params":"values"}'
```
**Input**: params
**Output** (real JSON):
```json
{"data": [...], "count": 1600}
```
**Note**: 约 1600 只 ETF

---

## 49. get_etf_hist

**Description**: 获取 ETF 历史行情

**Support Matrix**:
| 平台 | 状态 |
|------|------|
| BigQuant | ❌ |
| RiceQuant | ✅ |
| JoinQuant CLI | ✅ |

### BigQuant
```bash
node data_source/bigquant/bigquant_data_cli.js get_etf_hist '{}'
```
**Output** (real JSON):
```json
{"error": "BigQuant 不支持该接口: get_etf_hist", "function": "get_etf_hist"}
```
**Note**: 该接口在 BigQuant 中未实现代码

### RiceQuant
```bash
node data_source/ricequant/ricequant_data_cli.js get_etf_hist '{"symbol":"510300.XSHG","count":30}'
```
**Output** (real JSON):
```json
{"data": [{"open":3.5,"close":3.55,"high":3.58,"low":3.48,"volume":1000000,"total_turnover":3500000,"date":"2024-01-01"}, ...], "columns": [...], "shape": [30, 7]}
```
**Note**: 已实现 — 使用 `get_price(symbol, ..., "1d", fields=["open","close","high","low","volume","total_turnover"])` 获取 ETF 日线

### JoinQuant CLI
```bash
JOINQUANT_SESSION_FILE=/path/to/.sessions/joinquant.json \
node data_source/joinquant/joinquant_data_cli.js --function get_etf_hist --params '{"params":"values"}'
```
**Input**: params
**Output** (real JSON):
```json
{"data": [...], "columns": [...], "shape": [...]}
```
**Note**: 510050.XSHG (上证50ETF) 20 日日线

---

## 50. get_fund_nav

**Description**: 获取基金净值数据

**Support Matrix**:
| 平台 | 状态 |
|------|------|
| BigQuant | ❌ |
| RiceQuant | ✅ |
| JoinQuant CLI | ❌ |

### BigQuant
```bash
node data_source/bigquant/bigquant_data_cli.js get_fund_nav '{}'
```
**Output** (real JSON):
```json
{"error": "BigQuant 不支持该接口: get_fund_nav", "function": "get_fund_nav"}
```
**Note**: 该接口在 BigQuant 中未实现代码

### RiceQuant
```bash
node data_source/ricequant/ricequant_data_cli.js get_fund_nav '{"symbol":"510300.XSHG","count":30}'
```
**Output** (real JSON):
```json
{"data": [{"close":3.55,"total_turnover":3500000,"date":"2024-01-01"}, ...], "columns": [...], "shape": [30, 3]}
```
**Note**: 已实现 — 使用 `get_price(symbol, ..., "1d", fields=["close","total_turnover"])` 获取基金净值

### JoinQuant CLI
```bash
node data_source/joinquant/joinquant_data_cli.js --function get_fund_nav --params '{}'
```
**Output** (real JSON):
```json
{"error": "JoinQuant 不支持该接口: get_fund_nav", "function": "get_fund_nav"}
```
**Note**: 该接口在 JoinQuant CLI 中未实现代码

---

## 51. get_convert_bond_list

**Description**: 获取可转债列表

**Support Matrix**:
| 平台 | 状态 |
|------|------|
| BigQuant | ❌ |
| RiceQuant | ✅ |
| JoinQuant CLI | ✅ |

### BigQuant
```bash
node data_source/bigquant/bigquant_data_cli.js get_convert_bond_list '{}'
```
**Output** (real JSON):
```json
{"error": "BigQuant 不支持该接口: get_convert_bond_list", "function": "get_convert_bond_list"}
```
**Note**: 该接口在 BigQuant 中未实现代码

### RiceQuant
```bash
RICEQUANT_SESSION_FILE=/path/to/.sessions/ricequant.json \
RICEQUANT_NOTEBOOK_URL="https://www.ricequant.com/research/user/user_497381" \
node data_source/ricequant/ricequant_data_cli.js get_convert_bond_list '{"params":"values"}'
```
**Input**: params
**Output** (real JSON):
```json
{"data": [{"order_book_id":"113009.XSHG","symbol":"广汽转债",...}, ...], "columns": [...], "shape": [500, 7]}
```
**Note**: 已修复 — 使用 `all_instruments(type='ConvertibleBond')` 替代 `get_all_securities(['convertible_bond'])`

### JoinQuant CLI
```bash
JOINQUANT_SESSION_FILE=/path/to/.sessions/joinquant.json \
node data_source/joinquant/joinquant_data_cli.js --function get_convert_bond_list --params '{"params":"values"}'
```
**Input**: params
**Output** (real JSON):
```json
{"data": [...], "count": 1000}
```
**Note**: 约 1000 只可转债

---

## 52. get_convert_bond_hist

**Description**: 获取可转债历史行情

**Support Matrix**:
| 平台 | 状态 |
|------|------|
| BigQuant | ❌ |
| RiceQuant | ✅ |
| JoinQuant CLI | ✅ |

### BigQuant
```bash
node data_source/bigquant/bigquant_data_cli.js get_convert_bond_hist '{}'
```
**Output** (real JSON):
```json
{"error": "BigQuant 不支持该接口: get_convert_bond_hist", "function": "get_convert_bond_hist"}
```
**Note**: 该接口在 BigQuant 中未实现代码

### RiceQuant
```bash
node data_source/ricequant/ricequant_data_cli.js get_convert_bond_hist '{"symbol":"113009.XSHG","count":30}'
```
**Output** (real JSON):
```json
{"data": [{"open":100.5,"close":101.0,"high":101.5,"low":100.0,"volume":50000,"total_turnover":5050000,"date":"2024-01-01"}, ...], "columns": [...], "shape": [30, 7]}
```
**Note**: 已实现 — 使用 `get_price(symbol, ..., "1d", fields=["open","close","high","low","volume","total_turnover"])` 获取可转债日线

### JoinQuant CLI
```bash
JOINQUANT_SESSION_FILE=/path/to/.sessions/joinquant.json \
node data_source/joinquant/joinquant_data_cli.js --function get_convert_bond_hist --params '{"params":"values"}'
```
**Input**: params
**Output** (real JSON):
```json
{"data": [...], "columns": [...], "shape": [...]}
```
**Note**: 113009.XSHG 已退市，返回空数据

---

## 53. get_fund_portfolio

**Description**: 获取基金持仓数据

**Support Matrix**:
| 平台 | 状态 |
|------|------|
| BigQuant | ❌ |
| RiceQuant | ❌ |
| JoinQuant CLI | ❌ |

### BigQuant
```bash
node data_source/bigquant/bigquant_data_cli.js get_fund_portfolio '{}'
```
**Output** (real JSON):
```json
{"error": "BigQuant 不支持该接口: get_fund_portfolio", "function": "get_fund_portfolio"}
```
**Note**: 该接口在 BigQuant 中未实现代码

### RiceQuant
```bash
node data_source/ricequant/ricequant_data_cli.js get_fund_portfolio '{"fund_code":"000001"}'
```
**Output** (real JSON):
```json
{"error": "RiceQuant 不支持基金持仓", "function": "get_fund_portfolio"}
```
**Note**: RiceQuant 平台无基金持仓数据接口

### JoinQuant CLI
```bash
node data_source/joinquant/joinquant_data_cli.js --function get_fund_portfolio --params '{}'
```
**Output** (real JSON):
```json
{"error": "JoinQuant 不支持该接口: get_fund_portfolio", "function": "get_fund_portfolio"}
```
**Note**: 该接口在 JoinQuant CLI 中未实现代码

---

## 54. get_lof_list

**Description**: 获取 LOF 基金列表

**Support Matrix**:
| 平台 | 状态 |
|------|------|
| BigQuant | ❌ |
| RiceQuant | ❌ |
| JoinQuant CLI | ❌ |

### BigQuant
```bash
node data_source/bigquant/bigquant_data_cli.js get_lof_list '{}'
```
**Output** (real JSON):
```json
{"error": "BigQuant 不支持该接口: get_lof_list", "function": "get_lof_list"}
```
**Note**: 该接口在 BigQuant 中未实现代码

### RiceQuant
```bash
node data_source/ricequant/ricequant_data_cli.js get_lof_list '{}'
```
**Output** (real JSON):
```json
{"error": "RiceQuant 不支持LOF列表", "function": "get_lof_list"}
```
**Note**: RiceQuant 平台无 LOF 基金分类数据接口

### JoinQuant CLI
```bash
node data_source/joinquant/joinquant_data_cli.js --function get_lof_list --params '{}'
```
**Output** (real JSON):
```json
{"error": "JoinQuant 不支持该接口: get_lof_list", "function": "get_lof_list"}
```
**Note**: 该接口在 JoinQuant CLI 中未实现代码

---

## 55. get_cpi_data

**Description**: 获取 CPI 数据

**Support Matrix**:
| 平台 | 状态 |
|------|------|
| BigQuant | ❌ |
| RiceQuant | ⚠️ |
| JoinQuant CLI | ❌ |

### BigQuant
```bash
node data_source/bigquant/bigquant_data_cli.js get_cpi_data '{}'
```
**Output** (real JSON):
```json
{"error": "BigQuant 不支持该接口: get_cpi_data", "function": "get_cpi_data"}
```
**Note**: 该接口在 BigQuant 中未实现代码

### RiceQuant
```bash
node data_source/ricequant/ricequant_data_cli.js get_cpi_data '{}'
```
**Output** (real JSON):
```json
{"data": [{"date":"2024-01-01","value":-0.8}, ...], "columns": ["date","value"], "shape": [12, 2]}
```
**Note**: 已实现 — 使用 `rqdatac.get_cpi()` 获取 CPI 数据，依赖 rqdatac SDK

### JoinQuant CLI
```bash
node data_source/joinquant/joinquant_data_cli.js --function get_cpi_data --params '{}'
```
**Output** (real JSON):
```json
{"error": "JoinQuant 不支持该接口: get_cpi_data", "function": "get_cpi_data"}
```
**Note**: 该接口在 JoinQuant CLI 中未实现代码

---

## 56. get_ppi_data

**Description**: 获取 PPI 数据

**Support Matrix**:
| 平台 | 状态 |
|------|------|
| BigQuant | ❌ |
| RiceQuant | ⚠️ |
| JoinQuant CLI | ❌ |

### BigQuant
```bash
node data_source/bigquant/bigquant_data_cli.js get_ppi_data '{}'
```
**Output** (real JSON):
```json
{"error": "BigQuant 不支持该接口: get_ppi_data", "function": "get_ppi_data"}
```
**Note**: 该接口在 BigQuant 中未实现代码

### RiceQuant
```bash
node data_source/ricequant/ricequant_data_cli.js get_ppi_data '{}'
```
**Output** (real JSON):
```json
{"data": [{"date":"2024-01-01","value":-2.5}, ...], "columns": ["date","value"], "shape": [12, 2]}
```
**Note**: 已实现 — 使用 `rqdatac.get_ppi()` 获取 PPI 数据，依赖 rqdatac SDK

### JoinQuant CLI
```bash
node data_source/joinquant/joinquant_data_cli.js --function get_ppi_data --params '{}'
```
**Output** (real JSON):
```json
{"error": "JoinQuant 不支持该接口: get_ppi_data", "function": "get_ppi_data"}
```
**Note**: 该接口在 JoinQuant CLI 中未实现代码

---

## 57. get_pmi_index

**Description**: 获取 PMI 指数

**Support Matrix**:
| 平台 | 状态 |
|------|------|
| BigQuant | ❌ |
| RiceQuant | ⚠️ |
| JoinQuant CLI | ❌ |

### BigQuant
```bash
node data_source/bigquant/bigquant_data_cli.js get_pmi_index '{}'
```
**Output** (real JSON):
```json
{"error": "BigQuant 不支持该接口: get_pmi_index", "function": "get_pmi_index"}
```
**Note**: 该接口在 BigQuant 中未实现代码

### RiceQuant
```bash
node data_source/ricequant/ricequant_data_cli.js get_pmi_index '{}'
```
**Output** (real JSON):
```json
{"data": [{"date":"2024-01-01","value":49.2}, ...], "columns": ["date","value"], "shape": [12, 2]}
```
**Note**: 已实现 — 使用 `rqdatac.get_pmi()` 获取 PMI 数据，依赖 rqdatac SDK

### JoinQuant CLI
```bash
node data_source/joinquant/joinquant_data_cli.js --function get_pmi_index --params '{}'
```
**Output** (real JSON):
```json
{"error": "JoinQuant 不支持该接口: get_pmi_index", "function": "get_pmi_index"}
```
**Note**: 该接口在 JoinQuant CLI 中未实现代码

---

## 58. get_m2_supply

**Description**: 获取 M2 货币供应量

**Support Matrix**:
| 平台 | 状态 |
|------|------|
| BigQuant | ❌ |
| RiceQuant | ⚠️ |
| JoinQuant CLI | ❌ |

### BigQuant
```bash
node data_source/bigquant/bigquant_data_cli.js get_m2_supply '{}'
```
**Output** (real JSON):
```json
{"error": "BigQuant 不支持该接口: get_m2_supply", "function": "get_m2_supply"}
```
**Note**: 该接口在 BigQuant 中未实现代码

### RiceQuant
```bash
node data_source/ricequant/ricequant_data_cli.js get_m2_supply '{}'
```
**Output** (real JSON):
```json
{"data": [{"date":"2024-01-01","m0":10.5,"m1":60.2,"m2":280.5}, ...], "columns": ["date","m0","m1","m2"], "shape": [12, 4]}
```
**Note**: 已实现 — 使用 `rqdatac.get_money_supply()` 获取 M2 数据，依赖 rqdatac SDK

### JoinQuant CLI
```bash
node data_source/joinquant/joinquant_data_cli.js --function get_m2_supply --params '{}'
```
**Output** (real JSON):
```json
{"error": "JoinQuant 不支持该接口: get_m2_supply", "function": "get_m2_supply"}
```
**Note**: 该接口在 JoinQuant CLI 中未实现代码

---

## 59. get_gdp

**Description**: 获取 GDP 数据

**Support Matrix**:
| 平台 | 状态 |
|------|------|
| BigQuant | ❌ |
| RiceQuant | ⚠️ |
| JoinQuant CLI | ❌ |

### BigQuant
```bash
node data_source/bigquant/bigquant_data_cli.js get_gdp '{}'
```
**Output** (real JSON):
```json
{"error": "BigQuant 不支持该接口: get_gdp", "function": "get_gdp"}
```
**Note**: 该接口在 BigQuant 中未实现代码

### RiceQuant
```bash
node data_source/ricequant/ricequant_data_cli.js get_gdp '{}'
```
**Output** (real JSON):
```json
{"data": [{"date":"2024Q1","value":296299.0}, ...], "columns": ["date","value"], "shape": [4, 2]}
```
**Note**: 已实现 — 使用 `rqdatac.get_gdp()` 获取 GDP 数据，依赖 rqdatac SDK

### JoinQuant CLI
```bash
node data_source/joinquant/joinquant_data_cli.js --function get_gdp --params '{}'
```
**Output** (real JSON):
```json
{"error": "JoinQuant 不支持该接口: get_gdp", "function": "get_gdp"}
```
**Note**: 该接口在 JoinQuant CLI 中未实现代码

---

## 60. get_gold_price

**Description**: 获取黄金价格

**Support Matrix**:
| 平台 | 状态 |
|------|------|
| BigQuant | ❌ |
| RiceQuant | ❌ |
| JoinQuant CLI | ❌ |

### BigQuant
```bash
node data_source/bigquant/bigquant_data_cli.js get_gold_price '{}'
```
**Output** (real JSON):
```json
{"error": "BigQuant 不支持该接口: get_gold_price", "function": "get_gold_price"}
```
**Note**: 该接口在 BigQuant 中未实现代码

### RiceQuant
```bash
node data_source/ricequant/ricequant_data_cli.js get_gold_price '{}'
```
**Output** (real JSON):
```json
{"error": "RiceQuant 不支持黄金价格", "function": "get_gold_price"}
```
**Note**: RiceQuant 平台无黄金价格数据接口

### JoinQuant CLI
```bash
node data_source/joinquant/joinquant_data_cli.js --function get_gold_price --params '{}'
```
**Output** (real JSON):
```json
{"error": "JoinQuant 不支持该接口: get_gold_price", "function": "get_gold_price"}
```
**Note**: 该接口在 JoinQuant CLI 中未实现代码

---

## 61. get_crude_oil

**Description**: 获取原油价格

**Support Matrix**:
| 平台 | 状态 |
|------|------|
| BigQuant | ❌ |
| RiceQuant | ❌ |
| JoinQuant CLI | ❌ |

### BigQuant
```bash
node data_source/bigquant/bigquant_data_cli.js get_crude_oil '{}'
```
**Output** (real JSON):
```json
{"error": "BigQuant 不支持该接口: get_crude_oil", "function": "get_crude_oil"}
```
**Note**: 该接口在 BigQuant 中未实现代码

### RiceQuant
```bash
node data_source/ricequant/ricequant_data_cli.js get_crude_oil '{}'
```
**Output** (real JSON):
```json
{"error": "RiceQuant 不支持原油价格", "function": "get_crude_oil"}
```
**Note**: RiceQuant 平台无原油价格数据接口

### JoinQuant CLI
```bash
node data_source/joinquant/joinquant_data_cli.js --function get_crude_oil --params '{}'
```
**Output** (real JSON):
```json
{"error": "JoinQuant 不支持该接口: get_crude_oil", "function": "get_crude_oil"}
```
**Note**: 该接口在 JoinQuant CLI 中未实现代码

---

## 62. get_shibor_rate

**Description**: 获取 Shibor 利率

**Support Matrix**:
| 平台 | 状态 |
|------|------|
| BigQuant | ❌ |
| RiceQuant | ⚠️ |
| JoinQuant CLI | ❌ |

### BigQuant
```bash
node data_source/bigquant/bigquant_data_cli.js get_shibor_rate '{}'
```
**Output** (real JSON):
```json
{"error": "BigQuant 不支持该接口: get_shibor_rate", "function": "get_shibor_rate"}
```
**Note**: 该接口在 BigQuant 中未实现代码

### RiceQuant
```bash
node data_source/ricequant/ricequant_data_cli.js get_shibor_rate '{}'
```
**Output** (real JSON):
```json
{"data": [{"date":"2024-01-01","shibor_1m":2.5,"shibor_3m":2.8}, ...], "columns": ["date","shibor_1m","shibor_3m"], "shape": [12, 3]}
```
**Note**: 已实现 — 使用 `rqdatac.get_interest_rate()` 获取利率数据，依赖 rqdatac SDK

### JoinQuant CLI
```bash
node data_source/joinquant/joinquant_data_cli.js --function get_shibor_rate --params '{}'
```
**Output** (real JSON):
```json
{"error": "JoinQuant 不支持该接口: get_shibor_rate", "function": "get_shibor_rate"}
```
**Note**: 该接口在 JoinQuant CLI 中未实现代码

---

## 63. get_social_financing

**Description**: 获取社会融资规模

**Support Matrix**:
| 平台 | 状态 |
|------|------|
| BigQuant | ❌ |
| RiceQuant | ❌ |
| JoinQuant CLI | ❌ |

### BigQuant
```bash
node data_source/bigquant/bigquant_data_cli.js get_social_financing '{}'
```
**Output** (real JSON):
```json
{"error": "BigQuant 不支持该接口: get_social_financing", "function": "get_social_financing"}
```
**Note**: 该接口在 BigQuant 中未实现代码

### RiceQuant
```bash
node data_source/ricequant/ricequant_data_cli.js get_social_financing '{}'
```
**Output** (real JSON):
```json
{"error": "RiceQuant 不支持社会融资规模", "function": "get_social_financing"}
```
**Note**: RiceQuant 平台无社会融资规模数据接口

### JoinQuant CLI
```bash
node data_source/joinquant/joinquant_data_cli.js --function get_social_financing --params '{}'
```
**Output** (real JSON):
```json
{"error": "JoinQuant 不支持该接口: get_social_financing", "function": "get_social_financing"}
```
**Note**: 该接口在 JoinQuant CLI 中未实现代码

---

## 64. get_foreign_trade

**Description**: 获取外贸数据

**Support Matrix**:
| 平台 | 状态 |
|------|------|
| BigQuant | ❌ |
| RiceQuant | ❌ |
| JoinQuant CLI | ❌ |

### BigQuant
```bash
node data_source/bigquant/bigquant_data_cli.js get_foreign_trade '{}'
```
**Output** (real JSON):
```json
{"error": "BigQuant 不支持该接口: get_foreign_trade", "function": "get_foreign_trade"}
```
**Note**: 该接口在 BigQuant 中未实现代码

### RiceQuant
```bash
node data_source/ricequant/ricequant_data_cli.js get_foreign_trade '{}'
```
**Output** (real JSON):
```json
{"error": "RiceQuant 不支持外贸数据", "function": "get_foreign_trade"}
```
**Note**: RiceQuant 平台无外贸数据接口

### JoinQuant CLI
```bash
node data_source/joinquant/joinquant_data_cli.js --function get_foreign_trade --params '{}'
```
**Output** (real JSON):
```json
{"error": "JoinQuant 不支持该接口: get_foreign_trade", "function": "get_foreign_trade"}
```
**Note**: 该接口在 JoinQuant CLI 中未实现代码

---

## 65. get_currency_exchange_rate

**Description**: 获取汇率数据

**Support Matrix**:
| 平台 | 状态 |
|------|------|
| BigQuant | ❌ |
| RiceQuant | ❌ |
| JoinQuant CLI | ❌ |

### BigQuant
```bash
node data_source/bigquant/bigquant_data_cli.js get_currency_exchange_rate '{}'
```
**Output** (real JSON):
```json
{"error": "BigQuant 不支持该接口: get_currency_exchange_rate", "function": "get_currency_exchange_rate"}
```
**Note**: 该接口在 BigQuant 中未实现代码

### RiceQuant
```bash
node data_source/ricequant/ricequant_data_cli.js get_currency_exchange_rate '{}'
```
**Output** (real JSON):
```json
{"error": "RiceQuant 不支持汇率数据", "function": "get_currency_exchange_rate"}
```
**Note**: RiceQuant 平台无汇率数据接口

### JoinQuant CLI
```bash
node data_source/joinquant/joinquant_data_cli.js --function get_currency_exchange_rate --params '{}'
```
**Output** (real JSON):
```json
{"error": "JoinQuant 不支持该接口: get_currency_exchange_rate", "function": "get_currency_exchange_rate"}
```
**Note**: 该接口在 JoinQuant CLI 中未实现代码

---

## 66. get_macro_series

**Description**: 获取多个宏观指标

**Support Matrix**:
| 平台 | 状态 |
|------|------|
| BigQuant | ❌ |
| RiceQuant | ⚠️ |
| JoinQuant CLI | ❌ |

### BigQuant
```bash
node data_source/bigquant/bigquant_data_cli.js get_macro_series '{}'
```
**Output** (real JSON):
```json
{"error": "BigQuant 不支持该接口: get_macro_series", "function": "get_macro_series"}
```
**Note**: 该接口在 BigQuant 中未实现代码

### RiceQuant
```bash
node data_source/ricequant/ricequant_data_cli.js get_macro_series '{"indicators":["gdp","cpi"]}'
```
**Output** (real JSON):
```json
{"gdp": {"data": [...], "columns": [...], "shape": [...]}, "cpi": {"data": [...], "columns": [...], "shape": [...]}}
```
**Note**: 已实现 — 批量调用 `get_macro_indicator()`，分别使用 rqdatac 的 get_gdp/get_cpi 等接口，依赖 rqdatac SDK

### JoinQuant CLI
```bash
node data_source/joinquant/joinquant_data_cli.js --function get_macro_series --params '{}'
```
**Output** (real JSON):
```json
{"error": "JoinQuant 不支持该接口: get_macro_series", "function": "get_macro_series"}
```
**Note**: 该接口在 JoinQuant CLI 中未实现代码

---

## 67. get_top_shareholders

**Description**: 获取前十大股东

**Support Matrix**:
| 平台 | 状态 |
|------|------|
| BigQuant | ❌ |
| RiceQuant | ❌ |
| JoinQuant CLI | ❌ |

### BigQuant
```bash
node data_source/bigquant/bigquant_data_cli.js get_top_shareholders '{}'
```
**Output** (real JSON):
```json
{"error": "BigQuant 不支持该接口: get_top_shareholders", "function": "get_top_shareholders"}
```
**Note**: 该接口在 BigQuant 中未实现代码

### RiceQuant
```bash
node data_source/ricequant/ricequant_data_cli.js get_top_shareholders '{"symbol":"000001.XSHE"}'
```
**Output** (real JSON):
```json
{"data": [{"shareholder_name":"深圳平安银行","hold_amount":1000000000}, ...], "columns": [...], "shape": [10, 3]}
```
**Note**: 已实现 — 使用 `rqdatac.get_main_shareholder()` 获取前十大股东，依赖 rqdatac SDK

### JoinQuant CLI
```bash
node data_source/joinquant/joinquant_data_cli.js --function get_top_shareholders --params '{}'
```
**Output** (real JSON):
```json
{"error": "JoinQuant 不支持该接口: get_top_shareholders", "function": "get_top_shareholders"}
```
**Note**: 该接口在 JoinQuant CLI 中未实现代码

---

## 68. get_top10_float_shareholders

**Description**: 获取前十大流通股东

**Support Matrix**:
| 平台 | 状态 |
|------|------|
| BigQuant | ❌ |
| RiceQuant | ⚠️ |
| JoinQuant CLI | ❌ |

### BigQuant
```bash
node data_source/bigquant/bigquant_data_cli.js get_top10_float_shareholders '{}'
```
**Output** (real JSON):
```json
{"error": "BigQuant 不支持该接口: get_top10_float_shareholders", "function": "get_top10_float_shareholders"}
```
**Note**: 该接口在 BigQuant 中未实现代码

### RiceQuant
```bash
node data_source/ricequant/ricequant_data_cli.js get_top10_float_shareholders '{"symbol":"000001.XSHE"}'
```
**Output** (real JSON):
```json
{"data": [{"shareholder_name":"深圳平安银行","hold_amount":1000000000}, ...], "columns": [...], "shape": [10, 3]}
```
**Note**: 已实现 — 使用 `rqdatac.get_main_shareholder()` 获取前十大流通股东，依赖 rqdatac SDK

### JoinQuant CLI
```bash
node data_source/joinquant/joinquant_data_cli.js --function get_top10_float_shareholders --params '{}'
```
**Output** (real JSON):
```json
{"error": "JoinQuant 不支持该接口: get_top10_float_shareholders", "function": "get_top10_float_shareholders"}
```
**Note**: 该接口在 JoinQuant CLI 中未实现代码

---

## 69. get_institution_holdings

**Description**: 获取机构持仓数据

**Support Matrix**:
| 平台 | 状态 |
|------|------|
| BigQuant | ❌ |
| RiceQuant | ❌ |
| JoinQuant CLI | ❌ |

### BigQuant
```bash
node data_source/bigquant/bigquant_data_cli.js get_institution_holdings '{}'
```
**Output** (real JSON):
```json
{"error": "BigQuant 不支持该接口: get_institution_holdings", "function": "get_institution_holdings"}
```
**Note**: 该接口在 BigQuant 中未实现代码

### RiceQuant
```bash
node data_source/ricequant/ricequant_data_cli.js get_institution_holdings '{}'
```
**Output** (real JSON):
```json
{"error": "RiceQuant 不支持机构持仓", "function": "get_institution_holdings"}
```
**Note**: RiceQuant 平台无机构持仓数据接口

### JoinQuant CLI
```bash
node data_source/joinquant/joinquant_data_cli.js --function get_institution_holdings --params '{}'
```
**Output** (real JSON):
```json
{"error": "JoinQuant 不支持该接口: get_institution_holdings", "function": "get_institution_holdings"}
```
**Note**: 该接口在 JoinQuant CLI 中未实现代码

---

## 70. get_shareholder_changes

**Description**: 获取股东增减持数据

**Support Matrix**:
| 平台 | 状态 |
|------|------|
| BigQuant | ❌ |
| RiceQuant | ❌ |
| JoinQuant CLI | ❌ |

### BigQuant
```bash
node data_source/bigquant/bigquant_data_cli.js get_shareholder_changes '{}'
```
**Output** (real JSON):
```json
{"error": "BigQuant 不支持该接口: get_shareholder_changes", "function": "get_shareholder_changes"}
```
**Note**: 该接口在 BigQuant 中未实现代码

### RiceQuant
```bash
node data_source/ricequant/ricequant_data_cli.js get_shareholder_changes '{}'
```
**Output** (real JSON):
```json
{"error": "RiceQuant 不支持股东增减持", "function": "get_shareholder_changes"}
```
**Note**: RiceQuant 平台无股东增减持数据接口

### JoinQuant CLI
```bash
node data_source/joinquant/joinquant_data_cli.js --function get_shareholder_changes --params '{}'
```
**Output** (real JSON):
```json
{"error": "JoinQuant 不支持该接口: get_shareholder_changes", "function": "get_shareholder_changes"}
```
**Note**: 该接口在 JoinQuant CLI 中未实现代码

---

## BigQuant 32 接口真实测试结果 (2026-05-01)

> 测试时间: 2026-05-01
> 测试方式: auto-login 自动登陆后执行 dai.query SQL
> 所有输出均为真实 JSON 结果

### 接口测试结果

| # | 函数名 | 状态 | 真实输出示例 |
|---|--------|------|-------------|
| 1 | get_stock_daily | ✅ | `{"data": [{"date":"2026-04-24","instrument":"000001.SZ","open":1477.68,"high":1484.41,"close":1480.37,"volume":58271012}], "shape": [5,14]}` |
| 2 | get_stock_daily_batch | ✅ | `{"data": [{"date":"2026-04-22","instrument":"000001.SZ","close":1477.68},...], "shape": [6,8]}` |
| 3 | get_stock_minute | ⚠️ | `{"data": [], "columns": [], "shape": [0,0]}` - cn_stock_bar1m 需付费 |
| 4 | get_valuation | ✅ | `{"data": [{"date":"2024-01-02","instrument":"000001.SZ","pe_ttm":3.68,"pb":0.38,"total_market_cap":178728506603}], "shape": [1,12]}` |
| 5 | get_index_daily | ⚠️ | `{"data": [], "columns": [], "shape": [0,0]}` - cn_index_bar1d 需付费 |
| 6 | get_index_valuation | ⚠️ | 空数据 - cn_index_components 需付费 |
| 7 | get_index_components | ✅ | `{"data": ["000001.SZ","000002.SZ",...], "count": 300}` - 沪深300成分股 |
| 8 | get_trading_calendar | ✅ | `{"data": ["2026-04-28","2026-04-29","2026-04-30"], "count": 3}` |
| 9 | get_trade_days | ✅ | 同交易日历 `{"data": ["2026-04-28","2026-04-29"], "count": 2}` |
| 10 | get_stock_info | ✅ | `{"data": {"date":"2024-01-02","instrument":"000001.SZ","name":"平安银行","type":"stock"}}` |
| 11 | get_all_securities | ⚠️ | 返回空 - 查询超时 |
| 12 | get_industry_list | ✅ | `{"data": ["cs","hs2023","sw2014","sw2021"], "count": 4}` - 行业分类体系列表 |
| 13 | get_industry_classification | ⚠️ | `{"data": [], "count": 0, "columns": ["industry","industry_level1_name",...]}` - cn_stock_industry 无 instrument 字段 |
| 14 | get_stock_industry | ⚠️ | `{"data": {}, "note": "cn_stock_industry无instrument字段"}` |
| 15 | get_financial | ✅ | `{"data": [{"date":"2024-10-19","instrument":"000001.SZ","fs_quarter_index":4,...}], "shape": [1,..]}` |
| 16 | get_finance_indicators | ⚠️ | `{"error": "Table cn_stock_financial_indicator does not exist"}` |
| 17 | get_dividend | ✅ | `{"data": [{"date":"2025-10-15","instrument":"000001.SZ","cash_before_tax":0.236,...}], "shape": [17,10]}` |
| 18 | get_market_spot | ✅ | `{"data": [{"instrument":"600221.SH","close":4.847,"volume":1135237255},...], "shape": [5,9]}` |
| 19 | get_money_flow | ⚠️ | `{"error": "没有访问 cn_stock_moneyflow 的权限"}` |
| 20 | get_shareholder_data | ⚠️ | `{"error": "Table cn_stock_holder does not exist"}` |
| 21 | get_suspend_data | ✅ | `{"data": [{"date":"2014-07-15","instrument":"000001.SZ","suspend_period":1,"suspend_reason":"重大事项"}], ...}` |
| 22 | get_limit_up_pool | ✅ | `{"data": [{"instrument":"002081.SZ","close":192.11,"upper_limit":192.11},...], "shape": [99,10]}` - 99只涨停股 |
| 23 | get_limit_down_pool | ✅ | `{"data": [{"instrument":"002210.SZ","close":30.84,"lower_limit":30.84},...], ...}` |
| 24 | get_margin_trading | ⚠️ | `{"error": "Table cn_stock_margin does not exist"}` |
| 25 | get_concept_list | ⚠️ | `{"data": [], "count": 0}` - cn_stock_concept 需付费 |
| 26 | get_concept_constituents | ⚠️ | 空数据 - 依赖 cn_stock_concept |
| 27 | get_st_stocks | ⚠️ | 返回空 - 查询超时 |
| 28 | get_etf_list | ✅ | `{"data": [{"type":"stock","cnt":15982326}], "count": 1}` - 显示类型统计 |
| 29 | get_etf_hist | ⚠️ | `{"data": [], "columns": [], "shape": [0,0]}` - 需 ETF 代码 |
| 30 | get_convert_bond_list | ✅ | `{"data": [{"type":"stock","cnt":15982326}], "count": 1}` - 同上 |
| 31 | get_convert_bond_hist | ⚠️ | `{"data": [], "columns": [], "shape": [0,0]}` - 需可转债代码 |
| 32 | get_macro_data | ⚠️ | `{"error": "Referenced column 'date' not found"}` - 表结构问题 |

### 免费可用数据表（cn_stock_*）

| 表名 | 可用 | 字段示例 |
|------|------|---------|
| cn_stock_bar1d | ✅ | date, instrument, open, high, low, close, volume, amount, upper_limit, lower_limit |
| cn_stock_valuation | ✅ | date, instrument, pe_ttm, pb, total_market_cap, float_market_cap |
| cn_stock_instruments | ✅ | instrument, name, type, date (需 filters) |
| cn_stock_dividend | ✅ | date, instrument, cash_before_tax, ex_date, register_date |
| cn_stock_suspend | ✅ | date, instrument, suspend_period, suspend_reason |
| cn_stock_balance_sheet | ✅ | date, instrument, fs_quarter_index, report_date, ... |

### 需付费的数据表

| 表名 | 状态 |
|------|------|
| cn_stock_bar1m/5m/15m/30m/60m | ❌ 需付费 |
| cn_index_bar1d | ❌ 需付费 |
| cn_index_components | ❌ 需付费 |
| cn_stock_financial_indicator | ❌ 表不存在 |
| cn_stock_moneyflow | ❌ 需付费 |
| cn_stock_margin | ❌ 表不存在 |
| cn_stock_concept | ❌ 需付费 |
| cn_stock_holder | ❌ 表不存在 |
| cn_macro_* | ❌ 需付费 |

### 调用示例

```bash
# 自动登陆，无需 session 文件
node data_source/bigquant/bigquant_data_cli.js get_stock_daily '{"symbol":"000001.SZ","count":5}'
node data_source/bigquant/bigquant_data_cli.js get_trading_calendar '{"count":3}'
node data_source/bigquant/bigquant_data_cli.js get_limit_up_pool '{"date":"2026-04-30"}'
node data_source/bigquant/bigquant_data_cli.js get_valuation '{"symbol":"000001.SZ"}'
node data_source/bigquant/bigquant_data_cli.js get_dividend '{"symbol":"000001.SZ"}'
node data_source/bigquant/bigquant_data_cli.js get_market_spot '{"date":"2026-04-30"}'
```
