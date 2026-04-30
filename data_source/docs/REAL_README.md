# 数据源 CLI 接口文档 (REAL)

本文档记录 BigQuant、RiceQuant、JoinQuant CLI 三个数据源共 68 个接口的**真实测试结果**。

> **标记说明**:
> - `接口实现但未经过测试验证` = 代码已实现、CLI 可调用，但本次未运行获取真实输出
> - 精确 JSON = 实际测试得到的真实返回数据

---

## 测试环境

```bash
# Session 文件路径
BIGQUANT_SESSION_FILE=/Users/fengzhi/Downloads/git/webcli/node_api/.sessions/bigquant.json
RICEQUANT_SESSION_FILE=/Users/fengzhi/Downloads/git/webcli/node_api/.sessions/ricequant.json
RICEQUANT_NOTEBOOK_URL="https://www.ricequant.com/research/user/user_497381"
JOINQUANT_SESSION_FILE=/Users/fengzhi/Downloads/git/webcli/node_api/.sessions/joinquant.json
```

---


## 1. get_stock_daily

**Description**: 获取单只股票的日线行情数据

### BigQuant
**Supported**: YES
```bash
BIGQUANT_SESSION_FILE=/Users/fengzhi/Downloads/git/webcli/node_api/.sessions/bigquant.json node /Users/fengzhi/Downloads/git/webcli/data_source/bigquant/bigquant_data_cli.js get_stock_daily '{"symbol":"000001.XSHE"}'
```
**Output**: {"data": [], "columns": [], "shape": [0, 0]}

### RiceQuant
**Supported**: YES
```bash
RICEQUANT_SESSION_FILE=/Users/fengzhi/Downloads/git/webcli/node_api/.sessions/ricequant.json RICEQUANT_NOTEBOOK_URL="https://www.ricequant.com/research/user/user_497381" node /Users/fengzhi/Downloads/git/webcli/data_source/ricequant/ricequant_data_cli.js get_stock_daily '{"symbol":"000001.XSHE"}'
```
**Output**: 接口实现但未经过测试验证

### JoinQuant CLI
**Supported**: YES
```bash
JOINQUANT_SESSION_FILE=/Users/fengzhi/Downloads/git/webcli/node_api/.sessions/joinquant.json node /Users/fengzhi/Downloads/git/webcli/data_source/joinquant/joinquant_data_cli.js --function get_stock_daily --params '{"symbol":"000001.XSHE"}'
```
**Output**: 5 rows with columns: [open, close, high, low, volume, money, high_limit, low_limit, avg, pre_close, paused]; sample: open=7.92, close=7.94 for 2015-12-25

---
## 2. get_stock_minute

**Description**: 获取股票分钟级行情数据

### BigQuant
**Supported**: NO
```bash
# Not supported by BigQuant
```
**Output**: `{"error": "BigQuant 不支持该接口: get_stock_minute", "function": "get_stock_minute"}`

### RiceQuant
**Supported**: NO
```bash
# Not supported by RiceQuant
```
**Output**: `{"error": "RiceQuant 不支持该接口: get_stock_minute", "function": "get_stock_minute"}`

### JoinQuant CLI
**Supported**: YES
```bash
JOINQUANT_SESSION_FILE=/Users/fengzhi/Downloads/git/webcli/node_api/.sessions/joinquant.json node /Users/fengzhi/Downloads/git/webcli/data_source/joinquant/joinquant_data_cli.js --function get_stock_minute --params '{"symbol":"000001.XSHE"}'
```
**Output**: 接口实现但未经过测试验证

---
## 3. get_call_auction

**Description**: 获取集合竞价数据

### BigQuant
**Supported**: NO
```bash
# Not supported by BigQuant
```
**Output**: `{"error": "BigQuant 不支持该接口: get_call_auction", "function": "get_call_auction"}`

### RiceQuant
**Supported**: NO
```bash
# Not supported by RiceQuant
```
**Output**: `{"error": "RiceQuant 不支持该接口: get_call_auction", "function": "get_call_auction"}`

### JoinQuant CLI
**Supported**: YES
```bash
JOINQUANT_SESSION_FILE=/Users/fengzhi/Downloads/git/webcli/node_api/.sessions/joinquant.json node /Users/fengzhi/Downloads/git/webcli/data_source/joinquant/joinquant_data_cli.js --function get_call_auction --params '{"symbol":"000001.XSHE"}'
```
**Output**: 接口实现但未经过测试验证

---
## 4. get_valuation

**Description**: 获取单只股票的估值数据

### BigQuant
**Supported**: YES
```bash
BIGQUANT_SESSION_FILE=/Users/fengzhi/Downloads/git/webcli/node_api/.sessions/bigquant.json node /Users/fengzhi/Downloads/git/webcli/data_source/bigquant/bigquant_data_cli.js get_valuation '{"symbol":"000001.XSHE"}'
```
**Output**: {"data": [], "columns": [], "shape": [0, 0]}

### RiceQuant
**Supported**: YES
```bash
RICEQUANT_SESSION_FILE=/Users/fengzhi/Downloads/git/webcli/node_api/.sessions/ricequant.json RICEQUANT_NOTEBOOK_URL="https://www.ricequant.com/research/user/user_497381" node /Users/fengzhi/Downloads/git/webcli/data_source/ricequant/ricequant_data_cli.js get_valuation '{"symbol":"000001.XSHE"}'
```
**Output**: 接口实现但未经过测试验证

### JoinQuant CLI
**Supported**: YES
```bash
JOINQUANT_SESSION_FILE=/Users/fengzhi/Downloads/git/webcli/node_api/.sessions/joinquant.json node /Users/fengzhi/Downloads/git/webcli/data_source/joinquant/joinquant_data_cli.js --function get_valuation --params '{"symbol":"000001.XSHE"}'
```
**Output**: 接口实现但未经过测试验证

---
## 5. get_index_valuation

**Description**: 获取指数的估值数据

### BigQuant
**Supported**: YES
```bash
BIGQUANT_SESSION_FILE=/Users/fengzhi/Downloads/git/webcli/node_api/.sessions/bigquant.json node /Users/fengzhi/Downloads/git/webcli/data_source/bigquant/bigquant_data_cli.js get_index_valuation '{"symbol":"000001.XSHE"}'
```
**Output**: 接口实现但未经过测试验证

### RiceQuant
**Supported**: NO
```bash
# Not supported by RiceQuant
```
**Output**: `{"error": "RiceQuant 不支持该接口: index_valuation", "function": "get_index_valuation"}`

### JoinQuant CLI
**Supported**: YES
```bash
JOINQUANT_SESSION_FILE=/Users/fengzhi/Downloads/git/webcli/node_api/.sessions/joinquant.json node /Users/fengzhi/Downloads/git/webcli/data_source/joinquant/joinquant_data_cli.js --function get_index_valuation --params '{"symbol":"000001.XSHE"}'
```
**Output**: 接口实现但未经过测试验证

---
## 6. get_financial

**Description**: 获取财务报表数据

### BigQuant
**Supported**: NO
```bash
# Not supported by BigQuant
```
**Output**: `{"error": "BigQuant 不支持该接口: get_financial", "function": "get_financial"}`

### RiceQuant
**Supported**: YES
```bash
RICEQUANT_SESSION_FILE=/Users/fengzhi/Downloads/git/webcli/node_api/.sessions/ricequant.json RICEQUANT_NOTEBOOK_URL="https://www.ricequant.com/research/user/user_497381" node /Users/fengzhi/Downloads/git/webcli/data_source/ricequant/ricequant_data_cli.js get_financial '{"symbol":"000001.XSHE"}'
```
**Output**: 接口实现但未经过测试验证

### JoinQuant CLI
**Supported**: YES
```bash
JOINQUANT_SESSION_FILE=/Users/fengzhi/Downloads/git/webcli/node_api/.sessions/joinquant.json node /Users/fengzhi/Downloads/git/webcli/data_source/joinquant/joinquant_data_cli.js --function get_financial --params '{"symbol":"000001.XSHE"}'
```
**Output**: 接口实现但未经过测试验证

---
## 7. get_finance_indicators

**Description**: 获取财务指标数据

### BigQuant
**Supported**: NO
```bash
# Not supported by BigQuant
```
**Output**: `{"error": "BigQuant 不支持该接口: get_finance_indicators", "function": "get_finance_indicators"}`

### RiceQuant
**Supported**: YES
```bash
RICEQUANT_SESSION_FILE=/Users/fengzhi/Downloads/git/webcli/node_api/.sessions/ricequant.json RICEQUANT_NOTEBOOK_URL="https://www.ricequant.com/research/user/user_497381" node /Users/fengzhi/Downloads/git/webcli/data_source/ricequant/ricequant_data_cli.js get_finance_indicators '{"symbol":"000001.XSHE"}'
```
**Output**: 接口实现但未经过测试验证

### JoinQuant CLI
**Supported**: YES
```bash
JOINQUANT_SESSION_FILE=/Users/fengzhi/Downloads/git/webcli/node_api/.sessions/joinquant.json node /Users/fengzhi/Downloads/git/webcli/data_source/joinquant/joinquant_data_cli.js --function get_finance_indicators --params '{"symbol":"000001.XSHE"}'
```
**Output**: 接口实现但未经过测试验证

---
## 8. get_dividend

**Description**: 获取分红送转数据

### BigQuant
**Supported**: NO
```bash
# Not supported by BigQuant
```
**Output**: `{"error": "BigQuant 不支持该接口: get_dividend", "function": "get_dividend"}`

### RiceQuant
**Supported**: NO
```bash
# Not supported by RiceQuant
```
**Output**: `{"error": "RiceQuant 不支持该接口: dividend", "function": "get_dividend"}`

### JoinQuant CLI
**Supported**: YES
```bash
JOINQUANT_SESSION_FILE=/Users/fengzhi/Downloads/git/webcli/node_api/.sessions/joinquant.json node /Users/fengzhi/Downloads/git/webcli/data_source/joinquant/joinquant_data_cli.js --function get_dividend --params '{"symbol":"000001.XSHE"}'
```
**Output**: 接口实现但未经过测试验证

---
## 9. get_index_daily

**Description**: 获取指数日线行情数据

### BigQuant
**Supported**: YES
```bash
BIGQUANT_SESSION_FILE=/Users/fengzhi/Downloads/git/webcli/node_api/.sessions/bigquant.json node /Users/fengzhi/Downloads/git/webcli/data_source/bigquant/bigquant_data_cli.js get_index_daily '{"symbol":"000001.XSHE"}'
```
**Output**: {"data": [], "columns": [], "shape": [0, 0]}

### RiceQuant
**Supported**: YES
```bash
RICEQUANT_SESSION_FILE=/Users/fengzhi/Downloads/git/webcli/node_api/.sessions/ricequant.json RICEQUANT_NOTEBOOK_URL="https://www.ricequant.com/research/user/user_497381" node /Users/fengzhi/Downloads/git/webcli/data_source/ricequant/ricequant_data_cli.js get_index_daily '{"symbol":"000001.XSHE"}'
```
**Output**: 接口实现但未经过测试验证

### JoinQuant CLI
**Supported**: YES
```bash
JOINQUANT_SESSION_FILE=/Users/fengzhi/Downloads/git/webcli/node_api/.sessions/joinquant.json node /Users/fengzhi/Downloads/git/webcli/data_source/joinquant/joinquant_data_cli.js --function get_index_daily --params '{"symbol":"000001.XSHE"}'
```
**Output**: 接口实现但未经过测试验证

---
## 10. get_index_components

**Description**: 获取指数成分股列表

### BigQuant
**Supported**: YES
```bash
BIGQUANT_SESSION_FILE=/Users/fengzhi/Downloads/git/webcli/node_api/.sessions/bigquant.json node /Users/fengzhi/Downloads/git/webcli/data_source/bigquant/bigquant_data_cli.js get_index_components '{"symbol":"000001.XSHE"}'
```
**Output**: `{"data": ["000001.SZ", "000002.SZ", ...], "count": 5806}`

### RiceQuant
**Supported**: YES
```bash
RICEQUANT_SESSION_FILE=/Users/fengzhi/Downloads/git/webcli/node_api/.sessions/ricequant.json RICEQUANT_NOTEBOOK_URL="https://www.ricequant.com/research/user/user_497381" node /Users/fengzhi/Downloads/git/webcli/data_source/ricequant/ricequant_data_cli.js get_index_components '{"symbol":"000001.XSHE"}'
```
**Output**: `{"data": ["688012.XSHG", ...], "count": 300}`

### JoinQuant CLI
**Supported**: YES
```bash
JOINQUANT_SESSION_FILE=/Users/fengzhi/Downloads/git/webcli/node_api/.sessions/joinquant.json node /Users/fengzhi/Downloads/git/webcli/data_source/joinquant/joinquant_data_cli.js --function get_index_components --params '{"symbol":"000001.XSHE"}'
```
**Output**: Returns 300 CSI 300 constituents (list of stock codes)

---
## 11. get_industry_daily

**Description**: 获取行业指数日线行情

### BigQuant
**Supported**: NO
```bash
# Not supported by BigQuant
```
**Output**: `{"error": "BigQuant 不支持该接口: get_industry_daily", "function": "get_industry_daily"}`

### RiceQuant
**Supported**: NO
```bash
# Not supported by RiceQuant
```
**Output**: `{"error": "RiceQuant 不支持该接口: industry_daily", "function": "get_industry_daily"}`

### JoinQuant CLI
**Supported**: NO
```bash
# Not supported by JoinQuant CLI
```
**Output**: `{"error": "JoinQuant CLI 不支持该接口: get_industry_daily", "function": "get_industry_daily"}`

---
## 12. get_industry_list

**Description**: 获取行业分类列表

### BigQuant
**Supported**: YES
```bash
BIGQUANT_SESSION_FILE=/Users/fengzhi/Downloads/git/webcli/node_api/.sessions/bigquant.json node /Users/fengzhi/Downloads/git/webcli/data_source/bigquant/bigquant_data_cli.js get_industry_list '{"symbol":"000001.XSHE"}'
```
**Output**: 接口实现但未经过测试验证

### RiceQuant
**Supported**: YES
```bash
RICEQUANT_SESSION_FILE=/Users/fengzhi/Downloads/git/webcli/node_api/.sessions/ricequant.json RICEQUANT_NOTEBOOK_URL="https://www.ricequant.com/research/user/user_497381" node /Users/fengzhi/Downloads/git/webcli/data_source/ricequant/ricequant_data_cli.js get_industry_list '{"symbol":"000001.XSHE"}'
```
**Output**: 接口实现但未经过测试验证

### JoinQuant CLI
**Supported**: YES
```bash
JOINQUANT_SESSION_FILE=/Users/fengzhi/Downloads/git/webcli/node_api/.sessions/joinquant.json node /Users/fengzhi/Downloads/git/webcli/data_source/joinquant/joinquant_data_cli.js --function get_industry_list --params '{"symbol":"000001.XSHE"}'
```
**Output**: 接口实现但未经过测试验证

---
## 13. get_industry_classification

**Description**: 获取股票行业分类信息

### BigQuant
**Supported**: NO
```bash
# Not supported by BigQuant
```
**Output**: `{"error": "BigQuant 不支持该接口: get_industry_classification", "function": "get_industry_classification"}`

### RiceQuant
**Supported**: YES
```bash
RICEQUANT_SESSION_FILE=/Users/fengzhi/Downloads/git/webcli/node_api/.sessions/ricequant.json RICEQUANT_NOTEBOOK_URL="https://www.ricequant.com/research/user/user_497381" node /Users/fengzhi/Downloads/git/webcli/data_source/ricequant/ricequant_data_cli.js get_industry_classification '{"symbol":"000001.XSHE"}'
```
**Output**: 接口实现但未经过测试验证

### JoinQuant CLI
**Supported**: YES
```bash
JOINQUANT_SESSION_FILE=/Users/fengzhi/Downloads/git/webcli/node_api/.sessions/joinquant.json node /Users/fengzhi/Downloads/git/webcli/data_source/joinquant/joinquant_data_cli.js --function get_industry_classification --params '{"symbol":"000001.XSHE"}'
```
**Output**: 接口实现但未经过测试验证

---
## 14. get_bond_yield

**Description**: 获取国债收益率曲线数据

### BigQuant
**Supported**: NO
```bash
# Not supported by BigQuant
```
**Output**: `{"error": "BigQuant 不支持该接口: get_bond_yield", "function": "get_bond_yield"}`

### RiceQuant
**Supported**: NO
```bash
# Not supported by RiceQuant
```
**Output**: `{"error": "RiceQuant 不支持该接口: bond_yield", "function": "get_bond_yield"}`

### JoinQuant CLI
**Supported**: NO
```bash
# Not supported by JoinQuant CLI
```
**Output**: `{"error": "JoinQuant CLI 不支持该接口: get_bond_yield", "function": "get_bond_yield"}`

---
## 15. get_market_spot

**Description**: 获取全市场行情快照

### BigQuant
**Supported**: YES
```bash
BIGQUANT_SESSION_FILE=/Users/fengzhi/Downloads/git/webcli/node_api/.sessions/bigquant.json node /Users/fengzhi/Downloads/git/webcli/data_source/bigquant/bigquant_data_cli.js get_market_spot '{"symbol":"000001.XSHE"}'
```
**Output**: Returns 50 stocks with columns [instrument, open, high, low, close, volume, amount]

### RiceQuant
**Supported**: YES
```bash
RICEQUANT_SESSION_FILE=/Users/fengzhi/Downloads/git/webcli/node_api/.sessions/ricequant.json RICEQUANT_NOTEBOOK_URL="https://www.ricequant.com/research/user/user_497381" node /Users/fengzhi/Downloads/git/webcli/data_source/ricequant/ricequant_data_cli.js get_market_spot '{"symbol":"000001.XSHE"}'
```
**Output**: 接口实现但未经过测试验证

### JoinQuant CLI
**Supported**: YES
```bash
JOINQUANT_SESSION_FILE=/Users/fengzhi/Downloads/git/webcli/node_api/.sessions/joinquant.json node /Users/fengzhi/Downloads/git/webcli/data_source/joinquant/joinquant_data_cli.js --function get_market_spot --params '{"symbol":"000001.XSHE"}'
```
**Output**: 接口实现但未经过测试验证

---
## 16. get_money_flow

**Description**: 获取资金流向数据

### BigQuant
**Supported**: NO
```bash
# Not supported by BigQuant
```
**Output**: `{"error": "BigQuant 不支持该接口: get_money_flow", "function": "get_money_flow"}`

### RiceQuant
**Supported**: NO
```bash
# Not supported by RiceQuant
```
**Output**: `{"error": "RiceQuant 不支持该接口: money_flow", "function": "get_money_flow"}`

### JoinQuant CLI
**Supported**: YES
```bash
JOINQUANT_SESSION_FILE=/Users/fengzhi/Downloads/git/webcli/node_api/.sessions/joinquant.json node /Users/fengzhi/Downloads/git/webcli/data_source/joinquant/joinquant_data_cli.js --function get_money_flow --params '{"symbol":"000001.XSHE"}'
```
**Output**: 接口实现但未经过测试验证

---
## 17. get_north_money

**Description**: 获取北向资金数据

### BigQuant
**Supported**: NO
```bash
# Not supported by BigQuant
```
**Output**: `{"error": "BigQuant 不支持该接口: get_north_money", "function": "get_north_money"}`

### RiceQuant
**Supported**: NO
```bash
# Not supported by RiceQuant
```
**Output**: `{"error": "RiceQuant 不支持该接口: north_money", "function": "get_north_money"}`

### JoinQuant CLI
**Supported**: NO
```bash
# Not supported by JoinQuant CLI
```
**Output**: `{"error": "JoinQuant CLI 不支持该接口: get_north_money", "function": "get_north_money"}`

---
## 18. get_north_money_holdings

**Description**: 获取北向资金持仓数据

### BigQuant
**Supported**: NO
```bash
# Not supported by BigQuant
```
**Output**: `{"error": "BigQuant 不支持该接口: get_north_money_holdings", "function": "get_north_money_holdings"}`

### RiceQuant
**Supported**: NO
```bash
# Not supported by RiceQuant
```
**Output**: `{"error": "RiceQuant 不支持该接口: north_money_holdings", "function": "get_north_money_holdings"}`

### JoinQuant CLI
**Supported**: NO
```bash
# Not supported by JoinQuant CLI
```
**Output**: `{"error": "JoinQuant CLI 不支持该接口: get_north_money_holdings", "function": "get_north_money_holdings"}`

---
## 19. get_analyst_forecast

**Description**: 获取分析师盈利预测数据

### BigQuant
**Supported**: NO
```bash
# Not supported by BigQuant
```
**Output**: `{"error": "BigQuant 不支持该接口: get_analyst_forecast", "function": "get_analyst_forecast"}`

### RiceQuant
**Supported**: NO
```bash
# Not supported by RiceQuant
```
**Output**: `{"error": "RiceQuant 不支持该接口: analyst_forecast", "function": "get_analyst_forecast"}`

### JoinQuant CLI
**Supported**: YES
```bash
JOINQUANT_SESSION_FILE=/Users/fengzhi/Downloads/git/webcli/node_api/.sessions/joinquant.json node /Users/fengzhi/Downloads/git/webcli/data_source/joinquant/joinquant_data_cli.js --function get_analyst_forecast --params '{"symbol":"000001.XSHE"}'
```
**Output**: 接口实现但未经过测试验证

---
## 20. get_shareholder_data

**Description**: 获取股东人数数据

### BigQuant
**Supported**: NO
```bash
# Not supported by BigQuant
```
**Output**: `{"error": "BigQuant 不支持该接口: get_shareholder_data", "function": "get_shareholder_data"}`

### RiceQuant
**Supported**: NO
```bash
# Not supported by RiceQuant
```
**Output**: `{"error": "RiceQuant 不支持该接口: shareholder_data", "function": "get_shareholder_data"}`

### JoinQuant CLI
**Supported**: YES
```bash
JOINQUANT_SESSION_FILE=/Users/fengzhi/Downloads/git/webcli/node_api/.sessions/joinquant.json node /Users/fengzhi/Downloads/git/webcli/data_source/joinquant/joinquant_data_cli.js --function get_shareholder_data --params '{"symbol":"000001.XSHE"}'
```
**Output**: 接口实现但未经过测试验证

---
## 21. get_macro_indicator

**Description**: 获取宏观经济指标数据

### BigQuant
**Supported**: NO
```bash
# Not supported by BigQuant
```
**Output**: `{"error": "BigQuant 不支持该接口: get_macro_indicator", "function": "get_macro_indicator"}`

### RiceQuant
**Supported**: NO
```bash
# Not supported by RiceQuant
```
**Output**: `{"error": "RiceQuant 不支持该接口: macro_indicator", "function": "get_macro_indicator"}`

### JoinQuant CLI
**Supported**: NO
```bash
# Not supported by JoinQuant CLI
```
**Output**: `{"error": "JoinQuant CLI 不支持该接口: get_macro_indicator", "function": "get_macro_indicator"}`

---
## 22. get_trading_calendar

**Description**: 获取交易日历

### BigQuant
**Supported**: YES
```bash
BIGQUANT_SESSION_FILE=/Users/fengzhi/Downloads/git/webcli/node_api/.sessions/bigquant.json node /Users/fengzhi/Downloads/git/webcli/data_source/bigquant/bigquant_data_cli.js get_trading_calendar '{"symbol":"000001.XSHE"}'
```
**Output**: `{"data": ["2026-04-24", "2026-04-27", "2026-04-28", "2026-04-29", "2026-04-30"], "count": 5}`

### RiceQuant
**Supported**: YES
```bash
RICEQUANT_SESSION_FILE=/Users/fengzhi/Downloads/git/webcli/node_api/.sessions/ricequant.json RICEQUANT_NOTEBOOK_URL="https://www.ricequant.com/research/user/user_497381" node /Users/fengzhi/Downloads/git/webcli/data_source/ricequant/ricequant_data_cli.js get_trading_calendar '{"symbol":"000001.XSHE"}'
```
**Output**: `{"data": ["2026-04-28", "2026-04-29", "2026-04-30"], "count": 3}`

### JoinQuant CLI
**Supported**: YES
```bash
JOINQUANT_SESSION_FILE=/Users/fengzhi/Downloads/git/webcli/node_api/.sessions/joinquant.json node /Users/fengzhi/Downloads/git/webcli/data_source/joinquant/joinquant_data_cli.js --function get_trading_calendar --params '{"symbol":"000001.XSHE"}'
```
**Output**: {"data": ["2026-04-01", "2026-04-02", "2026-04-03", "2026-04-07", "2026-04-08", "2026-04-09", "2026-04-10"], "count": 7}

---
## 23. get_stock_info

**Description**: 获取单只股票的基本信息

### BigQuant
**Supported**: YES
```bash
BIGQUANT_SESSION_FILE=/Users/fengzhi/Downloads/git/webcli/node_api/.sessions/bigquant.json node /Users/fengzhi/Downloads/git/webcli/data_source/bigquant/bigquant_data_cli.js get_stock_info '{"symbol":"000001.XSHE"}'
```
**Output**: {"data": {}}

### RiceQuant
**Supported**: YES
```bash
RICEQUANT_SESSION_FILE=/Users/fengzhi/Downloads/git/webcli/node_api/.sessions/ricequant.json RICEQUANT_NOTEBOOK_URL="https://www.ricequant.com/research/user/user_497381" node /Users/fengzhi/Downloads/git/webcli/data_source/ricequant/ricequant_data_cli.js get_stock_info '{"symbol":"000001.XSHE"}'
```
**Output**: 接口实现但未经过测试验证

### JoinQuant CLI
**Supported**: YES
```bash
JOINQUANT_SESSION_FILE=/Users/fengzhi/Downloads/git/webcli/node_api/.sessions/joinquant.json node /Users/fengzhi/Downloads/git/webcli/data_source/joinquant/joinquant_data_cli.js --function get_stock_info --params '{"symbol":"000001.XSHE"}'
```
**Output**: 接口实现但未经过测试验证

---
## 24. get_ah_premium

**Description**: 获取AH股溢价数据

### BigQuant
**Supported**: NO
```bash
# Not supported by BigQuant
```
**Output**: `{"error": "BigQuant 不支持该接口: get_ah_premium", "function": "get_ah_premium"}`

### RiceQuant
**Supported**: NO
```bash
# Not supported by RiceQuant
```
**Output**: `{"error": "RiceQuant 不支持该接口: ah_premium", "function": "get_ah_premium"}`

### JoinQuant CLI
**Supported**: NO
```bash
# Not supported by JoinQuant CLI
```
**Output**: `{"error": "JoinQuant CLI 不支持该接口: get_ah_premium", "function": "get_ah_premium"}`

---
## 25. get_margin_trading

**Description**: 获取融资融券数据

### BigQuant
**Supported**: NO
```bash
# Not supported by BigQuant
```
**Output**: `{"error": "BigQuant 不支持该接口: get_margin_trading", "function": "get_margin_trading"}`

### RiceQuant
**Supported**: NO
```bash
# Not supported by RiceQuant
```
**Output**: `{"error": "RiceQuant 不支持该接口: margin_trading", "function": "get_margin_trading"}`

### JoinQuant CLI
**Supported**: NO
```bash
# Not supported by JoinQuant CLI
```
**Output**: `{"error": "JoinQuant CLI 不支持该接口: get_margin_trading", "function": "get_margin_trading"}`

---
## 26. get_dragon_tiger_list

**Description**: 获取龙虎榜明细数据

### BigQuant
**Supported**: NO
```bash
# Not supported by BigQuant
```
**Output**: `{"error": "BigQuant 不支持该接口: get_dragon_tiger_list", "function": "get_dragon_tiger_list"}`

### RiceQuant
**Supported**: YES
```bash
RICEQUANT_SESSION_FILE=/Users/fengzhi/Downloads/git/webcli/node_api/.sessions/ricequant.json RICEQUANT_NOTEBOOK_URL="https://www.ricequant.com/research/user/user_497381" node /Users/fengzhi/Downloads/git/webcli/data_source/ricequant/ricequant_data_cli.js get_dragon_tiger_list '{"symbol":"000001.XSHE"}'
```
**Output**: 接口实现但未经过测试验证

### JoinQuant CLI
**Supported**: YES
```bash
JOINQUANT_SESSION_FILE=/Users/fengzhi/Downloads/git/webcli/node_api/.sessions/joinquant.json node /Users/fengzhi/Downloads/git/webcli/data_source/joinquant/joinquant_data_cli.js --function get_dragon_tiger_list --params '{"symbol":"000001.XSHE"}'
```
**Output**: 接口实现但未经过测试验证

---
## 27. get_dragon_tiger_summary

**Description**: 获取个股龙虎榜统计数据

### BigQuant
**Supported**: NO
```bash
# Not supported by BigQuant
```
**Output**: `{"error": "BigQuant 不支持该接口: get_dragon_tiger_summary", "function": "get_dragon_tiger_summary"}`

### RiceQuant
**Supported**: NO
```bash
# Not supported by RiceQuant
```
**Output**: `{"error": "RiceQuant 不支持该接口: dragon_tiger_summary", "function": "get_dragon_tiger_summary"}`

### JoinQuant CLI
**Supported**: NO
```bash
# Not supported by JoinQuant CLI
```
**Output**: `{"error": "JoinQuant CLI 不支持该接口: get_dragon_tiger_summary", "function": "get_dragon_tiger_summary"}`

---
## 28. get_limit_up_pool

**Description**: 获取涨停股池

### BigQuant
**Supported**: YES
```bash
BIGQUANT_SESSION_FILE=/Users/fengzhi/Downloads/git/webcli/node_api/.sessions/bigquant.json node /Users/fengzhi/Downloads/git/webcli/data_source/bigquant/bigquant_data_cli.js get_limit_up_pool '{"symbol":"000001.XSHE"}'
```
**Output**: Returns 121 stocks with columns [instrument, open, close, high_limit]

### RiceQuant
**Supported**: YES
```bash
RICEQUANT_SESSION_FILE=/Users/fengzhi/Downloads/git/webcli/node_api/.sessions/ricequant.json RICEQUANT_NOTEBOOK_URL="https://www.ricequant.com/research/user/user_497381" node /Users/fengzhi/Downloads/git/webcli/data_source/ricequant/ricequant_data_cli.js get_limit_up_pool '{"symbol":"000001.XSHE"}'
```
**Output**: 接口实现但未经过测试验证

### JoinQuant CLI
**Supported**: YES
```bash
JOINQUANT_SESSION_FILE=/Users/fengzhi/Downloads/git/webcli/node_api/.sessions/joinquant.json node /Users/fengzhi/Downloads/git/webcli/data_source/joinquant/joinquant_data_cli.js --function get_limit_up_pool --params '{"symbol":"000001.XSHE"}'
```
**Output**: 接口实现但未经过测试验证

---
## 29. get_limit_down_pool

**Description**: 获取跌停股池

### BigQuant
**Supported**: YES
```bash
BIGQUANT_SESSION_FILE=/Users/fengzhi/Downloads/git/webcli/node_api/.sessions/bigquant.json node /Users/fengzhi/Downloads/git/webcli/data_source/bigquant/bigquant_data_cli.js get_limit_down_pool '{"symbol":"000001.XSHE"}'
```
**Output**: 接口实现但未经过测试验证

### RiceQuant
**Supported**: NO
```bash
# Not supported by RiceQuant
```
**Output**: `{"error": "RiceQuant 不支持该接口: limit_down_pool", "function": "get_limit_down_pool"}`

### JoinQuant CLI
**Supported**: NO
```bash
# Not supported by JoinQuant CLI
```
**Output**: `{"error": "JoinQuant CLI 不支持该接口: get_limit_down_pool", "function": "get_limit_down_pool"}`

---
## 30. get_limit_stats

**Description**: 获取涨跌停统计数据

### BigQuant
**Supported**: NO
```bash
# Not supported by BigQuant
```
**Output**: `{"error": "BigQuant 不支持该接口: get_limit_stats", "function": "get_limit_stats"}`

### RiceQuant
**Supported**: NO
```bash
# Not supported by RiceQuant
```
**Output**: `{"error": "RiceQuant 不支持该接口: limit_stats", "function": "get_limit_stats"}`

### JoinQuant CLI
**Supported**: NO
```bash
# Not supported by JoinQuant CLI
```
**Output**: `{"error": "JoinQuant CLI 不支持该接口: get_limit_stats", "function": "get_limit_stats"}`

---
## 31. get_limit_list

**Description**: 获取个股涨跌停历史列表

### BigQuant
**Supported**: NO
```bash
# Not supported by BigQuant
```
**Output**: `{"error": "BigQuant 不支持该接口: get_limit_list", "function": "get_limit_list"}`

### RiceQuant
**Supported**: NO
```bash
# Not supported by RiceQuant
```
**Output**: `{"error": "RiceQuant 不支持该接口: limit_list", "function": "get_limit_list"}`

### JoinQuant CLI
**Supported**: NO
```bash
# Not supported by JoinQuant CLI
```
**Output**: `{"error": "JoinQuant CLI 不支持该接口: get_limit_list", "function": "get_limit_list"}`

---
## 32. get_block_deal

**Description**: 获取大宗交易数据

### BigQuant
**Supported**: NO
```bash
# Not supported by BigQuant
```
**Output**: `{"error": "BigQuant 不支持该接口: get_block_deal", "function": "get_block_deal"}`

### RiceQuant
**Supported**: NO
```bash
# Not supported by RiceQuant
```
**Output**: `{"error": "RiceQuant 不支持该接口: block_deal", "function": "get_block_deal"}`

### JoinQuant CLI
**Supported**: NO
```bash
# Not supported by JoinQuant CLI
```
**Output**: `{"error": "JoinQuant CLI 不支持该接口: get_block_deal", "function": "get_block_deal"}`

---
## 33. get_block_deal_summary

**Description**: 获取大宗交易汇总数据

### BigQuant
**Supported**: NO
```bash
# Not supported by BigQuant
```
**Output**: `{"error": "BigQuant 不支持该接口: get_block_deal_summary", "function": "get_block_deal_summary"}`

### RiceQuant
**Supported**: NO
```bash
# Not supported by RiceQuant
```
**Output**: `{"error": "RiceQuant 不支持该接口: block_deal_summary", "function": "get_block_deal_summary"}`

### JoinQuant CLI
**Supported**: NO
```bash
# Not supported by JoinQuant CLI
```
**Output**: `{"error": "JoinQuant CLI 不支持该接口: get_block_deal_summary", "function": "get_block_deal_summary"}`

---
## 34. get_equity_pledge

**Description**: 获取股权质押数据

### BigQuant
**Supported**: NO
```bash
# Not supported by BigQuant
```
**Output**: `{"error": "BigQuant 不支持该接口: get_equity_pledge", "function": "get_equity_pledge"}`

### RiceQuant
**Supported**: NO
```bash
# Not supported by RiceQuant
```
**Output**: `{"error": "RiceQuant 不支持该接口: equity_pledge", "function": "get_equity_pledge"}`

### JoinQuant CLI
**Supported**: NO
```bash
# Not supported by JoinQuant CLI
```
**Output**: `{"error": "JoinQuant CLI 不支持该接口: get_equity_pledge", "function": "get_equity_pledge"}`

---
## 35. get_restricted_release

**Description**: 获取限售解禁数据

### BigQuant
**Supported**: NO
```bash
# Not supported by BigQuant
```
**Output**: `{"error": "BigQuant 不支持该接口: get_restricted_release", "function": "get_restricted_release"}`

### RiceQuant
**Supported**: NO
```bash
# Not supported by RiceQuant
```
**Output**: `{"error": "RiceQuant 不支持该接口: restricted_release", "function": "get_restricted_release"}`

### JoinQuant CLI
**Supported**: YES
```bash
JOINQUANT_SESSION_FILE=/Users/fengzhi/Downloads/git/webcli/node_api/.sessions/joinquant.json node /Users/fengzhi/Downloads/git/webcli/data_source/joinquant/joinquant_data_cli.js --function get_restricted_release --params '{"symbol":"000001.XSHE"}'
```
**Output**: 接口实现但未经过测试验证

---
## 36. get_goodwill_data

**Description**: 获取商誉数据

### BigQuant
**Supported**: NO
```bash
# Not supported by BigQuant
```
**Output**: `{"error": "BigQuant 不支持该接口: get_goodwill_data", "function": "get_goodwill_data"}`

### RiceQuant
**Supported**: NO
```bash
# Not supported by RiceQuant
```
**Output**: `{"error": "RiceQuant 不支持该接口: goodwill_data", "function": "get_goodwill_data"}`

### JoinQuant CLI
**Supported**: NO
```bash
# Not supported by JoinQuant CLI
```
**Output**: `{"error": "JoinQuant CLI 不支持该接口: get_goodwill_data", "function": "get_goodwill_data"}`

---
## 37. get_repurchase_data

**Description**: 获取股票回购数据

### BigQuant
**Supported**: NO
```bash
# Not supported by BigQuant
```
**Output**: `{"error": "BigQuant 不支持该接口: get_repurchase_data", "function": "get_repurchase_data"}`

### RiceQuant
**Supported**: NO
```bash
# Not supported by RiceQuant
```
**Output**: `{"error": "RiceQuant 不支持该接口: repurchase_data", "function": "get_repurchase_data"}`

### JoinQuant CLI
**Supported**: NO
```bash
# Not supported by JoinQuant CLI
```
**Output**: `{"error": "JoinQuant CLI 不支持该接口: get_repurchase_data", "function": "get_repurchase_data"}`

---
## 38. get_performance_forecast

**Description**: 获取业绩预告数据

### BigQuant
**Supported**: NO
```bash
# Not supported by BigQuant
```
**Output**: `{"error": "BigQuant 不支持该接口: get_performance_forecast", "function": "get_performance_forecast"}`

### RiceQuant
**Supported**: NO
```bash
# Not supported by RiceQuant
```
**Output**: `{"error": "RiceQuant 不支持该接口: performance_forecast", "function": "get_performance_forecast"}`

### JoinQuant CLI
**Supported**: NO
```bash
# Not supported by JoinQuant CLI
```
**Output**: `{"error": "JoinQuant CLI 不支持该接口: get_performance_forecast", "function": "get_performance_forecast"}`

---
## 39. get_performance_express

**Description**: 获取业绩快报数据

### BigQuant
**Supported**: NO
```bash
# Not supported by BigQuant
```
**Output**: `{"error": "BigQuant 不支持该接口: get_performance_express", "function": "get_performance_express"}`

### RiceQuant
**Supported**: NO
```bash
# Not supported by RiceQuant
```
**Output**: `{"error": "RiceQuant 不支持该接口: performance_express", "function": "get_performance_express"}`

### JoinQuant CLI
**Supported**: NO
```bash
# Not supported by JoinQuant CLI
```
**Output**: `{"error": "JoinQuant CLI 不支持该接口: get_performance_express", "function": "get_performance_express"}`

---
## 40. get_institutional_research

**Description**: 获取机构调研数据

### BigQuant
**Supported**: NO
```bash
# Not supported by BigQuant
```
**Output**: `{"error": "BigQuant 不支持该接口: get_institutional_research", "function": "get_institutional_research"}`

### RiceQuant
**Supported**: NO
```bash
# Not supported by RiceQuant
```
**Output**: `{"error": "RiceQuant 不支持该接口: institutional_research", "function": "get_institutional_research"}`

### JoinQuant CLI
**Supported**: NO
```bash
# Not supported by JoinQuant CLI
```
**Output**: `{"error": "JoinQuant CLI 不支持该接口: get_institutional_research", "function": "get_institutional_research"}`

---
## 41. get_concept_list

**Description**: 获取概念板块列表

### BigQuant
**Supported**: NO
```bash
# Not supported by BigQuant
```
**Output**: `{"error": "BigQuant 不支持该接口: get_concept_list", "function": "get_concept_list"}`

### RiceQuant
**Supported**: YES
```bash
RICEQUANT_SESSION_FILE=/Users/fengzhi/Downloads/git/webcli/node_api/.sessions/ricequant.json RICEQUANT_NOTEBOOK_URL="https://www.ricequant.com/research/user/user_497381" node /Users/fengzhi/Downloads/git/webcli/data_source/ricequant/ricequant_data_cli.js get_concept_list '{"symbol":"000001.XSHE"}'
```
**Output**: 接口实现但未经过测试验证

### JoinQuant CLI
**Supported**: YES
```bash
JOINQUANT_SESSION_FILE=/Users/fengzhi/Downloads/git/webcli/node_api/.sessions/joinquant.json node /Users/fengzhi/Downloads/git/webcli/data_source/joinquant/joinquant_data_cli.js --function get_concept_list --params '{"symbol":"000001.XSHE"}'
```
**Output**: 接口实现但未经过测试验证

---
## 42. get_concept_constituents

**Description**: 获取概念板块成分股

### BigQuant
**Supported**: NO
```bash
# Not supported by BigQuant
```
**Output**: `{"error": "BigQuant 不支持该接口: get_concept_constituents", "function": "get_concept_constituents"}`

### RiceQuant
**Supported**: YES
```bash
RICEQUANT_SESSION_FILE=/Users/fengzhi/Downloads/git/webcli/node_api/.sessions/ricequant.json RICEQUANT_NOTEBOOK_URL="https://www.ricequant.com/research/user/user_497381" node /Users/fengzhi/Downloads/git/webcli/data_source/ricequant/ricequant_data_cli.js get_concept_constituents '{"symbol":"000001.XSHE"}'
```
**Output**: 接口实现但未经过测试验证

### JoinQuant CLI
**Supported**: YES
```bash
JOINQUANT_SESSION_FILE=/Users/fengzhi/Downloads/git/webcli/node_api/.sessions/joinquant.json node /Users/fengzhi/Downloads/git/webcli/data_source/joinquant/joinquant_data_cli.js --function get_concept_constituents --params '{"symbol":"000001.XSHE"}'
```
**Output**: 接口实现但未经过测试验证

---
## 43. get_stock_industry

**Description**: 获取个股行业信息

### BigQuant
**Supported**: NO
```bash
# Not supported by BigQuant
```
**Output**: `{"error": "BigQuant 不支持该接口: get_stock_industry", "function": "get_stock_industry"}`

### RiceQuant
**Supported**: YES
```bash
RICEQUANT_SESSION_FILE=/Users/fengzhi/Downloads/git/webcli/node_api/.sessions/ricequant.json RICEQUANT_NOTEBOOK_URL="https://www.ricequant.com/research/user/user_497381" node /Users/fengzhi/Downloads/git/webcli/data_source/ricequant/ricequant_data_cli.js get_stock_industry '{"symbol":"000001.XSHE"}'
```
**Output**: 接口实现但未经过测试验证

### JoinQuant CLI
**Supported**: YES
```bash
JOINQUANT_SESSION_FILE=/Users/fengzhi/Downloads/git/webcli/node_api/.sessions/joinquant.json node /Users/fengzhi/Downloads/git/webcli/data_source/joinquant/joinquant_data_cli.js --function get_stock_industry --params '{"symbol":"000001.XSHE"}'
```
**Output**: 接口实现但未经过测试验证

---
## 44. get_name_history

**Description**: 获取股票更名历史

### BigQuant
**Supported**: NO
```bash
# Not supported by BigQuant
```
**Output**: `{"error": "BigQuant 不支持该接口: get_name_history", "function": "get_name_history"}`

### RiceQuant
**Supported**: NO
```bash
# Not supported by RiceQuant
```
**Output**: `{"error": "RiceQuant 不支持该接口: name_history", "function": "get_name_history"}`

### JoinQuant CLI
**Supported**: NO
```bash
# Not supported by JoinQuant CLI
```
**Output**: `{"error": "JoinQuant CLI 不支持该接口: get_name_history", "function": "get_name_history"}`

---
## 45. get_st_stocks

**Description**: 获取ST股票列表

### BigQuant
**Supported**: NO
```bash
# Not supported by BigQuant
```
**Output**: `{"error": "BigQuant 不支持该接口: get_st_stocks", "function": "get_st_stocks"}`

### RiceQuant
**Supported**: YES
```bash
RICEQUANT_SESSION_FILE=/Users/fengzhi/Downloads/git/webcli/node_api/.sessions/ricequant.json RICEQUANT_NOTEBOOK_URL="https://www.ricequant.com/research/user/user_497381" node /Users/fengzhi/Downloads/git/webcli/data_source/ricequant/ricequant_data_cli.js get_st_stocks '{"symbol":"000001.XSHE"}'
```
**Output**: 接口实现但未经过测试验证

### JoinQuant CLI
**Supported**: YES
```bash
JOINQUANT_SESSION_FILE=/Users/fengzhi/Downloads/git/webcli/node_api/.sessions/joinquant.json node /Users/fengzhi/Downloads/git/webcli/data_source/joinquant/joinquant_data_cli.js --function get_st_stocks --params '{"symbol":"000001.XSHE"}'
```
**Output**: 接口实现但未经过测试验证

---
## 46. get_etf_list

**Description**: 获取ETF列表

### BigQuant
**Supported**: NO
```bash
# Not supported by BigQuant
```
**Output**: `{"error": "BigQuant 不支持该接口: get_etf_list", "function": "get_etf_list"}`

### RiceQuant
**Supported**: YES
```bash
RICEQUANT_SESSION_FILE=/Users/fengzhi/Downloads/git/webcli/node_api/.sessions/ricequant.json RICEQUANT_NOTEBOOK_URL="https://www.ricequant.com/research/user/user_497381" node /Users/fengzhi/Downloads/git/webcli/data_source/ricequant/ricequant_data_cli.js get_etf_list '{"symbol":"000001.XSHE"}'
```
**Output**: 接口实现但未经过测试验证

### JoinQuant CLI
**Supported**: YES
```bash
JOINQUANT_SESSION_FILE=/Users/fengzhi/Downloads/git/webcli/node_api/.sessions/joinquant.json node /Users/fengzhi/Downloads/git/webcli/data_source/joinquant/joinquant_data_cli.js --function get_etf_list --params '{"symbol":"000001.XSHE"}'
```
**Output**: 接口实现但未经过测试验证

---
## 47. get_etf_hist

**Description**: 获取ETF历史行情

### BigQuant
**Supported**: NO
```bash
# Not supported by BigQuant
```
**Output**: `{"error": "BigQuant 不支持该接口: get_etf_hist", "function": "get_etf_hist"}`

### RiceQuant
**Supported**: NO
```bash
# Not supported by RiceQuant
```
**Output**: `{"error": "RiceQuant 不支持该接口: etf_hist", "function": "get_etf_hist"}`

### JoinQuant CLI
**Supported**: YES
```bash
JOINQUANT_SESSION_FILE=/Users/fengzhi/Downloads/git/webcli/node_api/.sessions/joinquant.json node /Users/fengzhi/Downloads/git/webcli/data_source/joinquant/joinquant_data_cli.js --function get_etf_hist --params '{"symbol":"000001.XSHE"}'
```
**Output**: 接口实现但未经过测试验证

---
## 48. get_fund_nav

**Description**: 获取基金净值数据

### BigQuant
**Supported**: NO
```bash
# Not supported by BigQuant
```
**Output**: `{"error": "BigQuant 不支持该接口: get_fund_nav", "function": "get_fund_nav"}`

### RiceQuant
**Supported**: NO
```bash
# Not supported by RiceQuant
```
**Output**: `{"error": "RiceQuant 不支持该接口: fund_nav", "function": "get_fund_nav"}`

### JoinQuant CLI
**Supported**: NO
```bash
# Not supported by JoinQuant CLI
```
**Output**: `{"error": "JoinQuant CLI 不支持该接口: get_fund_nav", "function": "get_fund_nav"}`

---
## 49. get_convert_bond_list

**Description**: 获取可转债列表

### BigQuant
**Supported**: NO
```bash
# Not supported by BigQuant
```
**Output**: `{"error": "BigQuant 不支持该接口: get_convert_bond_list", "function": "get_convert_bond_list"}`

### RiceQuant
**Supported**: YES
```bash
RICEQUANT_SESSION_FILE=/Users/fengzhi/Downloads/git/webcli/node_api/.sessions/ricequant.json RICEQUANT_NOTEBOOK_URL="https://www.ricequant.com/research/user/user_497381" node /Users/fengzhi/Downloads/git/webcli/data_source/ricequant/ricequant_data_cli.js get_convert_bond_list '{"symbol":"000001.XSHE"}'
```
**Output**: 接口实现但未经过测试验证

### JoinQuant CLI
**Supported**: YES
```bash
JOINQUANT_SESSION_FILE=/Users/fengzhi/Downloads/git/webcli/node_api/.sessions/joinquant.json node /Users/fengzhi/Downloads/git/webcli/data_source/joinquant/joinquant_data_cli.js --function get_convert_bond_list --params '{"symbol":"000001.XSHE"}'
```
**Output**: 接口实现但未经过测试验证

---
## 50. get_convert_bond_hist

**Description**: 获取可转债历史行情

### BigQuant
**Supported**: NO
```bash
# Not supported by BigQuant
```
**Output**: `{"error": "BigQuant 不支持该接口: get_convert_bond_hist", "function": "get_convert_bond_hist"}`

### RiceQuant
**Supported**: NO
```bash
# Not supported by RiceQuant
```
**Output**: `{"error": "RiceQuant 不支持该接口: convert_bond_hist", "function": "get_convert_bond_hist"}`

### JoinQuant CLI
**Supported**: YES
```bash
JOINQUANT_SESSION_FILE=/Users/fengzhi/Downloads/git/webcli/node_api/.sessions/joinquant.json node /Users/fengzhi/Downloads/git/webcli/data_source/joinquant/joinquant_data_cli.js --function get_convert_bond_hist --params '{"symbol":"000001.XSHE"}'
```
**Output**: 接口实现但未经过测试验证

---
## 51. get_fund_portfolio

**Description**: 获取基金持仓数据

### BigQuant
**Supported**: NO
```bash
# Not supported by BigQuant
```
**Output**: `{"error": "BigQuant 不支持该接口: get_fund_portfolio", "function": "get_fund_portfolio"}`

### RiceQuant
**Supported**: NO
```bash
# Not supported by RiceQuant
```
**Output**: `{"error": "RiceQuant 不支持该接口: fund_portfolio", "function": "get_fund_portfolio"}`

### JoinQuant CLI
**Supported**: NO
```bash
# Not supported by JoinQuant CLI
```
**Output**: `{"error": "JoinQuant CLI 不支持该接口: get_fund_portfolio", "function": "get_fund_portfolio"}`

---
## 52. get_lof_list

**Description**: 获取LOF基金列表

### BigQuant
**Supported**: NO
```bash
# Not supported by BigQuant
```
**Output**: `{"error": "BigQuant 不支持该接口: get_lof_list", "function": "get_lof_list"}`

### RiceQuant
**Supported**: NO
```bash
# Not supported by RiceQuant
```
**Output**: `{"error": "RiceQuant 不支持该接口: lof_list", "function": "get_lof_list"}`

### JoinQuant CLI
**Supported**: NO
```bash
# Not supported by JoinQuant CLI
```
**Output**: `{"error": "JoinQuant CLI 不支持该接口: get_lof_list", "function": "get_lof_list"}`

---
## 53. get_cpi_data

**Description**: 获取CPI数据

### BigQuant
**Supported**: NO
```bash
# Not supported by BigQuant
```
**Output**: `{"error": "BigQuant 不支持该接口: get_cpi_data", "function": "get_cpi_data"}`

### RiceQuant
**Supported**: NO
```bash
# Not supported by RiceQuant
```
**Output**: `{"error": "RiceQuant 不支持该接口: cpi_data", "function": "get_cpi_data"}`

### JoinQuant CLI
**Supported**: NO
```bash
# Not supported by JoinQuant CLI
```
**Output**: `{"error": "JoinQuant CLI 不支持该接口: get_cpi_data", "function": "get_cpi_data"}`

---
## 54. get_ppi_data

**Description**: 获取PPI数据

### BigQuant
**Supported**: NO
```bash
# Not supported by BigQuant
```
**Output**: `{"error": "BigQuant 不支持该接口: get_ppi_data", "function": "get_ppi_data"}`

### RiceQuant
**Supported**: NO
```bash
# Not supported by RiceQuant
```
**Output**: `{"error": "RiceQuant 不支持该接口: ppi_data", "function": "get_ppi_data"}`

### JoinQuant CLI
**Supported**: NO
```bash
# Not supported by JoinQuant CLI
```
**Output**: `{"error": "JoinQuant CLI 不支持该接口: get_ppi_data", "function": "get_ppi_data"}`

---
## 55. get_pmi_index

**Description**: 获取PMI指数

### BigQuant
**Supported**: NO
```bash
# Not supported by BigQuant
```
**Output**: `{"error": "BigQuant 不支持该接口: get_pmi_index", "function": "get_pmi_index"}`

### RiceQuant
**Supported**: NO
```bash
# Not supported by RiceQuant
```
**Output**: `{"error": "RiceQuant 不支持该接口: pmi_index", "function": "get_pmi_index"}`

### JoinQuant CLI
**Supported**: NO
```bash
# Not supported by JoinQuant CLI
```
**Output**: `{"error": "JoinQuant CLI 不支持该接口: get_pmi_index", "function": "get_pmi_index"}`

---
## 56. get_m2_supply

**Description**: 获取M2货币供应量

### BigQuant
**Supported**: NO
```bash
# Not supported by BigQuant
```
**Output**: `{"error": "BigQuant 不支持该接口: get_m2_supply", "function": "get_m2_supply"}`

### RiceQuant
**Supported**: NO
```bash
# Not supported by RiceQuant
```
**Output**: `{"error": "RiceQuant 不支持该接口: m2_supply", "function": "get_m2_supply"}`

### JoinQuant CLI
**Supported**: NO
```bash
# Not supported by JoinQuant CLI
```
**Output**: `{"error": "JoinQuant CLI 不支持该接口: get_m2_supply", "function": "get_m2_supply"}`

---
## 57. get_gdp

**Description**: 获取GDP数据

### BigQuant
**Supported**: NO
```bash
# Not supported by BigQuant
```
**Output**: `{"error": "BigQuant 不支持该接口: get_gdp", "function": "get_gdp"}`

### RiceQuant
**Supported**: NO
```bash
# Not supported by RiceQuant
```
**Output**: `{"error": "RiceQuant 不支持该接口: gdp", "function": "get_gdp"}`

### JoinQuant CLI
**Supported**: NO
```bash
# Not supported by JoinQuant CLI
```
**Output**: `{"error": "JoinQuant CLI 不支持该接口: get_gdp", "function": "get_gdp"}`

---
## 58. get_gold_price

**Description**: 获取黄金价格

### BigQuant
**Supported**: NO
```bash
# Not supported by BigQuant
```
**Output**: `{"error": "BigQuant 不支持该接口: get_gold_price", "function": "get_gold_price"}`

### RiceQuant
**Supported**: NO
```bash
# Not supported by RiceQuant
```
**Output**: `{"error": "RiceQuant 不支持该接口: gold_price", "function": "get_gold_price"}`

### JoinQuant CLI
**Supported**: NO
```bash
# Not supported by JoinQuant CLI
```
**Output**: `{"error": "JoinQuant CLI 不支持该接口: get_gold_price", "function": "get_gold_price"}`

---
## 59. get_crude_oil

**Description**: 获取原油价格

### BigQuant
**Supported**: NO
```bash
# Not supported by BigQuant
```
**Output**: `{"error": "BigQuant 不支持该接口: get_crude_oil", "function": "get_crude_oil"}`

### RiceQuant
**Supported**: NO
```bash
# Not supported by RiceQuant
```
**Output**: `{"error": "RiceQuant 不支持该接口: crude_oil", "function": "get_crude_oil"}`

### JoinQuant CLI
**Supported**: NO
```bash
# Not supported by JoinQuant CLI
```
**Output**: `{"error": "JoinQuant CLI 不支持该接口: get_crude_oil", "function": "get_crude_oil"}`

---
## 60. get_shibor_rate

**Description**: 获取Shibor利率

### BigQuant
**Supported**: NO
```bash
# Not supported by BigQuant
```
**Output**: `{"error": "BigQuant 不支持该接口: get_shibor_rate", "function": "get_shibor_rate"}`

### RiceQuant
**Supported**: NO
```bash
# Not supported by RiceQuant
```
**Output**: `{"error": "RiceQuant 不支持该接口: shibor_rate", "function": "get_shibor_rate"}`

### JoinQuant CLI
**Supported**: NO
```bash
# Not supported by JoinQuant CLI
```
**Output**: `{"error": "JoinQuant CLI 不支持该接口: get_shibor_rate", "function": "get_shibor_rate"}`

---
## 61. get_social_financing

**Description**: 获取社会融资规模

### BigQuant
**Supported**: NO
```bash
# Not supported by BigQuant
```
**Output**: `{"error": "BigQuant 不支持该接口: get_social_financing", "function": "get_social_financing"}`

### RiceQuant
**Supported**: NO
```bash
# Not supported by RiceQuant
```
**Output**: `{"error": "RiceQuant 不支持该接口: social_financing", "function": "get_social_financing"}`

### JoinQuant CLI
**Supported**: NO
```bash
# Not supported by JoinQuant CLI
```
**Output**: `{"error": "JoinQuant CLI 不支持该接口: get_social_financing", "function": "get_social_financing"}`

---
## 62. get_foreign_trade

**Description**: 获取外贸数据

### BigQuant
**Supported**: NO
```bash
# Not supported by BigQuant
```
**Output**: `{"error": "BigQuant 不支持该接口: get_foreign_trade", "function": "get_foreign_trade"}`

### RiceQuant
**Supported**: NO
```bash
# Not supported by RiceQuant
```
**Output**: `{"error": "RiceQuant 不支持该接口: foreign_trade", "function": "get_foreign_trade"}`

### JoinQuant CLI
**Supported**: NO
```bash
# Not supported by JoinQuant CLI
```
**Output**: `{"error": "JoinQuant CLI 不支持该接口: get_foreign_trade", "function": "get_foreign_trade"}`

---
## 63. get_currency_exchange_rate

**Description**: 获取汇率数据

### BigQuant
**Supported**: NO
```bash
# Not supported by BigQuant
```
**Output**: `{"error": "BigQuant 不支持该接口: get_currency_exchange_rate", "function": "get_currency_exchange_rate"}`

### RiceQuant
**Supported**: NO
```bash
# Not supported by RiceQuant
```
**Output**: `{"error": "RiceQuant 不支持该接口: currency_exchange_rate", "function": "get_currency_exchange_rate"}`

### JoinQuant CLI
**Supported**: NO
```bash
# Not supported by JoinQuant CLI
```
**Output**: `{"error": "JoinQuant CLI 不支持该接口: get_currency_exchange_rate", "function": "get_currency_exchange_rate"}`

---
## 64. get_macro_series

**Description**: 获取多个宏观经济指标

### BigQuant
**Supported**: NO
```bash
# Not supported by BigQuant
```
**Output**: `{"error": "BigQuant 不支持该接口: get_macro_series", "function": "get_macro_series"}`

### RiceQuant
**Supported**: NO
```bash
# Not supported by RiceQuant
```
**Output**: `{"error": "RiceQuant 不支持该接口: macro_series", "function": "get_macro_series"}`

### JoinQuant CLI
**Supported**: NO
```bash
# Not supported by JoinQuant CLI
```
**Output**: `{"error": "JoinQuant CLI 不支持该接口: get_macro_series", "function": "get_macro_series"}`

---
## 65. get_top_shareholders

**Description**: 获取前十大股东数据

### BigQuant
**Supported**: NO
```bash
# Not supported by BigQuant
```
**Output**: `{"error": "BigQuant 不支持该接口: get_top_shareholders", "function": "get_top_shareholders"}`

### RiceQuant
**Supported**: NO
```bash
# Not supported by RiceQuant
```
**Output**: `{"error": "RiceQuant 不支持该接口: top_shareholders", "function": "get_top_shareholders"}`

### JoinQuant CLI
**Supported**: NO
```bash
# Not supported by JoinQuant CLI
```
**Output**: `{"error": "JoinQuant CLI 不支持该接口: get_top_shareholders", "function": "get_top_shareholders"}`

---
## 66. get_top10_float_shareholders

**Description**: 获取前十大流通股东数据

### BigQuant
**Supported**: NO
```bash
# Not supported by BigQuant
```
**Output**: `{"error": "BigQuant 不支持该接口: get_top10_float_shareholders", "function": "get_top10_float_shareholders"}`

### RiceQuant
**Supported**: NO
```bash
# Not supported by RiceQuant
```
**Output**: `{"error": "RiceQuant 不支持该接口: top10_float_shareholders", "function": "get_top10_float_shareholders"}`

### JoinQuant CLI
**Supported**: NO
```bash
# Not supported by JoinQuant CLI
```
**Output**: `{"error": "JoinQuant CLI 不支持该接口: get_top10_float_shareholders", "function": "get_top10_float_shareholders"}`

---
## 67. get_institution_holdings

**Description**: 获取机构持仓数据

### BigQuant
**Supported**: NO
```bash
# Not supported by BigQuant
```
**Output**: `{"error": "BigQuant 不支持该接口: get_institution_holdings", "function": "get_institution_holdings"}`

### RiceQuant
**Supported**: NO
```bash
# Not supported by RiceQuant
```
**Output**: `{"error": "RiceQuant 不支持该接口: institution_holdings", "function": "get_institution_holdings"}`

### JoinQuant CLI
**Supported**: NO
```bash
# Not supported by JoinQuant CLI
```
**Output**: `{"error": "JoinQuant CLI 不支持该接口: get_institution_holdings", "function": "get_institution_holdings"}`

---
## 68. get_shareholder_changes

**Description**: 获取股东增减持数据

### BigQuant
**Supported**: NO
```bash
# Not supported by BigQuant
```
**Output**: `{"error": "BigQuant 不支持该接口: get_shareholder_changes", "function": "get_shareholder_changes"}`

### RiceQuant
**Supported**: NO
```bash
# Not supported by RiceQuant
```
**Output**: `{"error": "RiceQuant 不支持该接口: shareholder_changes", "function": "get_shareholder_changes"}`

### JoinQuant CLI
**Supported**: NO
```bash
# Not supported by JoinQuant CLI
```
**Output**: `{"error": "JoinQuant CLI 不支持该接口: get_shareholder_changes", "function": "get_shareholder_changes"}`

---
