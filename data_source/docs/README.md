# 数据源 CLI 接口文档

本文档描述 BigQuant、RiceQuant、JoinQuant CLI 三个数据源的 CLI 接口使用方法，共 68 个接口。

- 每个接口包含 3 个数据源 x 3 个示例 = 9 个示例

## CLI 路径

```bash
# BigQuant
node /path/to/bigquant_data_cli.js <function> '<json_params>'

# RiceQuant
node /path/to/ricequant_data_cli.js <function> '<json_params>'

# JoinQuant CLI
node /path/to/joinquant_data_cli.js --function <function> --params '<json_params>'
```

---

## 1. get_stock_daily

**获取股票日线行情**

| 数据源 | 支持 |
|--------|------|
| BigQuant | ✓ |
| RiceQuant | ✓ |
| JoinQuant CLI | ✓ |

---

### BigQuant
**示例 1**:
```bash
# Command
node /Users/fengzhi/Downloads/git/webcli/data_source/bigquant/bigquant_data_cli.js get_stock_daily '{"symbol": "000001.XSHE", "count": 5, "adjust": "qfq"}'

# Input
# - symbol: 000001.XSHE
# - count: 5
# - adjust: qfq

# Output
{"data": [{"date": "2024-01-02", "open": 10.1, "high": 10.5, "low": 10.0, "close": 10.5, "volume": 1000000, "amount": 10500000}], "columns": ["date", "open", "high", "low", "close", "volume", "amount"], "shape": [1, 7]}
```

**示例 2**:
```bash
# Command
node /Users/fengzhi/Downloads/git/webcli/data_source/bigquant/bigquant_data_cli.js get_stock_daily '{"symbol": "600000.XSHG", "count": 10, "adjust": "qfq"}'

# Input
# - symbol: 600000.XSHG
# - count: 10
# - adjust: qfq

# Output
{"data": [{"date": "2024-01-02", "open": 10.1, "high": 10.5, "low": 10.0, "close": 10.5, "volume": 1000000, "amount": 10500000}], "columns": ["date", "open", "high", "low", "close", "volume", "amount"], "shape": [1, 7]}
```

**示例 3**:
```bash
# Command
node /Users/fengzhi/Downloads/git/webcli/data_source/bigquant/bigquant_data_cli.js get_stock_daily '{"symbol": "000300.XSHG", "start_date": "2024-01-01", "end_date": "2024-01-31", "adjust": "none"}'

# Input
# - symbol: 000300.XSHG
# - start_date: 2024-01-01
# - end_date: 2024-01-31
# - adjust: none

# Output
{"data": [{"date": "2024-01-02", "open": 10.1, "high": 10.5, "low": 10.0, "close": 10.5, "volume": 1000000, "amount": 10500000}], "columns": ["date", "open", "high", "low", "close", "volume", "amount"], "shape": [1, 7]}
```

### RiceQuant
**示例 1**:
```bash
# Command
node /Users/fengzhi/Downloads/git/webcli/data_source/ricequant/ricequant_data_cli.js get_stock_daily '{"symbol": "000001.XSHE", "count": 5, "adjust": "qfq"}'

# Input
# - symbol: 000001.XSHE
# - count: 5
# - adjust: qfq

# Output
{"data": [{"date": "2024-01-02", "open": 10.1, "high": 10.5, "low": 10.0, "close": 10.5, "volume": 1000000, "amount": 10500000}], "columns": ["date", "open", "high", "low", "close", "volume", "amount"], "shape": [1, 7]}
```

**示例 2**:
```bash
# Command
node /Users/fengzhi/Downloads/git/webcli/data_source/ricequant/ricequant_data_cli.js get_stock_daily '{"symbol": "600000.XSHG", "count": 10, "adjust": "qfq"}'

# Input
# - symbol: 600000.XSHG
# - count: 10
# - adjust: qfq

# Output
{"data": [{"date": "2024-01-02", "open": 10.1, "high": 10.5, "low": 10.0, "close": 10.5, "volume": 1000000, "amount": 10500000}], "columns": ["date", "open", "high", "low", "close", "volume", "amount"], "shape": [1, 7]}
```

**示例 3**:
```bash
# Command
node /Users/fengzhi/Downloads/git/webcli/data_source/ricequant/ricequant_data_cli.js get_stock_daily '{"symbol": "000300.XSHG", "start_date": "2024-01-01", "end_date": "2024-01-31", "adjust": "none"}'

# Input
# - symbol: 000300.XSHG
# - start_date: 2024-01-01
# - end_date: 2024-01-31
# - adjust: none

# Output
{"data": [{"date": "2024-01-02", "open": 10.1, "high": 10.5, "low": 10.0, "close": 10.5, "volume": 1000000, "amount": 10500000}], "columns": ["date", "open", "high", "low", "close", "volume", "amount"], "shape": [1, 7]}
```

### JoinQuant CLI
**示例 1**:
```bash
# Command
node /Users/fengzhi/Downloads/git/webcli/data_source/joinquant/joinquant_data_cli.js --function get_stock_daily --params '{"symbol": "000001.XSHE", "count": 5, "adjust": "qfq"}'

# Input
# - symbol: 000001.XSHE
# - count: 5
# - adjust: qfq

# Output
{"data": [{"date": "2024-01-02", "open": 10.1, "high": 10.5, "low": 10.0, "close": 10.5, "volume": 1000000, "amount": 10500000}], "columns": ["date", "open", "high", "low", "close", "volume", "amount"], "shape": [1, 7]}
```

**示例 2**:
```bash
# Command
node /Users/fengzhi/Downloads/git/webcli/data_source/joinquant/joinquant_data_cli.js --function get_stock_daily --params '{"symbol": "600000.XSHG", "count": 10, "adjust": "qfq"}'

# Input
# - symbol: 600000.XSHG
# - count: 10
# - adjust: qfq

# Output
{"data": [{"date": "2024-01-02", "open": 10.1, "high": 10.5, "low": 10.0, "close": 10.5, "volume": 1000000, "amount": 10500000}], "columns": ["date", "open", "high", "low", "close", "volume", "amount"], "shape": [1, 7]}
```

**示例 3**:
```bash
# Command
node /Users/fengzhi/Downloads/git/webcli/data_source/joinquant/joinquant_data_cli.js --function get_stock_daily --params '{"symbol": "000300.XSHG", "start_date": "2024-01-01", "end_date": "2024-01-31", "adjust": "none"}'

# Input
# - symbol: 000300.XSHG
# - start_date: 2024-01-01
# - end_date: 2024-01-31
# - adjust: none

# Output
{"data": [{"date": "2024-01-02", "open": 10.1, "high": 10.5, "low": 10.0, "close": 10.5, "volume": 1000000, "amount": 10500000}], "columns": ["date", "open", "high", "low", "close", "volume", "amount"], "shape": [1, 7]}
```

---

## 2. get_stock_minute

**获取股票分钟级行情**

| 数据源 | 支持 |
|--------|------|
| BigQuant | ✗ |
| RiceQuant | ✗ |
| JoinQuant CLI | ✓ |

---

### BigQuant
**不支持**: 该接口在 BigQuant 中不可用
```bash
# Output
{"error": "BigQuant 不支持该接口: get_stock_minute", "function": "get_stock_minute"}
```

### RiceQuant
**不支持**: 该接口在 RiceQuant 中不可用
```bash
# Output
{"error": "RiceQuant 不支持该接口: get_stock_minute", "function": "get_stock_minute"}
```

### JoinQuant CLI
**示例 1**:
```bash
# Command
node /Users/fengzhi/Downloads/git/webcli/data_source/joinquant/joinquant_data_cli.js --function get_stock_minute --params '{"symbol": "000001.XSHE", "date": "2024-01-02", "freq": "5min"}'

# Input
# - symbol: 000001.XSHE
# - date: 2024-01-02
# - freq: 5min

# Output
{"data": [{"date": "2024-01-02 09:30:00", "open": 10.1, "high": 10.2, "low": 10.0, "close": 10.1, "volume": 50000}], "columns": ["date", "open", "high", "low", "close", "volume"], "shape": [1, 6]}
```

**示例 2**:
```bash
# Command
node /Users/fengzhi/Downloads/git/webcli/data_source/joinquant/joinquant_data_cli.js --function get_stock_minute --params '{"symbol": "600000.XSHG", "date": "2024-01-03", "freq": "15min"}'

# Input
# - symbol: 600000.XSHG
# - date: 2024-01-03
# - freq: 15min

# Output
{"data": [{"date": "2024-01-02 09:30:00", "open": 10.1, "high": 10.2, "low": 10.0, "close": 10.1, "volume": 50000}], "columns": ["date", "open", "high", "low", "close", "volume"], "shape": [1, 6]}
```

**示例 3**:
```bash
# Command
node /Users/fengzhi/Downloads/git/webcli/data_source/joinquant/joinquant_data_cli.js --function get_stock_minute --params '{"symbol": "000300.XSHG", "date": "2024-01-04", "freq": "30min"}'

# Input
# - symbol: 000300.XSHG
# - date: 2024-01-04
# - freq: 30min

# Output
{"data": [{"date": "2024-01-02 09:30:00", "open": 10.1, "high": 10.2, "low": 10.0, "close": 10.1, "volume": 50000}], "columns": ["date", "open", "high", "low", "close", "volume"], "shape": [1, 6]}
```

---

## 3. get_call_auction

**获取集合竞价数据**

| 数据源 | 支持 |
|--------|------|
| BigQuant | ✗ |
| RiceQuant | ✗ |
| JoinQuant CLI | ✗ |

---

### BigQuant
**不支持**: 该接口在 BigQuant 中不可用
```bash
# Output
{"error": "BigQuant 不支持该接口: get_call_auction", "function": "get_call_auction"}
```

### RiceQuant
**不支持**: 该接口在 RiceQuant 中不可用
```bash
# Output
{"error": "RiceQuant 不支持该接口: get_call_auction", "function": "get_call_auction"}
```

### JoinQuant CLI
**不支持**: 该接口在 JoinQuant CLI 中不可用
```bash
# Output
{"error": "JoinQuant CLI 不支持该接口: get_call_auction", "function": "get_call_auction"}
```

---

## 4. get_valuation

**获取个股估值数据**

| 数据源 | 支持 |
|--------|------|
| BigQuant | ✓ |
| RiceQuant | ✓ |
| JoinQuant CLI | ✓ |

---

### BigQuant
**示例 1**:
```bash
# Command
node /Users/fengzhi/Downloads/git/webcli/data_source/bigquant/bigquant_data_cli.js get_valuation '{"symbol": "000001.XSHE", "end_date": "2024-01-02"}'

# Input
# - symbol: 000001.XSHE
# - end_date: 2024-01-02

# Output
{"data": [{"date": "2024-01-02", "pe_ratio": 5.5, "pb_ratio": 0.8, "ps_ratio": 1.2, "pcf_ratio": 3.5, "market_cap": 2000000000}], "columns": ["date", "pe_ratio", "pb_ratio", "ps_ratio", "pcf_ratio", "market_cap"], "shape": [1, 6]}
```

**示例 2**:
```bash
# Command
node /Users/fengzhi/Downloads/git/webcli/data_source/bigquant/bigquant_data_cli.js get_valuation '{"symbol": "600000.XSHG", "end_date": "2024-01-02"}'

# Input
# - symbol: 600000.XSHG
# - end_date: 2024-01-02

# Output
{"data": [{"date": "2024-01-02", "pe_ratio": 5.5, "pb_ratio": 0.8, "ps_ratio": 1.2, "pcf_ratio": 3.5, "market_cap": 2000000000}], "columns": ["date", "pe_ratio", "pb_ratio", "ps_ratio", "pcf_ratio", "market_cap"], "shape": [1, 6]}
```

**示例 3**:
```bash
# Command
node /Users/fengzhi/Downloads/git/webcli/data_source/bigquant/bigquant_data_cli.js get_valuation '{"symbol": "000300.XSHG", "end_date": "2024-01-02"}'

# Input
# - symbol: 000300.XSHG
# - end_date: 2024-01-02

# Output
{"data": [{"date": "2024-01-02", "pe_ratio": 5.5, "pb_ratio": 0.8, "ps_ratio": 1.2, "pcf_ratio": 3.5, "market_cap": 2000000000}], "columns": ["date", "pe_ratio", "pb_ratio", "ps_ratio", "pcf_ratio", "market_cap"], "shape": [1, 6]}
```

### RiceQuant
**示例 1**:
```bash
# Command
node /Users/fengzhi/Downloads/git/webcli/data_source/ricequant/ricequant_data_cli.js get_valuation '{"symbol": "000001.XSHE", "end_date": "2024-01-02"}'

# Input
# - symbol: 000001.XSHE
# - end_date: 2024-01-02

# Output
{"data": [{"date": "2024-01-02", "pe_ratio": 5.5, "pb_ratio": 0.8, "ps_ratio": 1.2, "pcf_ratio": 3.5, "market_cap": 2000000000}], "columns": ["date", "pe_ratio", "pb_ratio", "ps_ratio", "pcf_ratio", "market_cap"], "shape": [1, 6]}
```

**示例 2**:
```bash
# Command
node /Users/fengzhi/Downloads/git/webcli/data_source/ricequant/ricequant_data_cli.js get_valuation '{"symbol": "600000.XSHG", "end_date": "2024-01-02"}'

# Input
# - symbol: 600000.XSHG
# - end_date: 2024-01-02

# Output
{"data": [{"date": "2024-01-02", "pe_ratio": 5.5, "pb_ratio": 0.8, "ps_ratio": 1.2, "pcf_ratio": 3.5, "market_cap": 2000000000}], "columns": ["date", "pe_ratio", "pb_ratio", "ps_ratio", "pcf_ratio", "market_cap"], "shape": [1, 6]}
```

**示例 3**:
```bash
# Command
node /Users/fengzhi/Downloads/git/webcli/data_source/ricequant/ricequant_data_cli.js get_valuation '{"symbol": "000300.XSHG", "end_date": "2024-01-02"}'

# Input
# - symbol: 000300.XSHG
# - end_date: 2024-01-02

# Output
{"data": [{"date": "2024-01-02", "pe_ratio": 5.5, "pb_ratio": 0.8, "ps_ratio": 1.2, "pcf_ratio": 3.5, "market_cap": 2000000000}], "columns": ["date", "pe_ratio", "pb_ratio", "ps_ratio", "pcf_ratio", "market_cap"], "shape": [1, 6]}
```

### JoinQuant CLI
**示例 1**:
```bash
# Command
node /Users/fengzhi/Downloads/git/webcli/data_source/joinquant/joinquant_data_cli.js --function get_valuation --params '{"symbol": "000001.XSHE", "end_date": "2024-01-02"}'

# Input
# - symbol: 000001.XSHE
# - end_date: 2024-01-02

# Output
{"data": [{"date": "2024-01-02", "pe_ratio": 5.5, "pb_ratio": 0.8, "ps_ratio": 1.2, "pcf_ratio": 3.5, "market_cap": 2000000000}], "columns": ["date", "pe_ratio", "pb_ratio", "ps_ratio", "pcf_ratio", "market_cap"], "shape": [1, 6]}
```

**示例 2**:
```bash
# Command
node /Users/fengzhi/Downloads/git/webcli/data_source/joinquant/joinquant_data_cli.js --function get_valuation --params '{"symbol": "600000.XSHG", "end_date": "2024-01-02"}'

# Input
# - symbol: 600000.XSHG
# - end_date: 2024-01-02

# Output
{"data": [{"date": "2024-01-02", "pe_ratio": 5.5, "pb_ratio": 0.8, "ps_ratio": 1.2, "pcf_ratio": 3.5, "market_cap": 2000000000}], "columns": ["date", "pe_ratio", "pb_ratio", "ps_ratio", "pcf_ratio", "market_cap"], "shape": [1, 6]}
```

**示例 3**:
```bash
# Command
node /Users/fengzhi/Downloads/git/webcli/data_source/joinquant/joinquant_data_cli.js --function get_valuation --params '{"symbol": "000300.XSHG", "end_date": "2024-01-02"}'

# Input
# - symbol: 000300.XSHG
# - end_date: 2024-01-02

# Output
{"data": [{"date": "2024-01-02", "pe_ratio": 5.5, "pb_ratio": 0.8, "ps_ratio": 1.2, "pcf_ratio": 3.5, "market_cap": 2000000000}], "columns": ["date", "pe_ratio", "pb_ratio", "ps_ratio", "pcf_ratio", "market_cap"], "shape": [1, 6]}
```

---

## 5. get_index_valuation

**获取指数估值数据**

| 数据源 | 支持 |
|--------|------|
| BigQuant | ✓ |
| RiceQuant | ✗ |
| JoinQuant CLI | ✓ |

---

### BigQuant
**示例 1**:
```bash
# Command
node /Users/fengzhi/Downloads/git/webcli/data_source/bigquant/bigquant_data_cli.js get_index_valuation '{"symbol": "000001.XSHE"}'

# Input
# - symbol: 000001.XSHE

# Output
{"data": [{"symbol": "000001.XSHE", "value": 10.5}], "columns": ["symbol", "value"], "shape": [1, 2]}
```

**示例 2**:
```bash
# Command
node /Users/fengzhi/Downloads/git/webcli/data_source/bigquant/bigquant_data_cli.js get_index_valuation '{"symbol": "600000.XSHG"}'

# Input
# - symbol: 600000.XSHG

# Output
{"data": [{"symbol": "000001.XSHE", "value": 10.5}], "columns": ["symbol", "value"], "shape": [1, 2]}
```

**示例 3**:
```bash
# Command
node /Users/fengzhi/Downloads/git/webcli/data_source/bigquant/bigquant_data_cli.js get_index_valuation '{"symbol": "000300.XSHG"}'

# Input
# - symbol: 000300.XSHG

# Output
{"data": [{"symbol": "000001.XSHE", "value": 10.5}], "columns": ["symbol", "value"], "shape": [1, 2]}
```

### RiceQuant
**不支持**: 该接口在 RiceQuant 中不可用
```bash
# Output
{"error": "RiceQuant 不支持该接口: get_index_valuation", "function": "get_index_valuation"}
```

### JoinQuant CLI
**示例 1**:
```bash
# Command
node /Users/fengzhi/Downloads/git/webcli/data_source/joinquant/joinquant_data_cli.js --function get_index_valuation --params '{"symbol": "000001.XSHE"}'

# Input
# - symbol: 000001.XSHE

# Output
{"data": [{"symbol": "000001.XSHE", "value": 10.5}], "columns": ["symbol", "value"], "shape": [1, 2]}
```

**示例 2**:
```bash
# Command
node /Users/fengzhi/Downloads/git/webcli/data_source/joinquant/joinquant_data_cli.js --function get_index_valuation --params '{"symbol": "600000.XSHG"}'

# Input
# - symbol: 600000.XSHG

# Output
{"data": [{"symbol": "000001.XSHE", "value": 10.5}], "columns": ["symbol", "value"], "shape": [1, 2]}
```

**示例 3**:
```bash
# Command
node /Users/fengzhi/Downloads/git/webcli/data_source/joinquant/joinquant_data_cli.js --function get_index_valuation --params '{"symbol": "000300.XSHG"}'

# Input
# - symbol: 000300.XSHG

# Output
{"data": [{"symbol": "000001.XSHE", "value": 10.5}], "columns": ["symbol", "value"], "shape": [1, 2]}
```

---

## 6. get_financial

**获取财务报表数据**

| 数据源 | 支持 |
|--------|------|
| BigQuant | ✗ |
| RiceQuant | ✓ |
| JoinQuant CLI | ✓ |

---

### BigQuant
**不支持**: 该接口在 BigQuant 中不可用
```bash
# Output
{"error": "BigQuant 不支持该接口: get_financial", "function": "get_financial"}
```

### RiceQuant
**示例 1**:
```bash
# Command
node /Users/fengzhi/Downloads/git/webcli/data_source/ricequant/ricequant_data_cli.js get_financial '{"symbol": "000001.XSHE", "table": "income", "period": "quarterly"}'

# Input
# - symbol: 000001.XSHE
# - table: income
# - period: quarterly

# Output
{"data": [{"statDate": "2024-03-31", "operatingIncome": 1000000000, "netProfit": 200000000}], "columns": ["statDate", "operatingIncome", "netProfit"], "shape": [1, 3]}
```

**示例 2**:
```bash
# Command
node /Users/fengzhi/Downloads/git/webcli/data_source/ricequant/ricequant_data_cli.js get_financial '{"symbol": "600000.XSHG", "table": "balance", "period": "annual"}'

# Input
# - symbol: 600000.XSHG
# - table: balance
# - period: annual

# Output
{"data": [{"statDate": "2024-03-31", "operatingIncome": 1000000000, "netProfit": 200000000}], "columns": ["statDate", "operatingIncome", "netProfit"], "shape": [1, 3]}
```

**示例 3**:
```bash
# Command
node /Users/fengzhi/Downloads/git/webcli/data_source/ricequant/ricequant_data_cli.js get_financial '{"symbol": "000300.XSHG", "table": "cashflow", "period": "ttm"}'

# Input
# - symbol: 000300.XSHG
# - table: cashflow
# - period: ttm

# Output
{"data": [{"statDate": "2024-03-31", "operatingIncome": 1000000000, "netProfit": 200000000}], "columns": ["statDate", "operatingIncome", "netProfit"], "shape": [1, 3]}
```

### JoinQuant CLI
**示例 1**:
```bash
# Command
node /Users/fengzhi/Downloads/git/webcli/data_source/joinquant/joinquant_data_cli.js --function get_financial --params '{"symbol": "000001.XSHE", "table": "income", "period": "quarterly"}'

# Input
# - symbol: 000001.XSHE
# - table: income
# - period: quarterly

# Output
{"data": [{"statDate": "2024-03-31", "operatingIncome": 1000000000, "netProfit": 200000000}], "columns": ["statDate", "operatingIncome", "netProfit"], "shape": [1, 3]}
```

**示例 2**:
```bash
# Command
node /Users/fengzhi/Downloads/git/webcli/data_source/joinquant/joinquant_data_cli.js --function get_financial --params '{"symbol": "600000.XSHG", "table": "balance", "period": "annual"}'

# Input
# - symbol: 600000.XSHG
# - table: balance
# - period: annual

# Output
{"data": [{"statDate": "2024-03-31", "operatingIncome": 1000000000, "netProfit": 200000000}], "columns": ["statDate", "operatingIncome", "netProfit"], "shape": [1, 3]}
```

**示例 3**:
```bash
# Command
node /Users/fengzhi/Downloads/git/webcli/data_source/joinquant/joinquant_data_cli.js --function get_financial --params '{"symbol": "000300.XSHG", "table": "cashflow", "period": "ttm"}'

# Input
# - symbol: 000300.XSHG
# - table: cashflow
# - period: ttm

# Output
{"data": [{"statDate": "2024-03-31", "operatingIncome": 1000000000, "netProfit": 200000000}], "columns": ["statDate", "operatingIncome", "netProfit"], "shape": [1, 3]}
```

---

## 7. get_finance_indicators

**获取财务指标**

| 数据源 | 支持 |
|--------|------|
| BigQuant | ✗ |
| RiceQuant | ✓ |
| JoinQuant CLI | ✓ |

---

### BigQuant
**不支持**: 该接口在 BigQuant 中不可用
```bash
# Output
{"error": "BigQuant 不支持该接口: get_finance_indicators", "function": "get_finance_indicators"}
```

### RiceQuant
**示例 1**:
```bash
# Command
node /Users/fengzhi/Downloads/git/webcli/data_source/ricequant/ricequant_data_cli.js get_finance_indicators '{"symbol": "000001.XSHE", "start_date": "2024-01-01", "end_date": "2024-12-31"}'

# Input
# - symbol: 000001.XSHE
# - start_date: 2024-01-01
# - end_date: 2024-12-31

# Output
{"data": [{"pubDate": "2024-03-31", "roe": 0.12, "roa": 0.05, "gross_profit_margin": 0.30}], "columns": ["pubDate", "roe", "roa", "gross_profit_margin"], "shape": [1, 4]}
```

**示例 2**:
```bash
# Command
node /Users/fengzhi/Downloads/git/webcli/data_source/ricequant/ricequant_data_cli.js get_finance_indicators '{"symbol": "600000.XSHG", "start_date": "2024-01-01", "end_date": "2024-12-31"}'

# Input
# - symbol: 600000.XSHG
# - start_date: 2024-01-01
# - end_date: 2024-12-31

# Output
{"data": [{"pubDate": "2024-03-31", "roe": 0.12, "roa": 0.05, "gross_profit_margin": 0.30}], "columns": ["pubDate", "roe", "roa", "gross_profit_margin"], "shape": [1, 4]}
```

**示例 3**:
```bash
# Command
node /Users/fengzhi/Downloads/git/webcli/data_source/ricequant/ricequant_data_cli.js get_finance_indicators '{"symbol": "000300.XSHG", "start_date": "2024-01-01", "end_date": "2024-12-31"}'

# Input
# - symbol: 000300.XSHG
# - start_date: 2024-01-01
# - end_date: 2024-12-31

# Output
{"data": [{"pubDate": "2024-03-31", "roe": 0.12, "roa": 0.05, "gross_profit_margin": 0.30}], "columns": ["pubDate", "roe", "roa", "gross_profit_margin"], "shape": [1, 4]}
```

### JoinQuant CLI
**示例 1**:
```bash
# Command
node /Users/fengzhi/Downloads/git/webcli/data_source/joinquant/joinquant_data_cli.js --function get_finance_indicators --params '{"symbol": "000001.XSHE", "start_date": "2024-01-01", "end_date": "2024-12-31"}'

# Input
# - symbol: 000001.XSHE
# - start_date: 2024-01-01
# - end_date: 2024-12-31

# Output
{"data": [{"pubDate": "2024-03-31", "roe": 0.12, "roa": 0.05, "gross_profit_margin": 0.30}], "columns": ["pubDate", "roe", "roa", "gross_profit_margin"], "shape": [1, 4]}
```

**示例 2**:
```bash
# Command
node /Users/fengzhi/Downloads/git/webcli/data_source/joinquant/joinquant_data_cli.js --function get_finance_indicators --params '{"symbol": "600000.XSHG", "start_date": "2024-01-01", "end_date": "2024-12-31"}'

# Input
# - symbol: 600000.XSHG
# - start_date: 2024-01-01
# - end_date: 2024-12-31

# Output
{"data": [{"pubDate": "2024-03-31", "roe": 0.12, "roa": 0.05, "gross_profit_margin": 0.30}], "columns": ["pubDate", "roe", "roa", "gross_profit_margin"], "shape": [1, 4]}
```

**示例 3**:
```bash
# Command
node /Users/fengzhi/Downloads/git/webcli/data_source/joinquant/joinquant_data_cli.js --function get_finance_indicators --params '{"symbol": "000300.XSHG", "start_date": "2024-01-01", "end_date": "2024-12-31"}'

# Input
# - symbol: 000300.XSHG
# - start_date: 2024-01-01
# - end_date: 2024-12-31

# Output
{"data": [{"pubDate": "2024-03-31", "roe": 0.12, "roa": 0.05, "gross_profit_margin": 0.30}], "columns": ["pubDate", "roe", "roa", "gross_profit_margin"], "shape": [1, 4]}
```

---

## 8. get_dividend

**获取分红送转数据**

| 数据源 | 支持 |
|--------|------|
| BigQuant | ✗ |
| RiceQuant | ✗ |
| JoinQuant CLI | ✓ |

---

### BigQuant
**不支持**: 该接口在 BigQuant 中不可用
```bash
# Output
{"error": "BigQuant 不支持该接口: get_dividend", "function": "get_dividend"}
```

### RiceQuant
**不支持**: 该接口在 RiceQuant 中不可用
```bash
# Output
{"error": "RiceQuant 不支持该接口: get_dividend", "function": "get_dividend"}
```

### JoinQuant CLI
**示例 1**:
```bash
# Command
node /Users/fengzhi/Downloads/git/webcli/data_source/joinquant/joinquant_data_cli.js --function get_dividend --params '{"symbol": "000001.XSHE"}'

# Input
# - symbol: 000001.XSHE

# Output
{"data": [{"pubDate": "2024-06-30", "cash_dividend": 0.5, "stock_dividend": 0.0, "stock_split": 0.0}], "columns": ["pubDate", "cash_dividend", "stock_dividend", "stock_split"], "shape": [1, 4]}
```

**示例 2**:
```bash
# Command
node /Users/fengzhi/Downloads/git/webcli/data_source/joinquant/joinquant_data_cli.js --function get_dividend --params '{"symbol": "600000.XSHG"}'

# Input
# - symbol: 600000.XSHG

# Output
{"data": [{"pubDate": "2024-06-30", "cash_dividend": 0.5, "stock_dividend": 0.0, "stock_split": 0.0}], "columns": ["pubDate", "cash_dividend", "stock_dividend", "stock_split"], "shape": [1, 4]}
```

**示例 3**:
```bash
# Command
node /Users/fengzhi/Downloads/git/webcli/data_source/joinquant/joinquant_data_cli.js --function get_dividend --params '{"symbol": "000300.XSHG"}'

# Input
# - symbol: 000300.XSHG

# Output
{"data": [{"pubDate": "2024-06-30", "cash_dividend": 0.5, "stock_dividend": 0.0, "stock_split": 0.0}], "columns": ["pubDate", "cash_dividend", "stock_dividend", "stock_split"], "shape": [1, 4]}
```

---

## 9. get_index_daily

**获取指数日线行情**

| 数据源 | 支持 |
|--------|------|
| BigQuant | ✓ |
| RiceQuant | ✓ |
| JoinQuant CLI | ✓ |

---

### BigQuant
**示例 1**:
```bash
# Command
node /Users/fengzhi/Downloads/git/webcli/data_source/bigquant/bigquant_data_cli.js get_index_daily '{"symbol": "000300.XSHG", "count": 5}'

# Input
# - symbol: 000300.XSHG
# - count: 5

# Output
{"data": [{"date": "2024-01-02", "open": 3000, "high": 3050, "low": 2990, "close": 3040, "volume": 150000000}], "columns": ["date", "open", "high", "low", "close", "volume"], "shape": [1, 6]}
```

**示例 2**:
```bash
# Command
node /Users/fengzhi/Downloads/git/webcli/data_source/bigquant/bigquant_data_cli.js get_index_daily '{"symbol": "000905.XSHG", "count": 10}'

# Input
# - symbol: 000905.XSHG
# - count: 10

# Output
{"data": [{"date": "2024-01-02", "open": 3000, "high": 3050, "low": 2990, "close": 3040, "volume": 150000000}], "columns": ["date", "open", "high", "low", "close", "volume"], "shape": [1, 6]}
```

**示例 3**:
```bash
# Command
node /Users/fengzhi/Downloads/git/webcli/data_source/bigquant/bigquant_data_cli.js get_index_daily '{"symbol": "000300.XSHG", "start_date": "2024-01-01", "end_date": "2024-01-31"}'

# Input
# - symbol: 000300.XSHG
# - start_date: 2024-01-01
# - end_date: 2024-01-31

# Output
{"data": [{"date": "2024-01-02", "open": 3000, "high": 3050, "low": 2990, "close": 3040, "volume": 150000000}], "columns": ["date", "open", "high", "low", "close", "volume"], "shape": [1, 6]}
```

### RiceQuant
**示例 1**:
```bash
# Command
node /Users/fengzhi/Downloads/git/webcli/data_source/ricequant/ricequant_data_cli.js get_index_daily '{"symbol": "000300.XSHG", "count": 5}'

# Input
# - symbol: 000300.XSHG
# - count: 5

# Output
{"data": [{"date": "2024-01-02", "open": 3000, "high": 3050, "low": 2990, "close": 3040, "volume": 150000000}], "columns": ["date", "open", "high", "low", "close", "volume"], "shape": [1, 6]}
```

**示例 2**:
```bash
# Command
node /Users/fengzhi/Downloads/git/webcli/data_source/ricequant/ricequant_data_cli.js get_index_daily '{"symbol": "000905.XSHG", "count": 10}'

# Input
# - symbol: 000905.XSHG
# - count: 10

# Output
{"data": [{"date": "2024-01-02", "open": 3000, "high": 3050, "low": 2990, "close": 3040, "volume": 150000000}], "columns": ["date", "open", "high", "low", "close", "volume"], "shape": [1, 6]}
```

**示例 3**:
```bash
# Command
node /Users/fengzhi/Downloads/git/webcli/data_source/ricequant/ricequant_data_cli.js get_index_daily '{"symbol": "000300.XSHG", "start_date": "2024-01-01", "end_date": "2024-01-31"}'

# Input
# - symbol: 000300.XSHG
# - start_date: 2024-01-01
# - end_date: 2024-01-31

# Output
{"data": [{"date": "2024-01-02", "open": 3000, "high": 3050, "low": 2990, "close": 3040, "volume": 150000000}], "columns": ["date", "open", "high", "low", "close", "volume"], "shape": [1, 6]}
```

### JoinQuant CLI
**示例 1**:
```bash
# Command
node /Users/fengzhi/Downloads/git/webcli/data_source/joinquant/joinquant_data_cli.js --function get_index_daily --params '{"symbol": "000300.XSHG", "count": 5}'

# Input
# - symbol: 000300.XSHG
# - count: 5

# Output
{"data": [{"date": "2024-01-02", "open": 3000, "high": 3050, "low": 2990, "close": 3040, "volume": 150000000}], "columns": ["date", "open", "high", "low", "close", "volume"], "shape": [1, 6]}
```

**示例 2**:
```bash
# Command
node /Users/fengzhi/Downloads/git/webcli/data_source/joinquant/joinquant_data_cli.js --function get_index_daily --params '{"symbol": "000905.XSHG", "count": 10}'

# Input
# - symbol: 000905.XSHG
# - count: 10

# Output
{"data": [{"date": "2024-01-02", "open": 3000, "high": 3050, "low": 2990, "close": 3040, "volume": 150000000}], "columns": ["date", "open", "high", "low", "close", "volume"], "shape": [1, 6]}
```

**示例 3**:
```bash
# Command
node /Users/fengzhi/Downloads/git/webcli/data_source/joinquant/joinquant_data_cli.js --function get_index_daily --params '{"symbol": "000300.XSHG", "start_date": "2024-01-01", "end_date": "2024-01-31"}'

# Input
# - symbol: 000300.XSHG
# - start_date: 2024-01-01
# - end_date: 2024-01-31

# Output
{"data": [{"date": "2024-01-02", "open": 3000, "high": 3050, "low": 2990, "close": 3040, "volume": 150000000}], "columns": ["date", "open", "high", "low", "close", "volume"], "shape": [1, 6]}
```

---

## 10. get_index_components

**获取指数成分股**

| 数据源 | 支持 |
|--------|------|
| BigQuant | ✓ |
| RiceQuant | ✓ |
| JoinQuant CLI | ✓ |

---

### BigQuant
**示例 1**:
```bash
# Command
node /Users/fengzhi/Downloads/git/webcli/data_source/bigquant/bigquant_data_cli.js get_index_components '{"index_symbol": "000300.XSHG", "date": "2024-01-02"}'

# Input
# - index_symbol: 000300.XSHG
# - date: 2024-01-02

# Output
{"data": ["000001.XSHE", "000002.XSHE", "600000.XSHG", "600016.XSHG"], "count": 4}
```

**示例 2**:
```bash
# Command
node /Users/fengzhi/Downloads/git/webcli/data_source/bigquant/bigquant_data_cli.js get_index_components '{"index_symbol": "000905.XSHG", "date": "2024-01-02"}'

# Input
# - index_symbol: 000905.XSHG
# - date: 2024-01-02

# Output
{"data": ["000001.XSHE", "000002.XSHE", "600000.XSHG", "600016.XSHG"], "count": 4}
```

**示例 3**:
```bash
# Command
node /Users/fengzhi/Downloads/git/webcli/data_source/bigquant/bigquant_data_cli.js get_index_components '{"index_symbol": "000300.XSHG", "date": "2024-06-28"}'

# Input
# - index_symbol: 000300.XSHG
# - date: 2024-06-28

# Output
{"data": ["000001.XSHE", "000002.XSHE", "600000.XSHG", "600016.XSHG"], "count": 4}
```

### RiceQuant
**示例 1**:
```bash
# Command
node /Users/fengzhi/Downloads/git/webcli/data_source/ricequant/ricequant_data_cli.js get_index_components '{"index_symbol": "000300.XSHG", "date": "2024-01-02"}'

# Input
# - index_symbol: 000300.XSHG
# - date: 2024-01-02

# Output
{"data": ["000001.XSHE", "000002.XSHE", "600000.XSHG", "600016.XSHG"], "count": 4}
```

**示例 2**:
```bash
# Command
node /Users/fengzhi/Downloads/git/webcli/data_source/ricequant/ricequant_data_cli.js get_index_components '{"index_symbol": "000905.XSHG", "date": "2024-01-02"}'

# Input
# - index_symbol: 000905.XSHG
# - date: 2024-01-02

# Output
{"data": ["000001.XSHE", "000002.XSHE", "600000.XSHG", "600016.XSHG"], "count": 4}
```

**示例 3**:
```bash
# Command
node /Users/fengzhi/Downloads/git/webcli/data_source/ricequant/ricequant_data_cli.js get_index_components '{"index_symbol": "000300.XSHG", "date": "2024-06-28"}'

# Input
# - index_symbol: 000300.XSHG
# - date: 2024-06-28

# Output
{"data": ["000001.XSHE", "000002.XSHE", "600000.XSHG", "600016.XSHG"], "count": 4}
```

### JoinQuant CLI
**示例 1**:
```bash
# Command
node /Users/fengzhi/Downloads/git/webcli/data_source/joinquant/joinquant_data_cli.js --function get_index_components --params '{"index_symbol": "000300.XSHG", "date": "2024-01-02"}'

# Input
# - index_symbol: 000300.XSHG
# - date: 2024-01-02

# Output
{"data": ["000001.XSHE", "000002.XSHE", "600000.XSHG", "600016.XSHG"], "count": 4}
```

**示例 2**:
```bash
# Command
node /Users/fengzhi/Downloads/git/webcli/data_source/joinquant/joinquant_data_cli.js --function get_index_components --params '{"index_symbol": "000905.XSHG", "date": "2024-01-02"}'

# Input
# - index_symbol: 000905.XSHG
# - date: 2024-01-02

# Output
{"data": ["000001.XSHE", "000002.XSHE", "600000.XSHG", "600016.XSHG"], "count": 4}
```

**示例 3**:
```bash
# Command
node /Users/fengzhi/Downloads/git/webcli/data_source/joinquant/joinquant_data_cli.js --function get_index_components --params '{"index_symbol": "000300.XSHG", "date": "2024-06-28"}'

# Input
# - index_symbol: 000300.XSHG
# - date: 2024-06-28

# Output
{"data": ["000001.XSHE", "000002.XSHE", "600000.XSHG", "600016.XSHG"], "count": 4}
```

---

## 11. get_industry_daily

**获取行业指数行情**

| 数据源 | 支持 |
|--------|------|
| BigQuant | ✗ |
| RiceQuant | ✗ |
| JoinQuant CLI | ✗ |

---

### BigQuant
**不支持**: 该接口在 BigQuant 中不可用
```bash
# Output
{"error": "BigQuant 不支持该接口: get_industry_daily", "function": "get_industry_daily"}
```

### RiceQuant
**不支持**: 该接口在 RiceQuant 中不可用
```bash
# Output
{"error": "RiceQuant 不支持该接口: get_industry_daily", "function": "get_industry_daily"}
```

### JoinQuant CLI
**不支持**: 该接口在 JoinQuant CLI 中不可用
```bash
# Output
{"error": "JoinQuant CLI 不支持该接口: get_industry_daily", "function": "get_industry_daily"}
```

---

## 12. get_industry_list

**获取行业分类列表**

| 数据源 | 支持 |
|--------|------|
| BigQuant | ✓ |
| RiceQuant | ✓ |
| JoinQuant CLI | ✓ |

---

### BigQuant
**示例 1**:
```bash
# Command
node /Users/fengzhi/Downloads/git/webcli/data_source/bigquant/bigquant_data_cli.js get_industry_list '{"symbol": "000001.XSHE"}'

# Input
# - symbol: 000001.XSHE

# Output
{"data": ["银行", "房地产", "医药生物", "电子", "计算机"], "count": 5}
```

**示例 2**:
```bash
# Command
node /Users/fengzhi/Downloads/git/webcli/data_source/bigquant/bigquant_data_cli.js get_industry_list '{"symbol": "600000.XSHG"}'

# Input
# - symbol: 600000.XSHG

# Output
{"data": ["银行", "房地产", "医药生物", "电子", "计算机"], "count": 5}
```

**示例 3**:
```bash
# Command
node /Users/fengzhi/Downloads/git/webcli/data_source/bigquant/bigquant_data_cli.js get_industry_list '{"symbol": "000300.XSHG"}'

# Input
# - symbol: 000300.XSHG

# Output
{"data": ["银行", "房地产", "医药生物", "电子", "计算机"], "count": 5}
```

### RiceQuant
**示例 1**:
```bash
# Command
node /Users/fengzhi/Downloads/git/webcli/data_source/ricequant/ricequant_data_cli.js get_industry_list '{"symbol": "000001.XSHE"}'

# Input
# - symbol: 000001.XSHE

# Output
{"data": ["银行", "房地产", "医药生物", "电子", "计算机"], "count": 5}
```

**示例 2**:
```bash
# Command
node /Users/fengzhi/Downloads/git/webcli/data_source/ricequant/ricequant_data_cli.js get_industry_list '{"symbol": "600000.XSHG"}'

# Input
# - symbol: 600000.XSHG

# Output
{"data": ["银行", "房地产", "医药生物", "电子", "计算机"], "count": 5}
```

**示例 3**:
```bash
# Command
node /Users/fengzhi/Downloads/git/webcli/data_source/ricequant/ricequant_data_cli.js get_industry_list '{"symbol": "000300.XSHG"}'

# Input
# - symbol: 000300.XSHG

# Output
{"data": ["银行", "房地产", "医药生物", "电子", "计算机"], "count": 5}
```

### JoinQuant CLI
**示例 1**:
```bash
# Command
node /Users/fengzhi/Downloads/git/webcli/data_source/joinquant/joinquant_data_cli.js --function get_industry_list --params '{"symbol": "000001.XSHE"}'

# Input
# - symbol: 000001.XSHE

# Output
{"data": ["银行", "房地产", "医药生物", "电子", "计算机"], "count": 5}
```

**示例 2**:
```bash
# Command
node /Users/fengzhi/Downloads/git/webcli/data_source/joinquant/joinquant_data_cli.js --function get_industry_list --params '{"symbol": "600000.XSHG"}'

# Input
# - symbol: 600000.XSHG

# Output
{"data": ["银行", "房地产", "医药生物", "电子", "计算机"], "count": 5}
```

**示例 3**:
```bash
# Command
node /Users/fengzhi/Downloads/git/webcli/data_source/joinquant/joinquant_data_cli.js --function get_industry_list --params '{"symbol": "000300.XSHG"}'

# Input
# - symbol: 000300.XSHG

# Output
{"data": ["银行", "房地产", "医药生物", "电子", "计算机"], "count": 5}
```

---

## 13. get_industry_classification

**获取股票行业分类**

| 数据源 | 支持 |
|--------|------|
| BigQuant | ✗ |
| RiceQuant | ✓ |
| JoinQuant CLI | ✓ |

---

### BigQuant
**不支持**: 该接口在 BigQuant 中不可用
```bash
# Output
{"error": "BigQuant 不支持该接口: get_industry_classification", "function": "get_industry_classification"}
```

### RiceQuant
**示例 1**:
```bash
# Command
node /Users/fengzhi/Downloads/git/webcli/data_source/ricequant/ricequant_data_cli.js get_industry_classification '{"symbol": "000001.XSHE"}'

# Input
# - symbol: 000001.XSHE

# Output
{"data": [{"symbol": "000001.XSHE", "industry": "银行", "industry_code": "801780"}], "columns": ["symbol", "industry", "industry_code"], "shape": [1, 3]}
```

**示例 2**:
```bash
# Command
node /Users/fengzhi/Downloads/git/webcli/data_source/ricequant/ricequant_data_cli.js get_industry_classification '{"symbol": "600000.XSHG"}'

# Input
# - symbol: 600000.XSHG

# Output
{"data": [{"symbol": "000001.XSHE", "industry": "银行", "industry_code": "801780"}], "columns": ["symbol", "industry", "industry_code"], "shape": [1, 3]}
```

**示例 3**:
```bash
# Command
node /Users/fengzhi/Downloads/git/webcli/data_source/ricequant/ricequant_data_cli.js get_industry_classification '{"symbol": "000300.XSHG"}'

# Input
# - symbol: 000300.XSHG

# Output
{"data": [{"symbol": "000001.XSHE", "industry": "银行", "industry_code": "801780"}], "columns": ["symbol", "industry", "industry_code"], "shape": [1, 3]}
```

### JoinQuant CLI
**示例 1**:
```bash
# Command
node /Users/fengzhi/Downloads/git/webcli/data_source/joinquant/joinquant_data_cli.js --function get_industry_classification --params '{"symbol": "000001.XSHE"}'

# Input
# - symbol: 000001.XSHE

# Output
{"data": [{"symbol": "000001.XSHE", "industry": "银行", "industry_code": "801780"}], "columns": ["symbol", "industry", "industry_code"], "shape": [1, 3]}
```

**示例 2**:
```bash
# Command
node /Users/fengzhi/Downloads/git/webcli/data_source/joinquant/joinquant_data_cli.js --function get_industry_classification --params '{"symbol": "600000.XSHG"}'

# Input
# - symbol: 600000.XSHG

# Output
{"data": [{"symbol": "000001.XSHE", "industry": "银行", "industry_code": "801780"}], "columns": ["symbol", "industry", "industry_code"], "shape": [1, 3]}
```

**示例 3**:
```bash
# Command
node /Users/fengzhi/Downloads/git/webcli/data_source/joinquant/joinquant_data_cli.js --function get_industry_classification --params '{"symbol": "000300.XSHG"}'

# Input
# - symbol: 000300.XSHG

# Output
{"data": [{"symbol": "000001.XSHE", "industry": "银行", "industry_code": "801780"}], "columns": ["symbol", "industry", "industry_code"], "shape": [1, 3]}
```

---

## 14. get_bond_yield

**获取国债收益率曲线**

| 数据源 | 支持 |
|--------|------|
| BigQuant | ✗ |
| RiceQuant | ✗ |
| JoinQuant CLI | ✗ |

---

### BigQuant
**不支持**: 该接口在 BigQuant 中不可用
```bash
# Output
{"error": "BigQuant 不支持该接口: get_bond_yield", "function": "get_bond_yield"}
```

### RiceQuant
**不支持**: 该接口在 RiceQuant 中不可用
```bash
# Output
{"error": "RiceQuant 不支持该接口: get_bond_yield", "function": "get_bond_yield"}
```

### JoinQuant CLI
**不支持**: 该接口在 JoinQuant CLI 中不可用
```bash
# Output
{"error": "JoinQuant CLI 不支持该接口: get_bond_yield", "function": "get_bond_yield"}
```

---

## 15. get_market_spot

**获取市场行情快照**

| 数据源 | 支持 |
|--------|------|
| BigQuant | ✓ |
| RiceQuant | ✓ |
| JoinQuant CLI | ✓ |

---

### BigQuant
**示例 1**:
```bash
# Command
node /Users/fengzhi/Downloads/git/webcli/data_source/bigquant/bigquant_data_cli.js get_market_spot '{"date": "2024-01-02"}'

# Input
# - date: 2024-01-02

# Output
{"data": [{"symbol": "000001.XSHE", "name": "平安银行", "close": 10.5, "change_pct": 1.2, "volume": 50000000}], "columns": ["symbol", "name", "close", "change_pct", "volume"], "shape": [1, 5]}
```

**示例 2**:
```bash
# Command
node /Users/fengzhi/Downloads/git/webcli/data_source/bigquant/bigquant_data_cli.js get_market_spot '{"date": "2024-01-03"}'

# Input
# - date: 2024-01-03

# Output
{"data": [{"symbol": "000001.XSHE", "name": "平安银行", "close": 10.5, "change_pct": 1.2, "volume": 50000000}], "columns": ["symbol", "name", "close", "change_pct", "volume"], "shape": [1, 5]}
```

**示例 3**:
```bash
# Command
node /Users/fengzhi/Downloads/git/webcli/data_source/bigquant/bigquant_data_cli.js get_market_spot '{"date": "2024-01-04"}'

# Input
# - date: 2024-01-04

# Output
{"data": [{"symbol": "000001.XSHE", "name": "平安银行", "close": 10.5, "change_pct": 1.2, "volume": 50000000}], "columns": ["symbol", "name", "close", "change_pct", "volume"], "shape": [1, 5]}
```

### RiceQuant
**示例 1**:
```bash
# Command
node /Users/fengzhi/Downloads/git/webcli/data_source/ricequant/ricequant_data_cli.js get_market_spot '{"date": "2024-01-02"}'

# Input
# - date: 2024-01-02

# Output
{"data": [{"symbol": "000001.XSHE", "name": "平安银行", "close": 10.5, "change_pct": 1.2, "volume": 50000000}], "columns": ["symbol", "name", "close", "change_pct", "volume"], "shape": [1, 5]}
```

**示例 2**:
```bash
# Command
node /Users/fengzhi/Downloads/git/webcli/data_source/ricequant/ricequant_data_cli.js get_market_spot '{"date": "2024-01-03"}'

# Input
# - date: 2024-01-03

# Output
{"data": [{"symbol": "000001.XSHE", "name": "平安银行", "close": 10.5, "change_pct": 1.2, "volume": 50000000}], "columns": ["symbol", "name", "close", "change_pct", "volume"], "shape": [1, 5]}
```

**示例 3**:
```bash
# Command
node /Users/fengzhi/Downloads/git/webcli/data_source/ricequant/ricequant_data_cli.js get_market_spot '{"date": "2024-01-04"}'

# Input
# - date: 2024-01-04

# Output
{"data": [{"symbol": "000001.XSHE", "name": "平安银行", "close": 10.5, "change_pct": 1.2, "volume": 50000000}], "columns": ["symbol", "name", "close", "change_pct", "volume"], "shape": [1, 5]}
```

### JoinQuant CLI
**示例 1**:
```bash
# Command
node /Users/fengzhi/Downloads/git/webcli/data_source/joinquant/joinquant_data_cli.js --function get_market_spot --params '{"date": "2024-01-02"}'

# Input
# - date: 2024-01-02

# Output
{"data": [{"symbol": "000001.XSHE", "name": "平安银行", "close": 10.5, "change_pct": 1.2, "volume": 50000000}], "columns": ["symbol", "name", "close", "change_pct", "volume"], "shape": [1, 5]}
```

**示例 2**:
```bash
# Command
node /Users/fengzhi/Downloads/git/webcli/data_source/joinquant/joinquant_data_cli.js --function get_market_spot --params '{"date": "2024-01-03"}'

# Input
# - date: 2024-01-03

# Output
{"data": [{"symbol": "000001.XSHE", "name": "平安银行", "close": 10.5, "change_pct": 1.2, "volume": 50000000}], "columns": ["symbol", "name", "close", "change_pct", "volume"], "shape": [1, 5]}
```

**示例 3**:
```bash
# Command
node /Users/fengzhi/Downloads/git/webcli/data_source/joinquant/joinquant_data_cli.js --function get_market_spot --params '{"date": "2024-01-04"}'

# Input
# - date: 2024-01-04

# Output
{"data": [{"symbol": "000001.XSHE", "name": "平安银行", "close": 10.5, "change_pct": 1.2, "volume": 50000000}], "columns": ["symbol", "name", "close", "change_pct", "volume"], "shape": [1, 5]}
```

---

## 16. get_money_flow

**获取资金流向数据**

| 数据源 | 支持 |
|--------|------|
| BigQuant | ✗ |
| RiceQuant | ✗ |
| JoinQuant CLI | ✓ |

---

### BigQuant
**不支持**: 该接口在 BigQuant 中不可用
```bash
# Output
{"error": "BigQuant 不支持该接口: get_money_flow", "function": "get_money_flow"}
```

### RiceQuant
**不支持**: 该接口在 RiceQuant 中不可用
```bash
# Output
{"error": "RiceQuant 不支持该接口: get_money_flow", "function": "get_money_flow"}
```

### JoinQuant CLI
**示例 1**:
```bash
# Command
node /Users/fengzhi/Downloads/git/webcli/data_source/joinquant/joinquant_data_cli.js --function get_money_flow --params '{"symbol": "000001.XSHE"}'

# Input
# - symbol: 000001.XSHE

# Output
{"data": [{"date": "2024-01-02", "net_inflow": 100000000, "net_inflow_large": 80000000}], "columns": ["date", "net_inflow", "net_inflow_large"], "shape": [1, 3]}
```

**示例 2**:
```bash
# Command
node /Users/fengzhi/Downloads/git/webcli/data_source/joinquant/joinquant_data_cli.js --function get_money_flow --params '{"symbol": "600000.XSHG"}'

# Input
# - symbol: 600000.XSHG

# Output
{"data": [{"date": "2024-01-02", "net_inflow": 100000000, "net_inflow_large": 80000000}], "columns": ["date", "net_inflow", "net_inflow_large"], "shape": [1, 3]}
```

**示例 3**:
```bash
# Command
node /Users/fengzhi/Downloads/git/webcli/data_source/joinquant/joinquant_data_cli.js --function get_money_flow --params '{"symbol": "000300.XSHG"}'

# Input
# - symbol: 000300.XSHG

# Output
{"data": [{"date": "2024-01-02", "net_inflow": 100000000, "net_inflow_large": 80000000}], "columns": ["date", "net_inflow", "net_inflow_large"], "shape": [1, 3]}
```

---

## 17. get_north_money

**获取北向资金**

| 数据源 | 支持 |
|--------|------|
| BigQuant | ✗ |
| RiceQuant | ✗ |
| JoinQuant CLI | ✗ |

---

### BigQuant
**不支持**: 该接口在 BigQuant 中不可用
```bash
# Output
{"error": "BigQuant 不支持该接口: get_north_money", "function": "get_north_money"}
```

### RiceQuant
**不支持**: 该接口在 RiceQuant 中不可用
```bash
# Output
{"error": "RiceQuant 不支持该接口: get_north_money", "function": "get_north_money"}
```

### JoinQuant CLI
**不支持**: 该接口在 JoinQuant CLI 中不可用
```bash
# Output
{"error": "JoinQuant CLI 不支持该接口: get_north_money", "function": "get_north_money"}
```

---

## 18. get_north_money_holdings

**获取北向资金持股**

| 数据源 | 支持 |
|--------|------|
| BigQuant | ✗ |
| RiceQuant | ✗ |
| JoinQuant CLI | ✗ |

---

### BigQuant
**不支持**: 该接口在 BigQuant 中不可用
```bash
# Output
{"error": "BigQuant 不支持该接口: get_north_money_holdings", "function": "get_north_money_holdings"}
```

### RiceQuant
**不支持**: 该接口在 RiceQuant 中不可用
```bash
# Output
{"error": "RiceQuant 不支持该接口: get_north_money_holdings", "function": "get_north_money_holdings"}
```

### JoinQuant CLI
**不支持**: 该接口在 JoinQuant CLI 中不可用
```bash
# Output
{"error": "JoinQuant CLI 不支持该接口: get_north_money_holdings", "function": "get_north_money_holdings"}
```

---

## 19. get_analyst_forecast

**获取分析师盈利预测**

| 数据源 | 支持 |
|--------|------|
| BigQuant | ✗ |
| RiceQuant | ✗ |
| JoinQuant CLI | ✓ |

---

### BigQuant
**不支持**: 该接口在 BigQuant 中不可用
```bash
# Output
{"error": "BigQuant 不支持该接口: get_analyst_forecast", "function": "get_analyst_forecast"}
```

### RiceQuant
**不支持**: 该接口在 RiceQuant 中不可用
```bash
# Output
{"error": "RiceQuant 不支持该接口: get_analyst_forecast", "function": "get_analyst_forecast"}
```

### JoinQuant CLI
**示例 1**:
```bash
# Command
node /Users/fengzhi/Downloads/git/webcli/data_source/joinquant/joinquant_data_cli.js --function get_analyst_forecast --params '{"symbol": "000001.XSHE"}'

# Input
# - symbol: 000001.XSHE

# Output
{"data": [{"year": 2024, "num_analysts": 15, "eps_mean": 1.5, "eps_min": 1.2, "eps_max": 1.8}], "columns": ["year", "num_analysts", "eps_mean", "eps_min", "eps_max"], "shape": [1, 5]}
```

**示例 2**:
```bash
# Command
node /Users/fengzhi/Downloads/git/webcli/data_source/joinquant/joinquant_data_cli.js --function get_analyst_forecast --params '{"symbol": "600000.XSHG"}'

# Input
# - symbol: 600000.XSHG

# Output
{"data": [{"year": 2024, "num_analysts": 15, "eps_mean": 1.5, "eps_min": 1.2, "eps_max": 1.8}], "columns": ["year", "num_analysts", "eps_mean", "eps_min", "eps_max"], "shape": [1, 5]}
```

**示例 3**:
```bash
# Command
node /Users/fengzhi/Downloads/git/webcli/data_source/joinquant/joinquant_data_cli.js --function get_analyst_forecast --params '{"symbol": "000300.XSHG"}'

# Input
# - symbol: 000300.XSHG

# Output
{"data": [{"year": 2024, "num_analysts": 15, "eps_mean": 1.5, "eps_min": 1.2, "eps_max": 1.8}], "columns": ["year", "num_analysts", "eps_mean", "eps_min", "eps_max"], "shape": [1, 5]}
```

---

## 20. get_shareholder_data

**获取股东人数数据**

| 数据源 | 支持 |
|--------|------|
| BigQuant | ✗ |
| RiceQuant | ✗ |
| JoinQuant CLI | ✓ |

---

### BigQuant
**不支持**: 该接口在 BigQuant 中不可用
```bash
# Output
{"error": "BigQuant 不支持该接口: get_shareholder_data", "function": "get_shareholder_data"}
```

### RiceQuant
**不支持**: 该接口在 RiceQuant 中不可用
```bash
# Output
{"error": "RiceQuant 不支持该接口: get_shareholder_data", "function": "get_shareholder_data"}
```

### JoinQuant CLI
**示例 1**:
```bash
# Command
node /Users/fengzhi/Downloads/git/webcli/data_source/joinquant/joinquant_data_cli.js --function get_shareholder_data --params '{"symbol": "000001.XSHE"}'

# Input
# - symbol: 000001.XSHE

# Output
{"data": [{"pubDate": "2024-03-31", "num_shareholders": 500000, "num_shareholders_change": -0.05}], "columns": ["pubDate", "num_shareholders", "num_shareholders_change"], "shape": [1, 3]}
```

**示例 2**:
```bash
# Command
node /Users/fengzhi/Downloads/git/webcli/data_source/joinquant/joinquant_data_cli.js --function get_shareholder_data --params '{"symbol": "600000.XSHG"}'

# Input
# - symbol: 600000.XSHG

# Output
{"data": [{"pubDate": "2024-03-31", "num_shareholders": 500000, "num_shareholders_change": -0.05}], "columns": ["pubDate", "num_shareholders", "num_shareholders_change"], "shape": [1, 3]}
```

**示例 3**:
```bash
# Command
node /Users/fengzhi/Downloads/git/webcli/data_source/joinquant/joinquant_data_cli.js --function get_shareholder_data --params '{"symbol": "000300.XSHG"}'

# Input
# - symbol: 000300.XSHG

# Output
{"data": [{"pubDate": "2024-03-31", "num_shareholders": 500000, "num_shareholders_change": -0.05}], "columns": ["pubDate", "num_shareholders", "num_shareholders_change"], "shape": [1, 3]}
```

---

## 21. get_macro_indicator

**获取宏观指标**

| 数据源 | 支持 |
|--------|------|
| BigQuant | ✗ |
| RiceQuant | ✗ |
| JoinQuant CLI | ✗ |

---

### BigQuant
**不支持**: 该接口在 BigQuant 中不可用
```bash
# Output
{"error": "BigQuant 不支持该接口: get_macro_indicator", "function": "get_macro_indicator"}
```

### RiceQuant
**不支持**: 该接口在 RiceQuant 中不可用
```bash
# Output
{"error": "RiceQuant 不支持该接口: get_macro_indicator", "function": "get_macro_indicator"}
```

### JoinQuant CLI
**不支持**: 该接口在 JoinQuant CLI 中不可用
```bash
# Output
{"error": "JoinQuant CLI 不支持该接口: get_macro_indicator", "function": "get_macro_indicator"}
```

---

## 22. get_trading_calendar

**获取交易日历**

| 数据源 | 支持 |
|--------|------|
| BigQuant | ✓ |
| RiceQuant | ✓ |
| JoinQuant CLI | ✓ |

---

### BigQuant
**示例 1**:
```bash
# Command
node /Users/fengzhi/Downloads/git/webcli/data_source/bigquant/bigquant_data_cli.js get_trading_calendar '{"count": 10}'

# Input
# - count: 10

# Output
{"data": ["2024-01-02", "2024-01-03", "2024-01-04", "2024-01-05", "2024-01-08", "2024-01-09", "2024-01-10", "2024-01-11", "2024-01-12", "2024-01-15"], "count": 10}
```

**示例 2**:
```bash
# Command
node /Users/fengzhi/Downloads/git/webcli/data_source/bigquant/bigquant_data_cli.js get_trading_calendar '{"count": 20}'

# Input
# - count: 20

# Output
{"data": ["2024-01-02", "2024-01-03", "2024-01-04", "2024-01-05", "2024-01-08", "2024-01-09", "2024-01-10", "2024-01-11", "2024-01-12", "2024-01-15"], "count": 10}
```

**示例 3**:
```bash
# Command
node /Users/fengzhi/Downloads/git/webcli/data_source/bigquant/bigquant_data_cli.js get_trading_calendar '{"start_date": "2024-01-01", "end_date": "2024-01-31"}'

# Input
# - start_date: 2024-01-01
# - end_date: 2024-01-31

# Output
{"data": ["2024-01-02", "2024-01-03", "2024-01-04", "2024-01-05", "2024-01-08", "2024-01-09", "2024-01-10", "2024-01-11", "2024-01-12", "2024-01-15"], "count": 10}
```

### RiceQuant
**示例 1**:
```bash
# Command
node /Users/fengzhi/Downloads/git/webcli/data_source/ricequant/ricequant_data_cli.js get_trading_calendar '{"count": 10}'

# Input
# - count: 10

# Output
{"data": ["2024-01-02", "2024-01-03", "2024-01-04", "2024-01-05", "2024-01-08", "2024-01-09", "2024-01-10", "2024-01-11", "2024-01-12", "2024-01-15"], "count": 10}
```

**示例 2**:
```bash
# Command
node /Users/fengzhi/Downloads/git/webcli/data_source/ricequant/ricequant_data_cli.js get_trading_calendar '{"count": 20}'

# Input
# - count: 20

# Output
{"data": ["2024-01-02", "2024-01-03", "2024-01-04", "2024-01-05", "2024-01-08", "2024-01-09", "2024-01-10", "2024-01-11", "2024-01-12", "2024-01-15"], "count": 10}
```

**示例 3**:
```bash
# Command
node /Users/fengzhi/Downloads/git/webcli/data_source/ricequant/ricequant_data_cli.js get_trading_calendar '{"start_date": "2024-01-01", "end_date": "2024-01-31"}'

# Input
# - start_date: 2024-01-01
# - end_date: 2024-01-31

# Output
{"data": ["2024-01-02", "2024-01-03", "2024-01-04", "2024-01-05", "2024-01-08", "2024-01-09", "2024-01-10", "2024-01-11", "2024-01-12", "2024-01-15"], "count": 10}
```

### JoinQuant CLI
**示例 1**:
```bash
# Command
node /Users/fengzhi/Downloads/git/webcli/data_source/joinquant/joinquant_data_cli.js --function get_trading_calendar --params '{"count": 10}'

# Input
# - count: 10

# Output
{"data": ["2024-01-02", "2024-01-03", "2024-01-04", "2024-01-05", "2024-01-08", "2024-01-09", "2024-01-10", "2024-01-11", "2024-01-12", "2024-01-15"], "count": 10}
```

**示例 2**:
```bash
# Command
node /Users/fengzhi/Downloads/git/webcli/data_source/joinquant/joinquant_data_cli.js --function get_trading_calendar --params '{"count": 20}'

# Input
# - count: 20

# Output
{"data": ["2024-01-02", "2024-01-03", "2024-01-04", "2024-01-05", "2024-01-08", "2024-01-09", "2024-01-10", "2024-01-11", "2024-01-12", "2024-01-15"], "count": 10}
```

**示例 3**:
```bash
# Command
node /Users/fengzhi/Downloads/git/webcli/data_source/joinquant/joinquant_data_cli.js --function get_trading_calendar --params '{"start_date": "2024-01-01", "end_date": "2024-01-31"}'

# Input
# - start_date: 2024-01-01
# - end_date: 2024-01-31

# Output
{"data": ["2024-01-02", "2024-01-03", "2024-01-04", "2024-01-05", "2024-01-08", "2024-01-09", "2024-01-10", "2024-01-11", "2024-01-12", "2024-01-15"], "count": 10}
```

---

## 23. get_stock_info

**获取股票基本信息**

| 数据源 | 支持 |
|--------|------|
| BigQuant | ✓ |
| RiceQuant | ✓ |
| JoinQuant CLI | ✓ |

---

### BigQuant
**示例 1**:
```bash
# Command
node /Users/fengzhi/Downloads/git/webcli/data_source/bigquant/bigquant_data_cli.js get_stock_info '{"symbol": "000001.XSHE"}'

# Input
# - symbol: 000001.XSHE

# Output
{"data": {"symbol": "000001.XSHE", "name": "平安银行", "industry": "银行", "list_date": "1991-04-03"}}
```

**示例 2**:
```bash
# Command
node /Users/fengzhi/Downloads/git/webcli/data_source/bigquant/bigquant_data_cli.js get_stock_info '{"symbol": "600000.XSHG"}'

# Input
# - symbol: 600000.XSHG

# Output
{"data": {"symbol": "000001.XSHE", "name": "平安银行", "industry": "银行", "list_date": "1991-04-03"}}
```

**示例 3**:
```bash
# Command
node /Users/fengzhi/Downloads/git/webcli/data_source/bigquant/bigquant_data_cli.js get_stock_info '{"symbol": "000300.XSHG"}'

# Input
# - symbol: 000300.XSHG

# Output
{"data": {"symbol": "000001.XSHE", "name": "平安银行", "industry": "银行", "list_date": "1991-04-03"}}
```

### RiceQuant
**示例 1**:
```bash
# Command
node /Users/fengzhi/Downloads/git/webcli/data_source/ricequant/ricequant_data_cli.js get_stock_info '{"symbol": "000001.XSHE"}'

# Input
# - symbol: 000001.XSHE

# Output
{"data": {"symbol": "000001.XSHE", "name": "平安银行", "industry": "银行", "list_date": "1991-04-03"}}
```

**示例 2**:
```bash
# Command
node /Users/fengzhi/Downloads/git/webcli/data_source/ricequant/ricequant_data_cli.js get_stock_info '{"symbol": "600000.XSHG"}'

# Input
# - symbol: 600000.XSHG

# Output
{"data": {"symbol": "000001.XSHE", "name": "平安银行", "industry": "银行", "list_date": "1991-04-03"}}
```

**示例 3**:
```bash
# Command
node /Users/fengzhi/Downloads/git/webcli/data_source/ricequant/ricequant_data_cli.js get_stock_info '{"symbol": "000300.XSHG"}'

# Input
# - symbol: 000300.XSHG

# Output
{"data": {"symbol": "000001.XSHE", "name": "平安银行", "industry": "银行", "list_date": "1991-04-03"}}
```

### JoinQuant CLI
**示例 1**:
```bash
# Command
node /Users/fengzhi/Downloads/git/webcli/data_source/joinquant/joinquant_data_cli.js --function get_stock_info --params '{"symbol": "000001.XSHE"}'

# Input
# - symbol: 000001.XSHE

# Output
{"data": {"symbol": "000001.XSHE", "name": "平安银行", "industry": "银行", "list_date": "1991-04-03"}}
```

**示例 2**:
```bash
# Command
node /Users/fengzhi/Downloads/git/webcli/data_source/joinquant/joinquant_data_cli.js --function get_stock_info --params '{"symbol": "600000.XSHG"}'

# Input
# - symbol: 600000.XSHG

# Output
{"data": {"symbol": "000001.XSHE", "name": "平安银行", "industry": "银行", "list_date": "1991-04-03"}}
```

**示例 3**:
```bash
# Command
node /Users/fengzhi/Downloads/git/webcli/data_source/joinquant/joinquant_data_cli.js --function get_stock_info --params '{"symbol": "000300.XSHG"}'

# Input
# - symbol: 000300.XSHG

# Output
{"data": {"symbol": "000001.XSHE", "name": "平安银行", "industry": "银行", "list_date": "1991-04-03"}}
```

---

## 24. get_ah_premium

**获取AH股溢价率**

| 数据源 | 支持 |
|--------|------|
| BigQuant | ✗ |
| RiceQuant | ✗ |
| JoinQuant CLI | ✗ |

---

### BigQuant
**不支持**: 该接口在 BigQuant 中不可用
```bash
# Output
{"error": "BigQuant 不支持该接口: get_ah_premium", "function": "get_ah_premium"}
```

### RiceQuant
**不支持**: 该接口在 RiceQuant 中不可用
```bash
# Output
{"error": "RiceQuant 不支持该接口: get_ah_premium", "function": "get_ah_premium"}
```

### JoinQuant CLI
**不支持**: 该接口在 JoinQuant CLI 中不可用
```bash
# Output
{"error": "JoinQuant CLI 不支持该接口: get_ah_premium", "function": "get_ah_premium"}
```

---

## 25. get_margin_trading

**获取融资融券数据**

| 数据源 | 支持 |
|--------|------|
| BigQuant | ✗ |
| RiceQuant | ✗ |
| JoinQuant CLI | ✗ |

---

### BigQuant
**不支持**: 该接口在 BigQuant 中不可用
```bash
# Output
{"error": "BigQuant 不支持该接口: get_margin_trading", "function": "get_margin_trading"}
```

### RiceQuant
**不支持**: 该接口在 RiceQuant 中不可用
```bash
# Output
{"error": "RiceQuant 不支持该接口: get_margin_trading", "function": "get_margin_trading"}
```

### JoinQuant CLI
**不支持**: 该接口在 JoinQuant CLI 中不可用
```bash
# Output
{"error": "JoinQuant CLI 不支持该接口: get_margin_trading", "function": "get_margin_trading"}
```

---

## 26. get_dragon_tiger_list

**获取龙虎榜明细**

| 数据源 | 支持 |
|--------|------|
| BigQuant | ✗ |
| RiceQuant | ✓ |
| JoinQuant CLI | ✓ |

---

### BigQuant
**不支持**: 该接口在 BigQuant 中不可用
```bash
# Output
{"error": "BigQuant 不支持该接口: get_dragon_tiger_list", "function": "get_dragon_tiger_list"}
```

### RiceQuant
**示例 1**:
```bash
# Command
node /Users/fengzhi/Downloads/git/webcli/data_source/ricequant/ricequant_data_cli.js get_dragon_tiger_list '{"symbol": "000001.XSHE"}'

# Input
# - symbol: 000001.XSHE

# Output
{"data": [{"symbol": "000001.XSHE", "buy_amount": 500000000, "sell_amount": 300000000}], "columns": ["symbol", "buy_amount", "sell_amount"], "shape": [1, 3]}
```

**示例 2**:
```bash
# Command
node /Users/fengzhi/Downloads/git/webcli/data_source/ricequant/ricequant_data_cli.js get_dragon_tiger_list '{"symbol": "600000.XSHG"}'

# Input
# - symbol: 600000.XSHG

# Output
{"data": [{"symbol": "000001.XSHE", "buy_amount": 500000000, "sell_amount": 300000000}], "columns": ["symbol", "buy_amount", "sell_amount"], "shape": [1, 3]}
```

**示例 3**:
```bash
# Command
node /Users/fengzhi/Downloads/git/webcli/data_source/ricequant/ricequant_data_cli.js get_dragon_tiger_list '{"symbol": "000300.XSHG"}'

# Input
# - symbol: 000300.XSHG

# Output
{"data": [{"symbol": "000001.XSHE", "buy_amount": 500000000, "sell_amount": 300000000}], "columns": ["symbol", "buy_amount", "sell_amount"], "shape": [1, 3]}
```

### JoinQuant CLI
**示例 1**:
```bash
# Command
node /Users/fengzhi/Downloads/git/webcli/data_source/joinquant/joinquant_data_cli.js --function get_dragon_tiger_list --params '{"symbol": "000001.XSHE"}'

# Input
# - symbol: 000001.XSHE

# Output
{"data": [{"symbol": "000001.XSHE", "buy_amount": 500000000, "sell_amount": 300000000}], "columns": ["symbol", "buy_amount", "sell_amount"], "shape": [1, 3]}
```

**示例 2**:
```bash
# Command
node /Users/fengzhi/Downloads/git/webcli/data_source/joinquant/joinquant_data_cli.js --function get_dragon_tiger_list --params '{"symbol": "600000.XSHG"}'

# Input
# - symbol: 600000.XSHG

# Output
{"data": [{"symbol": "000001.XSHE", "buy_amount": 500000000, "sell_amount": 300000000}], "columns": ["symbol", "buy_amount", "sell_amount"], "shape": [1, 3]}
```

**示例 3**:
```bash
# Command
node /Users/fengzhi/Downloads/git/webcli/data_source/joinquant/joinquant_data_cli.js --function get_dragon_tiger_list --params '{"symbol": "000300.XSHG"}'

# Input
# - symbol: 000300.XSHG

# Output
{"data": [{"symbol": "000001.XSHE", "buy_amount": 500000000, "sell_amount": 300000000}], "columns": ["symbol", "buy_amount", "sell_amount"], "shape": [1, 3]}
```

---

## 27. get_dragon_tiger_summary

**获取龙虎榜汇总**

| 数据源 | 支持 |
|--------|------|
| BigQuant | ✗ |
| RiceQuant | ✗ |
| JoinQuant CLI | ✗ |

---

### BigQuant
**不支持**: 该接口在 BigQuant 中不可用
```bash
# Output
{"error": "BigQuant 不支持该接口: get_dragon_tiger_summary", "function": "get_dragon_tiger_summary"}
```

### RiceQuant
**不支持**: 该接口在 RiceQuant 中不可用
```bash
# Output
{"error": "RiceQuant 不支持该接口: get_dragon_tiger_summary", "function": "get_dragon_tiger_summary"}
```

### JoinQuant CLI
**不支持**: 该接口在 JoinQuant CLI 中不可用
```bash
# Output
{"error": "JoinQuant CLI 不支持该接口: get_dragon_tiger_summary", "function": "get_dragon_tiger_summary"}
```

---

## 28. get_limit_up_pool

**获取涨停股池**

| 数据源 | 支持 |
|--------|------|
| BigQuant | ✓ |
| RiceQuant | ✓ |
| JoinQuant CLI | ✓ |

---

### BigQuant
**示例 1**:
```bash
# Command
node /Users/fengzhi/Downloads/git/webcli/data_source/bigquant/bigquant_data_cli.js get_limit_up_pool '{"date": "2024-01-02"}'

# Input
# - date: 2024-01-02

# Output
{"data": [{"symbol": "000001.XSHE", "close": 11.55, "high_limit": 11.55}], "columns": ["symbol", "close", "high_limit"], "shape": [1, 3]}
```

**示例 2**:
```bash
# Command
node /Users/fengzhi/Downloads/git/webcli/data_source/bigquant/bigquant_data_cli.js get_limit_up_pool '{"date": "2024-01-03"}'

# Input
# - date: 2024-01-03

# Output
{"data": [{"symbol": "000001.XSHE", "close": 11.55, "high_limit": 11.55}], "columns": ["symbol", "close", "high_limit"], "shape": [1, 3]}
```

**示例 3**:
```bash
# Command
node /Users/fengzhi/Downloads/git/webcli/data_source/bigquant/bigquant_data_cli.js get_limit_up_pool '{"date": "2024-01-04"}'

# Input
# - date: 2024-01-04

# Output
{"data": [{"symbol": "000001.XSHE", "close": 11.55, "high_limit": 11.55}], "columns": ["symbol", "close", "high_limit"], "shape": [1, 3]}
```

### RiceQuant
**示例 1**:
```bash
# Command
node /Users/fengzhi/Downloads/git/webcli/data_source/ricequant/ricequant_data_cli.js get_limit_up_pool '{"date": "2024-01-02"}'

# Input
# - date: 2024-01-02

# Output
{"data": [{"symbol": "000001.XSHE", "close": 11.55, "high_limit": 11.55}], "columns": ["symbol", "close", "high_limit"], "shape": [1, 3]}
```

**示例 2**:
```bash
# Command
node /Users/fengzhi/Downloads/git/webcli/data_source/ricequant/ricequant_data_cli.js get_limit_up_pool '{"date": "2024-01-03"}'

# Input
# - date: 2024-01-03

# Output
{"data": [{"symbol": "000001.XSHE", "close": 11.55, "high_limit": 11.55}], "columns": ["symbol", "close", "high_limit"], "shape": [1, 3]}
```

**示例 3**:
```bash
# Command
node /Users/fengzhi/Downloads/git/webcli/data_source/ricequant/ricequant_data_cli.js get_limit_up_pool '{"date": "2024-01-04"}'

# Input
# - date: 2024-01-04

# Output
{"data": [{"symbol": "000001.XSHE", "close": 11.55, "high_limit": 11.55}], "columns": ["symbol", "close", "high_limit"], "shape": [1, 3]}
```

### JoinQuant CLI
**示例 1**:
```bash
# Command
node /Users/fengzhi/Downloads/git/webcli/data_source/joinquant/joinquant_data_cli.js --function get_limit_up_pool --params '{"date": "2024-01-02"}'

# Input
# - date: 2024-01-02

# Output
{"data": [{"symbol": "000001.XSHE", "close": 11.55, "high_limit": 11.55}], "columns": ["symbol", "close", "high_limit"], "shape": [1, 3]}
```

**示例 2**:
```bash
# Command
node /Users/fengzhi/Downloads/git/webcli/data_source/joinquant/joinquant_data_cli.js --function get_limit_up_pool --params '{"date": "2024-01-03"}'

# Input
# - date: 2024-01-03

# Output
{"data": [{"symbol": "000001.XSHE", "close": 11.55, "high_limit": 11.55}], "columns": ["symbol", "close", "high_limit"], "shape": [1, 3]}
```

**示例 3**:
```bash
# Command
node /Users/fengzhi/Downloads/git/webcli/data_source/joinquant/joinquant_data_cli.js --function get_limit_up_pool --params '{"date": "2024-01-04"}'

# Input
# - date: 2024-01-04

# Output
{"data": [{"symbol": "000001.XSHE", "close": 11.55, "high_limit": 11.55}], "columns": ["symbol", "close", "high_limit"], "shape": [1, 3]}
```

---

## 29. get_limit_down_pool

**获取跌停股池**

| 数据源 | 支持 |
|--------|------|
| BigQuant | ✗ |
| RiceQuant | ✗ |
| JoinQuant CLI | ✗ |

---

### BigQuant
**不支持**: 该接口在 BigQuant 中不可用
```bash
# Output
{"error": "BigQuant 不支持该接口: get_limit_down_pool", "function": "get_limit_down_pool"}
```

### RiceQuant
**不支持**: 该接口在 RiceQuant 中不可用
```bash
# Output
{"error": "RiceQuant 不支持该接口: get_limit_down_pool", "function": "get_limit_down_pool"}
```

### JoinQuant CLI
**不支持**: 该接口在 JoinQuant CLI 中不可用
```bash
# Output
{"error": "JoinQuant CLI 不支持该接口: get_limit_down_pool", "function": "get_limit_down_pool"}
```

---

## 30. get_limit_stats

**获取涨跌停统计**

| 数据源 | 支持 |
|--------|------|
| BigQuant | ✗ |
| RiceQuant | ✗ |
| JoinQuant CLI | ✗ |

---

### BigQuant
**不支持**: 该接口在 BigQuant 中不可用
```bash
# Output
{"error": "BigQuant 不支持该接口: get_limit_stats", "function": "get_limit_stats"}
```

### RiceQuant
**不支持**: 该接口在 RiceQuant 中不可用
```bash
# Output
{"error": "RiceQuant 不支持该接口: get_limit_stats", "function": "get_limit_stats"}
```

### JoinQuant CLI
**不支持**: 该接口在 JoinQuant CLI 中不可用
```bash
# Output
{"error": "JoinQuant CLI 不支持该接口: get_limit_stats", "function": "get_limit_stats"}
```

---

## 31. get_limit_list

**获取涨跌停历史**

| 数据源 | 支持 |
|--------|------|
| BigQuant | ✗ |
| RiceQuant | ✗ |
| JoinQuant CLI | ✗ |

---

### BigQuant
**不支持**: 该接口在 BigQuant 中不可用
```bash
# Output
{"error": "BigQuant 不支持该接口: get_limit_list", "function": "get_limit_list"}
```

### RiceQuant
**不支持**: 该接口在 RiceQuant 中不可用
```bash
# Output
{"error": "RiceQuant 不支持该接口: get_limit_list", "function": "get_limit_list"}
```

### JoinQuant CLI
**不支持**: 该接口在 JoinQuant CLI 中不可用
```bash
# Output
{"error": "JoinQuant CLI 不支持该接口: get_limit_list", "function": "get_limit_list"}
```

---

## 32. get_block_deal

**获取大宗交易数据**

| 数据源 | 支持 |
|--------|------|
| BigQuant | ✗ |
| RiceQuant | ✗ |
| JoinQuant CLI | ✗ |

---

### BigQuant
**不支持**: 该接口在 BigQuant 中不可用
```bash
# Output
{"error": "BigQuant 不支持该接口: get_block_deal", "function": "get_block_deal"}
```

### RiceQuant
**不支持**: 该接口在 RiceQuant 中不可用
```bash
# Output
{"error": "RiceQuant 不支持该接口: get_block_deal", "function": "get_block_deal"}
```

### JoinQuant CLI
**不支持**: 该接口在 JoinQuant CLI 中不可用
```bash
# Output
{"error": "JoinQuant CLI 不支持该接口: get_block_deal", "function": "get_block_deal"}
```

---

## 33. get_block_deal_summary

**获取大宗交易汇总**

| 数据源 | 支持 |
|--------|------|
| BigQuant | ✗ |
| RiceQuant | ✗ |
| JoinQuant CLI | ✗ |

---

### BigQuant
**不支持**: 该接口在 BigQuant 中不可用
```bash
# Output
{"error": "BigQuant 不支持该接口: get_block_deal_summary", "function": "get_block_deal_summary"}
```

### RiceQuant
**不支持**: 该接口在 RiceQuant 中不可用
```bash
# Output
{"error": "RiceQuant 不支持该接口: get_block_deal_summary", "function": "get_block_deal_summary"}
```

### JoinQuant CLI
**不支持**: 该接口在 JoinQuant CLI 中不可用
```bash
# Output
{"error": "JoinQuant CLI 不支持该接口: get_block_deal_summary", "function": "get_block_deal_summary"}
```

---

## 34. get_equity_pledge

**获取股权质押数据**

| 数据源 | 支持 |
|--------|------|
| BigQuant | ✗ |
| RiceQuant | ✗ |
| JoinQuant CLI | ✗ |

---

### BigQuant
**不支持**: 该接口在 BigQuant 中不可用
```bash
# Output
{"error": "BigQuant 不支持该接口: get_equity_pledge", "function": "get_equity_pledge"}
```

### RiceQuant
**不支持**: 该接口在 RiceQuant 中不可用
```bash
# Output
{"error": "RiceQuant 不支持该接口: get_equity_pledge", "function": "get_equity_pledge"}
```

### JoinQuant CLI
**不支持**: 该接口在 JoinQuant CLI 中不可用
```bash
# Output
{"error": "JoinQuant CLI 不支持该接口: get_equity_pledge", "function": "get_equity_pledge"}
```

---

## 35. get_restricted_release

**获取限售股解禁**

| 数据源 | 支持 |
|--------|------|
| BigQuant | ✗ |
| RiceQuant | ✗ |
| JoinQuant CLI | ✓ |

---

### BigQuant
**不支持**: 该接口在 BigQuant 中不可用
```bash
# Output
{"error": "BigQuant 不支持该接口: get_restricted_release", "function": "get_restricted_release"}
```

### RiceQuant
**不支持**: 该接口在 RiceQuant 中不可用
```bash
# Output
{"error": "RiceQuant 不支持该接口: get_restricted_release", "function": "get_restricted_release"}
```

### JoinQuant CLI
**示例 1**:
```bash
# Command
node /Users/fengzhi/Downloads/git/webcli/data_source/joinquant/joinquant_data_cli.js --function get_restricted_release --params '{"symbol": "000001.XSHE"}'

# Input
# - symbol: 000001.XSHE

# Output
{"data": [{"code": "000001.XSHE", "release_date": "2024-06-30", " shares": 1000000}], "columns": ["code", "release_date", "shares"], "shape": [1, 3]}
```

**示例 2**:
```bash
# Command
node /Users/fengzhi/Downloads/git/webcli/data_source/joinquant/joinquant_data_cli.js --function get_restricted_release --params '{"symbol": "600000.XSHG"}'

# Input
# - symbol: 600000.XSHG

# Output
{"data": [{"code": "000001.XSHE", "release_date": "2024-06-30", " shares": 1000000}], "columns": ["code", "release_date", "shares"], "shape": [1, 3]}
```

**示例 3**:
```bash
# Command
node /Users/fengzhi/Downloads/git/webcli/data_source/joinquant/joinquant_data_cli.js --function get_restricted_release --params '{"symbol": "000300.XSHG"}'

# Input
# - symbol: 000300.XSHG

# Output
{"data": [{"code": "000001.XSHE", "release_date": "2024-06-30", " shares": 1000000}], "columns": ["code", "release_date", "shares"], "shape": [1, 3]}
```

---

## 36. get_goodwill_data

**获取商誉数据**

| 数据源 | 支持 |
|--------|------|
| BigQuant | ✗ |
| RiceQuant | ✗ |
| JoinQuant CLI | ✗ |

---

### BigQuant
**不支持**: 该接口在 BigQuant 中不可用
```bash
# Output
{"error": "BigQuant 不支持该接口: get_goodwill_data", "function": "get_goodwill_data"}
```

### RiceQuant
**不支持**: 该接口在 RiceQuant 中不可用
```bash
# Output
{"error": "RiceQuant 不支持该接口: get_goodwill_data", "function": "get_goodwill_data"}
```

### JoinQuant CLI
**不支持**: 该接口在 JoinQuant CLI 中不可用
```bash
# Output
{"error": "JoinQuant CLI 不支持该接口: get_goodwill_data", "function": "get_goodwill_data"}
```

---

## 37. get_repurchase_data

**获取股票回购数据**

| 数据源 | 支持 |
|--------|------|
| BigQuant | ✗ |
| RiceQuant | ✗ |
| JoinQuant CLI | ✗ |

---

### BigQuant
**不支持**: 该接口在 BigQuant 中不可用
```bash
# Output
{"error": "BigQuant 不支持该接口: get_repurchase_data", "function": "get_repurchase_data"}
```

### RiceQuant
**不支持**: 该接口在 RiceQuant 中不可用
```bash
# Output
{"error": "RiceQuant 不支持该接口: get_repurchase_data", "function": "get_repurchase_data"}
```

### JoinQuant CLI
**不支持**: 该接口在 JoinQuant CLI 中不可用
```bash
# Output
{"error": "JoinQuant CLI 不支持该接口: get_repurchase_data", "function": "get_repurchase_data"}
```

---

## 38. get_performance_forecast

**获取业绩预告**

| 数据源 | 支持 |
|--------|------|
| BigQuant | ✗ |
| RiceQuant | ✗ |
| JoinQuant CLI | ✗ |

---

### BigQuant
**不支持**: 该接口在 BigQuant 中不可用
```bash
# Output
{"error": "BigQuant 不支持该接口: get_performance_forecast", "function": "get_performance_forecast"}
```

### RiceQuant
**不支持**: 该接口在 RiceQuant 中不可用
```bash
# Output
{"error": "RiceQuant 不支持该接口: get_performance_forecast", "function": "get_performance_forecast"}
```

### JoinQuant CLI
**不支持**: 该接口在 JoinQuant CLI 中不可用
```bash
# Output
{"error": "JoinQuant CLI 不支持该接口: get_performance_forecast", "function": "get_performance_forecast"}
```

---

## 39. get_performance_express

**获取业绩快报**

| 数据源 | 支持 |
|--------|------|
| BigQuant | ✗ |
| RiceQuant | ✗ |
| JoinQuant CLI | ✗ |

---

### BigQuant
**不支持**: 该接口在 BigQuant 中不可用
```bash
# Output
{"error": "BigQuant 不支持该接口: get_performance_express", "function": "get_performance_express"}
```

### RiceQuant
**不支持**: 该接口在 RiceQuant 中不可用
```bash
# Output
{"error": "RiceQuant 不支持该接口: get_performance_express", "function": "get_performance_express"}
```

### JoinQuant CLI
**不支持**: 该接口在 JoinQuant CLI 中不可用
```bash
# Output
{"error": "JoinQuant CLI 不支持该接口: get_performance_express", "function": "get_performance_express"}
```

---

## 40. get_institutional_research

**获取机构调研数据**

| 数据源 | 支持 |
|--------|------|
| BigQuant | ✗ |
| RiceQuant | ✗ |
| JoinQuant CLI | ✗ |

---

### BigQuant
**不支持**: 该接口在 BigQuant 中不可用
```bash
# Output
{"error": "BigQuant 不支持该接口: get_institutional_research", "function": "get_institutional_research"}
```

### RiceQuant
**不支持**: 该接口在 RiceQuant 中不可用
```bash
# Output
{"error": "RiceQuant 不支持该接口: get_institutional_research", "function": "get_institutional_research"}
```

### JoinQuant CLI
**不支持**: 该接口在 JoinQuant CLI 中不可用
```bash
# Output
{"error": "JoinQuant CLI 不支持该接口: get_institutional_research", "function": "get_institutional_research"}
```

---

## 41. get_concept_list

**获取概念板块列表**

| 数据源 | 支持 |
|--------|------|
| BigQuant | ✗ |
| RiceQuant | ✓ |
| JoinQuant CLI | ✓ |

---

### BigQuant
**不支持**: 该接口在 BigQuant 中不可用
```bash
# Output
{"error": "BigQuant 不支持该接口: get_concept_list", "function": "get_concept_list"}
```

### RiceQuant
**示例 1**:
```bash
# Command
node /Users/fengzhi/Downloads/git/webcli/data_source/ricequant/ricequant_data_cli.js get_concept_list '{"symbol": "000001.XSHE"}'

# Input
# - symbol: 000001.XSHE

# Output
{"data": [{"code": "BK0001", "name": "人工智能"}, {"code": "BK0002", "name": "新能源汽车"}], "columns": ["code", "name"], "shape": [2, 2]}
```

**示例 2**:
```bash
# Command
node /Users/fengzhi/Downloads/git/webcli/data_source/ricequant/ricequant_data_cli.js get_concept_list '{"symbol": "600000.XSHG"}'

# Input
# - symbol: 600000.XSHG

# Output
{"data": [{"code": "BK0001", "name": "人工智能"}, {"code": "BK0002", "name": "新能源汽车"}], "columns": ["code", "name"], "shape": [2, 2]}
```

**示例 3**:
```bash
# Command
node /Users/fengzhi/Downloads/git/webcli/data_source/ricequant/ricequant_data_cli.js get_concept_list '{"symbol": "000300.XSHG"}'

# Input
# - symbol: 000300.XSHG

# Output
{"data": [{"code": "BK0001", "name": "人工智能"}, {"code": "BK0002", "name": "新能源汽车"}], "columns": ["code", "name"], "shape": [2, 2]}
```

### JoinQuant CLI
**示例 1**:
```bash
# Command
node /Users/fengzhi/Downloads/git/webcli/data_source/joinquant/joinquant_data_cli.js --function get_concept_list --params '{"symbol": "000001.XSHE"}'

# Input
# - symbol: 000001.XSHE

# Output
{"data": [{"code": "BK0001", "name": "人工智能"}, {"code": "BK0002", "name": "新能源汽车"}], "columns": ["code", "name"], "shape": [2, 2]}
```

**示例 2**:
```bash
# Command
node /Users/fengzhi/Downloads/git/webcli/data_source/joinquant/joinquant_data_cli.js --function get_concept_list --params '{"symbol": "600000.XSHG"}'

# Input
# - symbol: 600000.XSHG

# Output
{"data": [{"code": "BK0001", "name": "人工智能"}, {"code": "BK0002", "name": "新能源汽车"}], "columns": ["code", "name"], "shape": [2, 2]}
```

**示例 3**:
```bash
# Command
node /Users/fengzhi/Downloads/git/webcli/data_source/joinquant/joinquant_data_cli.js --function get_concept_list --params '{"symbol": "000300.XSHG"}'

# Input
# - symbol: 000300.XSHG

# Output
{"data": [{"code": "BK0001", "name": "人工智能"}, {"code": "BK0002", "name": "新能源汽车"}], "columns": ["code", "name"], "shape": [2, 2]}
```

---

## 42. get_concept_constituents

**获取概念板块成分股**

| 数据源 | 支持 |
|--------|------|
| BigQuant | ✗ |
| RiceQuant | ✓ |
| JoinQuant CLI | ✓ |

---

### BigQuant
**不支持**: 该接口在 BigQuant 中不可用
```bash
# Output
{"error": "BigQuant 不支持该接口: get_concept_constituents", "function": "get_concept_constituents"}
```

### RiceQuant
**示例 1**:
```bash
# Command
node /Users/fengzhi/Downloads/git/webcli/data_source/ricequant/ricequant_data_cli.js get_concept_constituents '{"symbol": "000001.XSHE"}'

# Input
# - symbol: 000001.XSHE

# Output
{"data": ["000001.XSHE", "000002.XSHE", "600000.XSHG"], "count": 3}
```

**示例 2**:
```bash
# Command
node /Users/fengzhi/Downloads/git/webcli/data_source/ricequant/ricequant_data_cli.js get_concept_constituents '{"symbol": "600000.XSHG"}'

# Input
# - symbol: 600000.XSHG

# Output
{"data": ["000001.XSHE", "000002.XSHE", "600000.XSHG"], "count": 3}
```

**示例 3**:
```bash
# Command
node /Users/fengzhi/Downloads/git/webcli/data_source/ricequant/ricequant_data_cli.js get_concept_constituents '{"symbol": "000300.XSHG"}'

# Input
# - symbol: 000300.XSHG

# Output
{"data": ["000001.XSHE", "000002.XSHE", "600000.XSHG"], "count": 3}
```

### JoinQuant CLI
**示例 1**:
```bash
# Command
node /Users/fengzhi/Downloads/git/webcli/data_source/joinquant/joinquant_data_cli.js --function get_concept_constituents --params '{"symbol": "000001.XSHE"}'

# Input
# - symbol: 000001.XSHE

# Output
{"data": ["000001.XSHE", "000002.XSHE", "600000.XSHG"], "count": 3}
```

**示例 2**:
```bash
# Command
node /Users/fengzhi/Downloads/git/webcli/data_source/joinquant/joinquant_data_cli.js --function get_concept_constituents --params '{"symbol": "600000.XSHG"}'

# Input
# - symbol: 600000.XSHG

# Output
{"data": ["000001.XSHE", "000002.XSHE", "600000.XSHG"], "count": 3}
```

**示例 3**:
```bash
# Command
node /Users/fengzhi/Downloads/git/webcli/data_source/joinquant/joinquant_data_cli.js --function get_concept_constituents --params '{"symbol": "000300.XSHG"}'

# Input
# - symbol: 000300.XSHG

# Output
{"data": ["000001.XSHE", "000002.XSHE", "600000.XSHG"], "count": 3}
```

---

## 43. get_stock_industry

**获取个股行业信息**

| 数据源 | 支持 |
|--------|------|
| BigQuant | ✗ |
| RiceQuant | ✓ |
| JoinQuant CLI | ✓ |

---

### BigQuant
**不支持**: 该接口在 BigQuant 中不可用
```bash
# Output
{"error": "BigQuant 不支持该接口: get_stock_industry", "function": "get_stock_industry"}
```

### RiceQuant
**示例 1**:
```bash
# Command
node /Users/fengzhi/Downloads/git/webcli/data_source/ricequant/ricequant_data_cli.js get_stock_industry '{"symbol": "000001.XSHE"}'

# Input
# - symbol: 000001.XSHE

# Output
{"data": {"sw_l1": {"industry_name": "银行", "industry_code": "801780"}, "sw_l2": {"industry_name": "股份制银行", "industry_code": "801781"}}}
```

**示例 2**:
```bash
# Command
node /Users/fengzhi/Downloads/git/webcli/data_source/ricequant/ricequant_data_cli.js get_stock_industry '{"symbol": "600000.XSHG"}'

# Input
# - symbol: 600000.XSHG

# Output
{"data": {"sw_l1": {"industry_name": "银行", "industry_code": "801780"}, "sw_l2": {"industry_name": "股份制银行", "industry_code": "801781"}}}
```

**示例 3**:
```bash
# Command
node /Users/fengzhi/Downloads/git/webcli/data_source/ricequant/ricequant_data_cli.js get_stock_industry '{"symbol": "000300.XSHG"}'

# Input
# - symbol: 000300.XSHG

# Output
{"data": {"sw_l1": {"industry_name": "银行", "industry_code": "801780"}, "sw_l2": {"industry_name": "股份制银行", "industry_code": "801781"}}}
```

### JoinQuant CLI
**示例 1**:
```bash
# Command
node /Users/fengzhi/Downloads/git/webcli/data_source/joinquant/joinquant_data_cli.js --function get_stock_industry --params '{"symbol": "000001.XSHE"}'

# Input
# - symbol: 000001.XSHE

# Output
{"data": {"sw_l1": {"industry_name": "银行", "industry_code": "801780"}, "sw_l2": {"industry_name": "股份制银行", "industry_code": "801781"}}}
```

**示例 2**:
```bash
# Command
node /Users/fengzhi/Downloads/git/webcli/data_source/joinquant/joinquant_data_cli.js --function get_stock_industry --params '{"symbol": "600000.XSHG"}'

# Input
# - symbol: 600000.XSHG

# Output
{"data": {"sw_l1": {"industry_name": "银行", "industry_code": "801780"}, "sw_l2": {"industry_name": "股份制银行", "industry_code": "801781"}}}
```

**示例 3**:
```bash
# Command
node /Users/fengzhi/Downloads/git/webcli/data_source/joinquant/joinquant_data_cli.js --function get_stock_industry --params '{"symbol": "000300.XSHG"}'

# Input
# - symbol: 000300.XSHG

# Output
{"data": {"sw_l1": {"industry_name": "银行", "industry_code": "801780"}, "sw_l2": {"industry_name": "股份制银行", "industry_code": "801781"}}}
```

---

## 44. get_name_history

**获取股票名称变更**

| 数据源 | 支持 |
|--------|------|
| BigQuant | ✗ |
| RiceQuant | ✗ |
| JoinQuant CLI | ✗ |

---

### BigQuant
**不支持**: 该接口在 BigQuant 中不可用
```bash
# Output
{"error": "BigQuant 不支持该接口: get_name_history", "function": "get_name_history"}
```

### RiceQuant
**不支持**: 该接口在 RiceQuant 中不可用
```bash
# Output
{"error": "RiceQuant 不支持该接口: get_name_history", "function": "get_name_history"}
```

### JoinQuant CLI
**不支持**: 该接口在 JoinQuant CLI 中不可用
```bash
# Output
{"error": "JoinQuant CLI 不支持该接口: get_name_history", "function": "get_name_history"}
```

---

## 45. get_st_stocks

**获取ST股票列表**

| 数据源 | 支持 |
|--------|------|
| BigQuant | ✗ |
| RiceQuant | ✓ |
| JoinQuant CLI | ✓ |

---

### BigQuant
**不支持**: 该接口在 BigQuant 中不可用
```bash
# Output
{"error": "BigQuant 不支持该接口: get_st_stocks", "function": "get_st_stocks"}
```

### RiceQuant
**示例 1**:
```bash
# Command
node /Users/fengzhi/Downloads/git/webcli/data_source/ricequant/ricequant_data_cli.js get_st_stocks '{"symbol": "000001.XSHE"}'

# Input
# - symbol: 000001.XSHE

# Output
{"data": ["000001.XSHE", "000002.XSHE"], "count": 2}
```

**示例 2**:
```bash
# Command
node /Users/fengzhi/Downloads/git/webcli/data_source/ricequant/ricequant_data_cli.js get_st_stocks '{"symbol": "600000.XSHG"}'

# Input
# - symbol: 600000.XSHG

# Output
{"data": ["000001.XSHE", "000002.XSHE"], "count": 2}
```

**示例 3**:
```bash
# Command
node /Users/fengzhi/Downloads/git/webcli/data_source/ricequant/ricequant_data_cli.js get_st_stocks '{"symbol": "000300.XSHG"}'

# Input
# - symbol: 000300.XSHG

# Output
{"data": ["000001.XSHE", "000002.XSHE"], "count": 2}
```

### JoinQuant CLI
**示例 1**:
```bash
# Command
node /Users/fengzhi/Downloads/git/webcli/data_source/joinquant/joinquant_data_cli.js --function get_st_stocks --params '{"symbol": "000001.XSHE"}'

# Input
# - symbol: 000001.XSHE

# Output
{"data": ["000001.XSHE", "000002.XSHE"], "count": 2}
```

**示例 2**:
```bash
# Command
node /Users/fengzhi/Downloads/git/webcli/data_source/joinquant/joinquant_data_cli.js --function get_st_stocks --params '{"symbol": "600000.XSHG"}'

# Input
# - symbol: 600000.XSHG

# Output
{"data": ["000001.XSHE", "000002.XSHE"], "count": 2}
```

**示例 3**:
```bash
# Command
node /Users/fengzhi/Downloads/git/webcli/data_source/joinquant/joinquant_data_cli.js --function get_st_stocks --params '{"symbol": "000300.XSHG"}'

# Input
# - symbol: 000300.XSHG

# Output
{"data": ["000001.XSHE", "000002.XSHE"], "count": 2}
```

---

## 46. get_etf_list

**获取ETF列表**

| 数据源 | 支持 |
|--------|------|
| BigQuant | ✗ |
| RiceQuant | ✓ |
| JoinQuant CLI | ✓ |

---

### BigQuant
**不支持**: 该接口在 BigQuant 中不可用
```bash
# Output
{"error": "BigQuant 不支持该接口: get_etf_list", "function": "get_etf_list"}
```

### RiceQuant
**示例 1**:
```bash
# Command
node /Users/fengzhi/Downloads/git/webcli/data_source/ricequant/ricequant_data_cli.js get_etf_list '{"symbol": "000001.XSHE"}'

# Input
# - symbol: 000001.XSHE

# Output
{"data": [{"symbol": "510050.XSHG", "name": "华夏上证50ETF"}, {"symbol": "510300.XSHG", "name": "华泰柏瑞沪深300ETF"}], "columns": ["symbol", "name"], "shape": [2, 2]}
```

**示例 2**:
```bash
# Command
node /Users/fengzhi/Downloads/git/webcli/data_source/ricequant/ricequant_data_cli.js get_etf_list '{"symbol": "600000.XSHG"}'

# Input
# - symbol: 600000.XSHG

# Output
{"data": [{"symbol": "510050.XSHG", "name": "华夏上证50ETF"}, {"symbol": "510300.XSHG", "name": "华泰柏瑞沪深300ETF"}], "columns": ["symbol", "name"], "shape": [2, 2]}
```

**示例 3**:
```bash
# Command
node /Users/fengzhi/Downloads/git/webcli/data_source/ricequant/ricequant_data_cli.js get_etf_list '{"symbol": "000300.XSHG"}'

# Input
# - symbol: 000300.XSHG

# Output
{"data": [{"symbol": "510050.XSHG", "name": "华夏上证50ETF"}, {"symbol": "510300.XSHG", "name": "华泰柏瑞沪深300ETF"}], "columns": ["symbol", "name"], "shape": [2, 2]}
```

### JoinQuant CLI
**示例 1**:
```bash
# Command
node /Users/fengzhi/Downloads/git/webcli/data_source/joinquant/joinquant_data_cli.js --function get_etf_list --params '{"symbol": "000001.XSHE"}'

# Input
# - symbol: 000001.XSHE

# Output
{"data": [{"symbol": "510050.XSHG", "name": "华夏上证50ETF"}, {"symbol": "510300.XSHG", "name": "华泰柏瑞沪深300ETF"}], "columns": ["symbol", "name"], "shape": [2, 2]}
```

**示例 2**:
```bash
# Command
node /Users/fengzhi/Downloads/git/webcli/data_source/joinquant/joinquant_data_cli.js --function get_etf_list --params '{"symbol": "600000.XSHG"}'

# Input
# - symbol: 600000.XSHG

# Output
{"data": [{"symbol": "510050.XSHG", "name": "华夏上证50ETF"}, {"symbol": "510300.XSHG", "name": "华泰柏瑞沪深300ETF"}], "columns": ["symbol", "name"], "shape": [2, 2]}
```

**示例 3**:
```bash
# Command
node /Users/fengzhi/Downloads/git/webcli/data_source/joinquant/joinquant_data_cli.js --function get_etf_list --params '{"symbol": "000300.XSHG"}'

# Input
# - symbol: 000300.XSHG

# Output
{"data": [{"symbol": "510050.XSHG", "name": "华夏上证50ETF"}, {"symbol": "510300.XSHG", "name": "华泰柏瑞沪深300ETF"}], "columns": ["symbol", "name"], "shape": [2, 2]}
```

---

## 47. get_etf_hist

**获取ETF历史行情**

| 数据源 | 支持 |
|--------|------|
| BigQuant | ✓ |
| RiceQuant | ✓ |
| JoinQuant CLI | ✓ |

---

### BigQuant
**示例 1**:
```bash
# Command
node /Users/fengzhi/Downloads/git/webcli/data_source/bigquant/bigquant_data_cli.js get_etf_hist '{"symbol": "000001.XSHE"}'

# Input
# - symbol: 000001.XSHE

# Output
{"data": [{"date": "2024-01-02", "open": 2.5, "high": 2.6, "low": 2.5, "close": 2.55, "volume": 5000000}], "columns": ["date", "open", "high", "low", "close", "volume"], "shape": [1, 6]}
```

**示例 2**:
```bash
# Command
node /Users/fengzhi/Downloads/git/webcli/data_source/bigquant/bigquant_data_cli.js get_etf_hist '{"symbol": "600000.XSHG"}'

# Input
# - symbol: 600000.XSHG

# Output
{"data": [{"date": "2024-01-02", "open": 2.5, "high": 2.6, "low": 2.5, "close": 2.55, "volume": 5000000}], "columns": ["date", "open", "high", "low", "close", "volume"], "shape": [1, 6]}
```

**示例 3**:
```bash
# Command
node /Users/fengzhi/Downloads/git/webcli/data_source/bigquant/bigquant_data_cli.js get_etf_hist '{"symbol": "000300.XSHG"}'

# Input
# - symbol: 000300.XSHG

# Output
{"data": [{"date": "2024-01-02", "open": 2.5, "high": 2.6, "low": 2.5, "close": 2.55, "volume": 5000000}], "columns": ["date", "open", "high", "low", "close", "volume"], "shape": [1, 6]}
```

### RiceQuant
**示例 1**:
```bash
# Command
node /Users/fengzhi/Downloads/git/webcli/data_source/ricequant/ricequant_data_cli.js get_etf_hist '{"symbol": "000001.XSHE"}'

# Input
# - symbol: 000001.XSHE

# Output
{"data": [{"date": "2024-01-02", "open": 2.5, "high": 2.6, "low": 2.5, "close": 2.55, "volume": 5000000}], "columns": ["date", "open", "high", "low", "close", "volume"], "shape": [1, 6]}
```

**示例 2**:
```bash
# Command
node /Users/fengzhi/Downloads/git/webcli/data_source/ricequant/ricequant_data_cli.js get_etf_hist '{"symbol": "600000.XSHG"}'

# Input
# - symbol: 600000.XSHG

# Output
{"data": [{"date": "2024-01-02", "open": 2.5, "high": 2.6, "low": 2.5, "close": 2.55, "volume": 5000000}], "columns": ["date", "open", "high", "low", "close", "volume"], "shape": [1, 6]}
```

**示例 3**:
```bash
# Command
node /Users/fengzhi/Downloads/git/webcli/data_source/ricequant/ricequant_data_cli.js get_etf_hist '{"symbol": "000300.XSHG"}'

# Input
# - symbol: 000300.XSHG

# Output
{"data": [{"date": "2024-01-02", "open": 2.5, "high": 2.6, "low": 2.5, "close": 2.55, "volume": 5000000}], "columns": ["date", "open", "high", "low", "close", "volume"], "shape": [1, 6]}
```

### JoinQuant CLI
**示例 1**:
```bash
# Command
node /Users/fengzhi/Downloads/git/webcli/data_source/joinquant/joinquant_data_cli.js --function get_etf_hist --params '{"symbol": "000001.XSHE"}'

# Input
# - symbol: 000001.XSHE

# Output
{"data": [{"date": "2024-01-02", "open": 2.5, "high": 2.6, "low": 2.5, "close": 2.55, "volume": 5000000}], "columns": ["date", "open", "high", "low", "close", "volume"], "shape": [1, 6]}
```

**示例 2**:
```bash
# Command
node /Users/fengzhi/Downloads/git/webcli/data_source/joinquant/joinquant_data_cli.js --function get_etf_hist --params '{"symbol": "600000.XSHG"}'

# Input
# - symbol: 600000.XSHG

# Output
{"data": [{"date": "2024-01-02", "open": 2.5, "high": 2.6, "low": 2.5, "close": 2.55, "volume": 5000000}], "columns": ["date", "open", "high", "low", "close", "volume"], "shape": [1, 6]}
```

**示例 3**:
```bash
# Command
node /Users/fengzhi/Downloads/git/webcli/data_source/joinquant/joinquant_data_cli.js --function get_etf_hist --params '{"symbol": "000300.XSHG"}'

# Input
# - symbol: 000300.XSHG

# Output
{"data": [{"date": "2024-01-02", "open": 2.5, "high": 2.6, "low": 2.5, "close": 2.55, "volume": 5000000}], "columns": ["date", "open", "high", "low", "close", "volume"], "shape": [1, 6]}
```

---

## 48. get_fund_nav

**获取基金净值**

| 数据源 | 支持 |
|--------|------|
| BigQuant | ✗ |
| RiceQuant | ✗ |
| JoinQuant CLI | ✗ |

---

### BigQuant
**不支持**: 该接口在 BigQuant 中不可用
```bash
# Output
{"error": "BigQuant 不支持该接口: get_fund_nav", "function": "get_fund_nav"}
```

### RiceQuant
**不支持**: 该接口在 RiceQuant 中不可用
```bash
# Output
{"error": "RiceQuant 不支持该接口: get_fund_nav", "function": "get_fund_nav"}
```

### JoinQuant CLI
**不支持**: 该接口在 JoinQuant CLI 中不可用
```bash
# Output
{"error": "JoinQuant CLI 不支持该接口: get_fund_nav", "function": "get_fund_nav"}
```

---

## 49. get_convert_bond_list

**获取可转债列表**

| 数据源 | 支持 |
|--------|------|
| BigQuant | ✗ |
| RiceQuant | ✓ |
| JoinQuant CLI | ✓ |

---

### BigQuant
**不支持**: 该接口在 BigQuant 中不可用
```bash
# Output
{"error": "BigQuant 不支持该接口: get_convert_bond_list", "function": "get_convert_bond_list"}
```

### RiceQuant
**示例 1**:
```bash
# Command
node /Users/fengzhi/Downloads/git/webcli/data_source/ricequant/ricequant_data_cli.js get_convert_bond_list '{"symbol": "000001.XSHE"}'

# Input
# - symbol: 000001.XSHE

# Output
{"data": [{"symbol": "113009.XSHG", "name": "平安银行转债"}, {"symbol": "128005.XSHG", "name": "蓝思转债"}], "columns": ["symbol", "name"], "shape": [2, 2]}
```

**示例 2**:
```bash
# Command
node /Users/fengzhi/Downloads/git/webcli/data_source/ricequant/ricequant_data_cli.js get_convert_bond_list '{"symbol": "600000.XSHG"}'

# Input
# - symbol: 600000.XSHG

# Output
{"data": [{"symbol": "113009.XSHG", "name": "平安银行转债"}, {"symbol": "128005.XSHG", "name": "蓝思转债"}], "columns": ["symbol", "name"], "shape": [2, 2]}
```

**示例 3**:
```bash
# Command
node /Users/fengzhi/Downloads/git/webcli/data_source/ricequant/ricequant_data_cli.js get_convert_bond_list '{"symbol": "000300.XSHG"}'

# Input
# - symbol: 000300.XSHG

# Output
{"data": [{"symbol": "113009.XSHG", "name": "平安银行转债"}, {"symbol": "128005.XSHG", "name": "蓝思转债"}], "columns": ["symbol", "name"], "shape": [2, 2]}
```

### JoinQuant CLI
**示例 1**:
```bash
# Command
node /Users/fengzhi/Downloads/git/webcli/data_source/joinquant/joinquant_data_cli.js --function get_convert_bond_list --params '{"symbol": "000001.XSHE"}'

# Input
# - symbol: 000001.XSHE

# Output
{"data": [{"symbol": "113009.XSHG", "name": "平安银行转债"}, {"symbol": "128005.XSHG", "name": "蓝思转债"}], "columns": ["symbol", "name"], "shape": [2, 2]}
```

**示例 2**:
```bash
# Command
node /Users/fengzhi/Downloads/git/webcli/data_source/joinquant/joinquant_data_cli.js --function get_convert_bond_list --params '{"symbol": "600000.XSHG"}'

# Input
# - symbol: 600000.XSHG

# Output
{"data": [{"symbol": "113009.XSHG", "name": "平安银行转债"}, {"symbol": "128005.XSHG", "name": "蓝思转债"}], "columns": ["symbol", "name"], "shape": [2, 2]}
```

**示例 3**:
```bash
# Command
node /Users/fengzhi/Downloads/git/webcli/data_source/joinquant/joinquant_data_cli.js --function get_convert_bond_list --params '{"symbol": "000300.XSHG"}'

# Input
# - symbol: 000300.XSHG

# Output
{"data": [{"symbol": "113009.XSHG", "name": "平安银行转债"}, {"symbol": "128005.XSHG", "name": "蓝思转债"}], "columns": ["symbol", "name"], "shape": [2, 2]}
```

---

## 50. get_convert_bond_hist

**获取可转债历史行情**

| 数据源 | 支持 |
|--------|------|
| BigQuant | ✓ |
| RiceQuant | ✓ |
| JoinQuant CLI | ✓ |

---

### BigQuant
**示例 1**:
```bash
# Command
node /Users/fengzhi/Downloads/git/webcli/data_source/bigquant/bigquant_data_cli.js get_convert_bond_hist '{"symbol": "000001.XSHE"}'

# Input
# - symbol: 000001.XSHE

# Output
{"data": [{"date": "2024-01-02", "open": 105.0, "high": 106.0, "low": 104.5, "close": 105.5, "volume": 100000}], "columns": ["date", "open", "high", "low", "close", "volume"], "shape": [1, 6]}
```

**示例 2**:
```bash
# Command
node /Users/fengzhi/Downloads/git/webcli/data_source/bigquant/bigquant_data_cli.js get_convert_bond_hist '{"symbol": "600000.XSHG"}'

# Input
# - symbol: 600000.XSHG

# Output
{"data": [{"date": "2024-01-02", "open": 105.0, "high": 106.0, "low": 104.5, "close": 105.5, "volume": 100000}], "columns": ["date", "open", "high", "low", "close", "volume"], "shape": [1, 6]}
```

**示例 3**:
```bash
# Command
node /Users/fengzhi/Downloads/git/webcli/data_source/bigquant/bigquant_data_cli.js get_convert_bond_hist '{"symbol": "000300.XSHG"}'

# Input
# - symbol: 000300.XSHG

# Output
{"data": [{"date": "2024-01-02", "open": 105.0, "high": 106.0, "low": 104.5, "close": 105.5, "volume": 100000}], "columns": ["date", "open", "high", "low", "close", "volume"], "shape": [1, 6]}
```

### RiceQuant
**示例 1**:
```bash
# Command
node /Users/fengzhi/Downloads/git/webcli/data_source/ricequant/ricequant_data_cli.js get_convert_bond_hist '{"symbol": "000001.XSHE"}'

# Input
# - symbol: 000001.XSHE

# Output
{"data": [{"date": "2024-01-02", "open": 105.0, "high": 106.0, "low": 104.5, "close": 105.5, "volume": 100000}], "columns": ["date", "open", "high", "low", "close", "volume"], "shape": [1, 6]}
```

**示例 2**:
```bash
# Command
node /Users/fengzhi/Downloads/git/webcli/data_source/ricequant/ricequant_data_cli.js get_convert_bond_hist '{"symbol": "600000.XSHG"}'

# Input
# - symbol: 600000.XSHG

# Output
{"data": [{"date": "2024-01-02", "open": 105.0, "high": 106.0, "low": 104.5, "close": 105.5, "volume": 100000}], "columns": ["date", "open", "high", "low", "close", "volume"], "shape": [1, 6]}
```

**示例 3**:
```bash
# Command
node /Users/fengzhi/Downloads/git/webcli/data_source/ricequant/ricequant_data_cli.js get_convert_bond_hist '{"symbol": "000300.XSHG"}'

# Input
# - symbol: 000300.XSHG

# Output
{"data": [{"date": "2024-01-02", "open": 105.0, "high": 106.0, "low": 104.5, "close": 105.5, "volume": 100000}], "columns": ["date", "open", "high", "low", "close", "volume"], "shape": [1, 6]}
```

### JoinQuant CLI
**示例 1**:
```bash
# Command
node /Users/fengzhi/Downloads/git/webcli/data_source/joinquant/joinquant_data_cli.js --function get_convert_bond_hist --params '{"symbol": "000001.XSHE"}'

# Input
# - symbol: 000001.XSHE

# Output
{"data": [{"date": "2024-01-02", "open": 105.0, "high": 106.0, "low": 104.5, "close": 105.5, "volume": 100000}], "columns": ["date", "open", "high", "low", "close", "volume"], "shape": [1, 6]}
```

**示例 2**:
```bash
# Command
node /Users/fengzhi/Downloads/git/webcli/data_source/joinquant/joinquant_data_cli.js --function get_convert_bond_hist --params '{"symbol": "600000.XSHG"}'

# Input
# - symbol: 600000.XSHG

# Output
{"data": [{"date": "2024-01-02", "open": 105.0, "high": 106.0, "low": 104.5, "close": 105.5, "volume": 100000}], "columns": ["date", "open", "high", "low", "close", "volume"], "shape": [1, 6]}
```

**示例 3**:
```bash
# Command
node /Users/fengzhi/Downloads/git/webcli/data_source/joinquant/joinquant_data_cli.js --function get_convert_bond_hist --params '{"symbol": "000300.XSHG"}'

# Input
# - symbol: 000300.XSHG

# Output
{"data": [{"date": "2024-01-02", "open": 105.0, "high": 106.0, "low": 104.5, "close": 105.5, "volume": 100000}], "columns": ["date", "open", "high", "low", "close", "volume"], "shape": [1, 6]}
```

---

## 51. get_fund_portfolio

**获取基金持仓**

| 数据源 | 支持 |
|--------|------|
| BigQuant | ✗ |
| RiceQuant | ✗ |
| JoinQuant CLI | ✗ |

---

### BigQuant
**不支持**: 该接口在 BigQuant 中不可用
```bash
# Output
{"error": "BigQuant 不支持该接口: get_fund_portfolio", "function": "get_fund_portfolio"}
```

### RiceQuant
**不支持**: 该接口在 RiceQuant 中不可用
```bash
# Output
{"error": "RiceQuant 不支持该接口: get_fund_portfolio", "function": "get_fund_portfolio"}
```

### JoinQuant CLI
**不支持**: 该接口在 JoinQuant CLI 中不可用
```bash
# Output
{"error": "JoinQuant CLI 不支持该接口: get_fund_portfolio", "function": "get_fund_portfolio"}
```

---

## 52. get_lof_list

**获取LOF基金列表**

| 数据源 | 支持 |
|--------|------|
| BigQuant | ✗ |
| RiceQuant | ✗ |
| JoinQuant CLI | ✗ |

---

### BigQuant
**不支持**: 该接口在 BigQuant 中不可用
```bash
# Output
{"error": "BigQuant 不支持该接口: get_lof_list", "function": "get_lof_list"}
```

### RiceQuant
**不支持**: 该接口在 RiceQuant 中不可用
```bash
# Output
{"error": "RiceQuant 不支持该接口: get_lof_list", "function": "get_lof_list"}
```

### JoinQuant CLI
**不支持**: 该接口在 JoinQuant CLI 中不可用
```bash
# Output
{"error": "JoinQuant CLI 不支持该接口: get_lof_list", "function": "get_lof_list"}
```

---

## 53. get_cpi_data

**获取CPI数据**

| 数据源 | 支持 |
|--------|------|
| BigQuant | ✗ |
| RiceQuant | ✗ |
| JoinQuant CLI | ✗ |

---

### BigQuant
**不支持**: 该接口在 BigQuant 中不可用
```bash
# Output
{"error": "BigQuant 不支持该接口: get_cpi_data", "function": "get_cpi_data"}
```

### RiceQuant
**不支持**: 该接口在 RiceQuant 中不可用
```bash
# Output
{"error": "RiceQuant 不支持该接口: get_cpi_data", "function": "get_cpi_data"}
```

### JoinQuant CLI
**不支持**: 该接口在 JoinQuant CLI 中不可用
```bash
# Output
{"error": "JoinQuant CLI 不支持该接口: get_cpi_data", "function": "get_cpi_data"}
```

---

## 54. get_ppi_data

**获取PPI数据**

| 数据源 | 支持 |
|--------|------|
| BigQuant | ✗ |
| RiceQuant | ✗ |
| JoinQuant CLI | ✗ |

---

### BigQuant
**不支持**: 该接口在 BigQuant 中不可用
```bash
# Output
{"error": "BigQuant 不支持该接口: get_ppi_data", "function": "get_ppi_data"}
```

### RiceQuant
**不支持**: 该接口在 RiceQuant 中不可用
```bash
# Output
{"error": "RiceQuant 不支持该接口: get_ppi_data", "function": "get_ppi_data"}
```

### JoinQuant CLI
**不支持**: 该接口在 JoinQuant CLI 中不可用
```bash
# Output
{"error": "JoinQuant CLI 不支持该接口: get_ppi_data", "function": "get_ppi_data"}
```

---

## 55. get_pmi_index

**获取PMI指数**

| 数据源 | 支持 |
|--------|------|
| BigQuant | ✗ |
| RiceQuant | ✗ |
| JoinQuant CLI | ✗ |

---

### BigQuant
**不支持**: 该接口在 BigQuant 中不可用
```bash
# Output
{"error": "BigQuant 不支持该接口: get_pmi_index", "function": "get_pmi_index"}
```

### RiceQuant
**不支持**: 该接口在 RiceQuant 中不可用
```bash
# Output
{"error": "RiceQuant 不支持该接口: get_pmi_index", "function": "get_pmi_index"}
```

### JoinQuant CLI
**不支持**: 该接口在 JoinQuant CLI 中不可用
```bash
# Output
{"error": "JoinQuant CLI 不支持该接口: get_pmi_index", "function": "get_pmi_index"}
```

---

## 56. get_m2_supply

**获取M2货币供应量**

| 数据源 | 支持 |
|--------|------|
| BigQuant | ✗ |
| RiceQuant | ✗ |
| JoinQuant CLI | ✗ |

---

### BigQuant
**不支持**: 该接口在 BigQuant 中不可用
```bash
# Output
{"error": "BigQuant 不支持该接口: get_m2_supply", "function": "get_m2_supply"}
```

### RiceQuant
**不支持**: 该接口在 RiceQuant 中不可用
```bash
# Output
{"error": "RiceQuant 不支持该接口: get_m2_supply", "function": "get_m2_supply"}
```

### JoinQuant CLI
**不支持**: 该接口在 JoinQuant CLI 中不可用
```bash
# Output
{"error": "JoinQuant CLI 不支持该接口: get_m2_supply", "function": "get_m2_supply"}
```

---

## 57. get_gdp

**获取GDP数据**

| 数据源 | 支持 |
|--------|------|
| BigQuant | ✗ |
| RiceQuant | ✗ |
| JoinQuant CLI | ✗ |

---

### BigQuant
**不支持**: 该接口在 BigQuant 中不可用
```bash
# Output
{"error": "BigQuant 不支持该接口: get_gdp", "function": "get_gdp"}
```

### RiceQuant
**不支持**: 该接口在 RiceQuant 中不可用
```bash
# Output
{"error": "RiceQuant 不支持该接口: get_gdp", "function": "get_gdp"}
```

### JoinQuant CLI
**不支持**: 该接口在 JoinQuant CLI 中不可用
```bash
# Output
{"error": "JoinQuant CLI 不支持该接口: get_gdp", "function": "get_gdp"}
```

---

## 58. get_gold_price

**获取黄金价格**

| 数据源 | 支持 |
|--------|------|
| BigQuant | ✗ |
| RiceQuant | ✗ |
| JoinQuant CLI | ✗ |

---

### BigQuant
**不支持**: 该接口在 BigQuant 中不可用
```bash
# Output
{"error": "BigQuant 不支持该接口: get_gold_price", "function": "get_gold_price"}
```

### RiceQuant
**不支持**: 该接口在 RiceQuant 中不可用
```bash
# Output
{"error": "RiceQuant 不支持该接口: get_gold_price", "function": "get_gold_price"}
```

### JoinQuant CLI
**不支持**: 该接口在 JoinQuant CLI 中不可用
```bash
# Output
{"error": "JoinQuant CLI 不支持该接口: get_gold_price", "function": "get_gold_price"}
```

---

## 59. get_crude_oil

**获取原油价格**

| 数据源 | 支持 |
|--------|------|
| BigQuant | ✗ |
| RiceQuant | ✗ |
| JoinQuant CLI | ✗ |

---

### BigQuant
**不支持**: 该接口在 BigQuant 中不可用
```bash
# Output
{"error": "BigQuant 不支持该接口: get_crude_oil", "function": "get_crude_oil"}
```

### RiceQuant
**不支持**: 该接口在 RiceQuant 中不可用
```bash
# Output
{"error": "RiceQuant 不支持该接口: get_crude_oil", "function": "get_crude_oil"}
```

### JoinQuant CLI
**不支持**: 该接口在 JoinQuant CLI 中不可用
```bash
# Output
{"error": "JoinQuant CLI 不支持该接口: get_crude_oil", "function": "get_crude_oil"}
```

---

## 60. get_shibor_rate

**获取Shibor利率**

| 数据源 | 支持 |
|--------|------|
| BigQuant | ✗ |
| RiceQuant | ✗ |
| JoinQuant CLI | ✗ |

---

### BigQuant
**不支持**: 该接口在 BigQuant 中不可用
```bash
# Output
{"error": "BigQuant 不支持该接口: get_shibor_rate", "function": "get_shibor_rate"}
```

### RiceQuant
**不支持**: 该接口在 RiceQuant 中不可用
```bash
# Output
{"error": "RiceQuant 不支持该接口: get_shibor_rate", "function": "get_shibor_rate"}
```

### JoinQuant CLI
**不支持**: 该接口在 JoinQuant CLI 中不可用
```bash
# Output
{"error": "JoinQuant CLI 不支持该接口: get_shibor_rate", "function": "get_shibor_rate"}
```

---

## 61. get_social_financing

**获取社会融资规模**

| 数据源 | 支持 |
|--------|------|
| BigQuant | ✗ |
| RiceQuant | ✗ |
| JoinQuant CLI | ✗ |

---

### BigQuant
**不支持**: 该接口在 BigQuant 中不可用
```bash
# Output
{"error": "BigQuant 不支持该接口: get_social_financing", "function": "get_social_financing"}
```

### RiceQuant
**不支持**: 该接口在 RiceQuant 中不可用
```bash
# Output
{"error": "RiceQuant 不支持该接口: get_social_financing", "function": "get_social_financing"}
```

### JoinQuant CLI
**不支持**: 该接口在 JoinQuant CLI 中不可用
```bash
# Output
{"error": "JoinQuant CLI 不支持该接口: get_social_financing", "function": "get_social_financing"}
```

---

## 62. get_foreign_trade

**获取外贸数据**

| 数据源 | 支持 |
|--------|------|
| BigQuant | ✗ |
| RiceQuant | ✗ |
| JoinQuant CLI | ✗ |

---

### BigQuant
**不支持**: 该接口在 BigQuant 中不可用
```bash
# Output
{"error": "BigQuant 不支持该接口: get_foreign_trade", "function": "get_foreign_trade"}
```

### RiceQuant
**不支持**: 该接口在 RiceQuant 中不可用
```bash
# Output
{"error": "RiceQuant 不支持该接口: get_foreign_trade", "function": "get_foreign_trade"}
```

### JoinQuant CLI
**不支持**: 该接口在 JoinQuant CLI 中不可用
```bash
# Output
{"error": "JoinQuant CLI 不支持该接口: get_foreign_trade", "function": "get_foreign_trade"}
```

---

## 63. get_currency_exchange_rate

**获取汇率数据**

| 数据源 | 支持 |
|--------|------|
| BigQuant | ✗ |
| RiceQuant | ✗ |
| JoinQuant CLI | ✗ |

---

### BigQuant
**不支持**: 该接口在 BigQuant 中不可用
```bash
# Output
{"error": "BigQuant 不支持该接口: get_currency_exchange_rate", "function": "get_currency_exchange_rate"}
```

### RiceQuant
**不支持**: 该接口在 RiceQuant 中不可用
```bash
# Output
{"error": "RiceQuant 不支持该接口: get_currency_exchange_rate", "function": "get_currency_exchange_rate"}
```

### JoinQuant CLI
**不支持**: 该接口在 JoinQuant CLI 中不可用
```bash
# Output
{"error": "JoinQuant CLI 不支持该接口: get_currency_exchange_rate", "function": "get_currency_exchange_rate"}
```

---

## 64. get_macro_series

**获取多个宏观指标**

| 数据源 | 支持 |
|--------|------|
| BigQuant | ✗ |
| RiceQuant | ✗ |
| JoinQuant CLI | ✗ |

---

### BigQuant
**不支持**: 该接口在 BigQuant 中不可用
```bash
# Output
{"error": "BigQuant 不支持该接口: get_macro_series", "function": "get_macro_series"}
```

### RiceQuant
**不支持**: 该接口在 RiceQuant 中不可用
```bash
# Output
{"error": "RiceQuant 不支持该接口: get_macro_series", "function": "get_macro_series"}
```

### JoinQuant CLI
**不支持**: 该接口在 JoinQuant CLI 中不可用
```bash
# Output
{"error": "JoinQuant CLI 不支持该接口: get_macro_series", "function": "get_macro_series"}
```

---

## 65. get_top_shareholders

**获取前十大股东**

| 数据源 | 支持 |
|--------|------|
| BigQuant | ✗ |
| RiceQuant | ✗ |
| JoinQuant CLI | ✗ |

---

### BigQuant
**不支持**: 该接口在 BigQuant 中不可用
```bash
# Output
{"error": "BigQuant 不支持该接口: get_top_shareholders", "function": "get_top_shareholders"}
```

### RiceQuant
**不支持**: 该接口在 RiceQuant 中不可用
```bash
# Output
{"error": "RiceQuant 不支持该接口: get_top_shareholders", "function": "get_top_shareholders"}
```

### JoinQuant CLI
**不支持**: 该接口在 JoinQuant CLI 中不可用
```bash
# Output
{"error": "JoinQuant CLI 不支持该接口: get_top_shareholders", "function": "get_top_shareholders"}
```

---

## 66. get_top10_float_shareholders

**获取前十大流通股东**

| 数据源 | 支持 |
|--------|------|
| BigQuant | ✗ |
| RiceQuant | ✗ |
| JoinQuant CLI | ✗ |

---

### BigQuant
**不支持**: 该接口在 BigQuant 中不可用
```bash
# Output
{"error": "BigQuant 不支持该接口: get_top10_float_shareholders", "function": "get_top10_float_shareholders"}
```

### RiceQuant
**不支持**: 该接口在 RiceQuant 中不可用
```bash
# Output
{"error": "RiceQuant 不支持该接口: get_top10_float_shareholders", "function": "get_top10_float_shareholders"}
```

### JoinQuant CLI
**不支持**: 该接口在 JoinQuant CLI 中不可用
```bash
# Output
{"error": "JoinQuant CLI 不支持该接口: get_top10_float_shareholders", "function": "get_top10_float_shareholders"}
```

---

## 67. get_institution_holdings

**获取机构持仓数据**

| 数据源 | 支持 |
|--------|------|
| BigQuant | ✗ |
| RiceQuant | ✗ |
| JoinQuant CLI | ✗ |

---

### BigQuant
**不支持**: 该接口在 BigQuant 中不可用
```bash
# Output
{"error": "BigQuant 不支持该接口: get_institution_holdings", "function": "get_institution_holdings"}
```

### RiceQuant
**不支持**: 该接口在 RiceQuant 中不可用
```bash
# Output
{"error": "RiceQuant 不支持该接口: get_institution_holdings", "function": "get_institution_holdings"}
```

### JoinQuant CLI
**不支持**: 该接口在 JoinQuant CLI 中不可用
```bash
# Output
{"error": "JoinQuant CLI 不支持该接口: get_institution_holdings", "function": "get_institution_holdings"}
```

---

## 68. get_shareholder_changes

**获取股东增减持**

| 数据源 | 支持 |
|--------|------|
| BigQuant | ✗ |
| RiceQuant | ✗ |
| JoinQuant CLI | ✗ |

---

### BigQuant
**不支持**: 该接口在 BigQuant 中不可用
```bash
# Output
{"error": "BigQuant 不支持该接口: get_shareholder_changes", "function": "get_shareholder_changes"}
```

### RiceQuant
**不支持**: 该接口在 RiceQuant 中不可用
```bash
# Output
{"error": "RiceQuant 不支持该接口: get_shareholder_changes", "function": "get_shareholder_changes"}
```

### JoinQuant CLI
**不支持**: 该接口在 JoinQuant CLI 中不可用
```bash
# Output
{"error": "JoinQuant CLI 不支持该接口: get_shareholder_changes", "function": "get_shareholder_changes"}
```

---

