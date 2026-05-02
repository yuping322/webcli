# 三服务接口详细设计文档

> 本文档记录 BigQuant、JoinQuant、RiceQuant 三个数据源的每个接口的原始规范（不做任何转换）。
> 覆盖内容：CLI 调用方式、输入参数、输出字段结构。

---

## 目录

- [BigQuant 接口清单](#bigquant-接口清单)
- [JoinQuant 接口清单](#joinquant-接口清单)
- [RiceQuant 接口清单](#ricequant-接口清单)

---

## BigQuant 接口清单

### 通用信息

| 项目 | 内容 |
|------|------|
| CLI 文件 | `data_source/bigquant/bigquant_data_cli.js` |
| 调用方式 | `node bigquant_data_cli.js <function> '<json_params>'` |
| 环境变量 | 无（支持自动登录，也可设置 `BIGQUANT_SESSION_FILE`） |
| 执行引擎 | BigQuant AIStudio Notebook（Python） |
| 股票代码格式 | `000001.SZ` / `600000.SH`（点分隔） |
| 返回结构 | 统一结构：`{data, columns?, shape?, count?, error?}` |

---

### 1. get_stock_daily

**描述**: 获取单只股票日线行情

**CLI 示例**:
```bash
node bigquant_data_cli.js get_stock_daily '{"symbol":"000001.SZ","count":3}'
```

**输入参数**:

| 参数 | 类型 | 必填 | 默认值 | 说明 |
|------|------|------|--------|------|
| symbol | string | 否 | "000001.SZ" | 股票代码（点分隔格式） |
| count | number | 否 | 30 | 返回条数 |
| end_date | string | 否 | 当天 | 结束日期 YYYY-MM-DD |
| start_date | string | 否 | count*3 天前 | 开始日期 YYYY-MM-DD |

**输出字段**:

| 字段 | 类型 | 说明 |
|------|------|------|
| data | array | 数据记录数组 |
| data[].date | string | 日期 |
| data[].instrument | string | 股票代码（点分隔） |
| data[].open | number | 开盘价 |
| data[].high | number | 最高价 |
| data[].low | number | 最低价 |
| data[].close | number | 收盘价 |
| data[].volume | number | 成交量（股） |
| data[].amount | number | 成交额（元） |
| data[].pre_close | number | 昨收盘 |
| data[].change_ratio | number | 涨跌幅 |
| data[].turn | number | 换手率 |
| data[].upper_limit | number | 涨停价 |
| data[].lower_limit | number | 跌停价 |
| data[].deal_number | number | 成交笔数 |
| columns | array | 列名列表 |
| shape | array | 形状 [rows, cols] |

**输出示例**:
```json
{
  "data": [
    {
      "date": "2026-04-28 00:00:00",
      "instrument": "000001.SZ",
      "open": 1528.83,
      "high": 1542.28,
      "low": 1523.44,
      "close": 1542.28,
      "volume": 167425883,
      "amount": 1908333958.72,
      "pre_close": 1531.52,
      "change_ratio": 0.00703,
      "turn": 0.00863,
      "upper_limit": 1684.94,
      "lower_limit": 1378.10,
      "deal_number": 121018
    }
  ],
  "columns": ["date", "instrument", "open", "high", "low", "close", "volume", "amount", "pre_close", "change_ratio", "turn", "upper_limit", "lower_limit", "deal_number"],
  "shape": [3, 14]
}
```

---

### 2. get_stock_daily_batch

**描述**: 批量获取多只股票的日线行情

**CLI 示例**:
```bash
node bigquant_data_cli.js get_stock_daily_batch '{"symbols":["000001.SZ","000002.SZ"],"count":3}'
```

**输入参数**:

| 参数 | 类型 | 必填 | 默认值 | 说明 |
|------|------|------|--------|------|
| symbols | array | 否 | ["000001.SZ","000002.SZ"] | 股票代码数组 |
| count | number | 否 | 5 | 每只股票返回条数 |
| end_date | string | 否 | 当天 | 结束日期 |
| start_date | string | 否 | count*3 天前 | 开始日期 |

**输出字段**: 同 get_stock_daily（平铺数组，每条记录带 instrument 字段标识股票）

---

### 3. get_stock_minute

**描述**: 获取单只股票的分时行情

**CLI 示例**:
```bash
node bigquant_data_cli.js get_stock_minute '{"symbol":"000001.SZ","date":"2026-04-30"}'
```

**输入参数**:

| 参数 | 类型 | 必填 | 默认值 | 说明 |
|------|------|------|--------|------|
| symbol | string | 否 | "000001.SZ" | 股票代码 |
| date | string | 否 | 当天 | 交易日期 |
| count | number | 否 | 100 | 返回条数 |

**输出字段**:

| 字段 | 类型 | 说明 |
|------|------|------|
| data[].date | string | 日期 |
| data[].time | string | 时间 |
| data[].instrument | string | 股票代码 |
| data[].open | number | 开盘价 |
| data[].high | number | 最高价 |
| data[].low | number | 最低价 |
| data[].close | number | 收盘价 |
| data[].volume | number | 成交量 |
| data[].amount | number | 成交额 |

---

### 4. get_valuation

**描述**: 获取单只股票的估值数据

**CLI 示例**:
```bash
node bigquant_data_cli.js get_valuation '{"symbol":"000001.SZ","end_date":"2024-01-02"}'
```

**输入参数**:

| 参数 | 类型 | 必填 | 默认值 | 说明 |
|------|------|------|--------|------|
| symbol | string | 否 | "000001.SZ" | 股票代码 |
| start_date | string | 否 | - | 开始日期 |
| end_date | string | 否 | "2024-01-02" | 结束日期 |

**输出字段**:

| 字段 | 类型 | 说明 |
|------|------|------|
| data[].date | string | 日期 |
| data[].instrument | string | 股票代码 |
| data[].total_market_cap | number | 总市值 |
| data[].float_market_cap | number | 流通市值 |
| data[].pe_ttm | number | 滚动市盈率 |
| data[].pe_leading | number | 动态市盈率 |
| data[].pe_trailing | number | 静态市盈率 |
| data[].pb | number | 市净率 |
| data[].ps_ttm | number | 市销率 |
| data[].pcf_net_ttm | number | 市现率（净现金流） |
| data[].pcf_op_ttm | number | 市现率（经营现金流） |
| data[].dividend_yield_ratio | number | 股息率 |

---

### 5. get_index_daily

**描述**: 获取指数日线行情

**CLI 示例**:
```bash
node bigquant_data_cli.js get_index_daily '{"symbol":"000300.SH","count":3}'
```

**输入参数**:

| 参数 | 类型 | 必填 | 默认值 | 说明 |
|------|------|------|--------|------|
| symbol | string | 否 | "000300.SH" | 指数代码 |
| count | number | 否 | 30 | 返回条数 |
| end_date | string | 否 | 当天 | 结束日期 |
| start_date | string | 否 | count*3 天前 | 开始日期 |

**输出字段**:

| 字段 | 说明 |
|------|------|
| data[].date | 日期 |
| data[].instrument | 指数代码 |
| data[].open / high / low / close | OHLC |
| data[].volume | 成交量 |
| data[].amount | 成交额 |

---

### 6. get_index_valuation

**描述**: 获取指数估值数据

**CLI 示例**:
```bash
node bigquant_data_cli.js get_index_valuation '{"index_symbol":"000300.SH","end_date":"2024-01-02"}'
```

**输入参数**:

| 参数 | 类型 | 必填 | 默认值 | 说明 |
|------|------|------|--------|------|
| index_symbol | string | 否 | "000300.SH" | 指数代码 |
| end_date | string | 否 | "2024-01-02" | 结束日期 |

**输出字段**: pe_ttm, pb, total_market_cap, float_market_cap 等

---

### 7. get_index_components

**描述**: 获取指数成分股列表

**CLI 示例**:
```bash
node bigquant_data_cli.js get_index_components '{"index_symbol":"000300.SH"}'
```

**输入参数**:

| 参数 | 类型 | 必填 | 默认值 | 说明 |
|------|------|------|--------|------|
| index_symbol | string | 否 | "000300.SH" | 指数代码 |

**输出**:
```json
{
  "data": ["000001.SZ", "000002.SZ", ...],
  "count": 300
}
```

---

### 8. get_trading_calendar / get_trade_days

**描述**: 获取交易日日历

**CLI 示例**:
```bash
node bigquant_data_cli.js get_trading_calendar '{"count":5}'
```

**输入参数**:

| 参数 | 类型 | 必填 | 默认值 | 说明 |
|------|------|------|--------|------|
| start_date | string | 否 | - | 开始日期 |
| end_date | string | 否 | - | 结束日期 |
| count | number | 否 | 10 | 返回条数 |

**输出**:
```json
{
  "data": ["2026-04-24", "2026-04-27", "2026-04-28", "2026-04-29", "2026-04-30"],
  "count": 5
}
```

---

### 9. get_stock_info

**描述**: 获取单只股票的基本信息

**CLI 示例**:
```bash
node bigquant_data_cli.js get_stock_info '{"symbol":"000001.SZ"}'
```

**输入参数**:

| 参数 | 类型 | 必填 | 默认值 | 说明 |
|------|------|------|--------|------|
| symbol | string | 否 | "000001.SZ" | 股票代码 |

**输出**:
```json
{
  "data": {
    "date": "2024-01-02 00:00:00",
    "instrument": "000001.SZ",
    "name": "平安银行",
    "type": "stock"
  }
}
```

---

### 10. get_all_securities

**描述**: 获取证券列表

**CLI 示例**:
```bash
node bigquant_data_cli.js get_all_securities '{"types":["stock"]}'
```

**输入参数**:

| 参数 | 类型 | 必填 | 默认值 | 说明 |
|------|------|------|--------|------|
| types | array | 否 | ["stock"] | 证券类型 |

**输出字段**: date, instrument, name, type 等

---

### 11. get_industry_list

**描述**: 获取行业分类列表

**CLI 示例**:
```bash
node bigquant_data_cli.js get_industry_list '{}'
```

**输出**:
```json
{
  "data": ["cs", "hs2023", "sw2014", "sw2021"],
  "count": 4
}
```

---

### 12. get_industry_classification

**描述**: 获取行业分类体系

**CLI 示例**:
```bash
node bigquant_data_cli.js get_industry_classification '{"symbols":["000001.SZ","000002.SZ","600519.SH"]}'
```

**输出字段**: industry, industry_level1_name, industry_level1_code, industry_level2_name, industry_level3_name, industry_level4_name 等

---

### 13. get_stock_industry

**描述**: 获取个股行业信息

**CLI 示例**:
```bash
node bigquant_data_cli.js get_stock_industry '{"symbol":"000001.SZ"}'
```

---

### 14. get_financial

**描述**: 获取财务报表数据

**CLI 示例**:
```bash
node bigquant_data_cli.js get_financial '{"symbol":"000001.SZ","table":"balance_sheet"}'
```

**输入参数**:

| 参数 | 类型 | 必填 | 默认值 | 说明 |
|------|------|------|--------|------|
| symbol | string | 否 | "000001.SZ" | 股票代码 |
| table | string | 否 | "balance_sheet" | balance_sheet / income / cash_flow |
| start_date | string | 否 | "2020-01-01" | 开始日期 |
| end_date | string | 否 | "2024-12-31" | 结束日期 |

**输出字段**: 资产负债表/利润表/现金流量表全部字段

---

### 15. get_finance_indicators

**描述**: 获取财务指标数据

**CLI 示例**:
```bash
node bigquant_data_cli.js get_finance_indicators '{"symbol":"000001.SZ"}'
```

---

### 16. get_dividend

**描述**: 获取分红送转数据

**CLI 示例**:
```bash
node bigquant_data_cli.js get_dividend '{"symbol":"000001.SZ"}'
```

**输入参数**:

| 参数 | 类型 | 必填 | 默认值 | 说明 |
|------|------|------|--------|------|
| symbol | string | 否 | "000001.SZ" | 股票代码 |

**输出字段**: date, instrument, report_date, publish_date, bonus_rate, cash_before_tax, cash_after_tax, register_date, ex_date

---

### 17. get_market_spot

**描述**: 获取全市场行情快照

**CLI 示例**:
```bash
node bigquant_data_cli.js get_market_spot '{"date":"2024-01-02","count":5}'
```

**输入参数**:

| 参数 | 类型 | 必填 | 默认值 | 说明 |
|------|------|------|--------|------|
| date | string | 否 | 当天 | 交易日期 |
| count | number | 否 | 50 | 返回条数 |

**输出字段**: instrument, open, high, low, close, volume, amount, change_ratio, turn

---

### 18. get_money_flow

**描述**: 获取资金流向数据

**CLI 示例**:
```bash
node bigquant_data_cli.js get_money_flow '{"symbol":"000001.SZ"}'
```

---

### 19. get_shareholder_data

**描述**: 获取股东人数数据

**CLI 示例**:
```bash
node bigquant_data_cli.js get_shareholder_data '{"symbol":"000001.SZ"}'
```

---

### 20. get_suspend_data

**描述**: 获取停复牌数据

**CLI 示例**:
```bash
node bigquant_data_cli.js get_suspend_data '{"symbol":"000001.SZ"}'
```

**输出字段**: date, instrument, suspend_period, suspend_reason

---

### 21. get_limit_up_pool

**描述**: 获取涨停股池

**CLI 示例**:
```bash
node bigquant_data_cli.js get_limit_up_pool '{"date":"2024-01-02"}'
```

**输出字段**: instrument, open, high, low, close, volume, amount, pre_close, change_ratio, upper_limit

---

### 22. get_limit_down_pool

**描述**: 获取跌停股池

**CLI 示例**:
```bash
node bigquant_data_cli.js get_limit_down_pool '{"date":"2024-01-02"}'
```

**输出字段**: instrument, open, high, low, close, volume, amount, pre_close, change_ratio, lower_limit

---

### 23. get_margin_trading

**描述**: 获取融资融券数据

**CLI 示例**:
```bash
node bigquant_data_cli.js get_margin_trading '{"symbol":"000001.SZ"}'
```

---

### 24. get_concept_list

**描述**: 获取概念板块列表

**CLI 示例**:
```bash
node bigquant_data_cli.js get_concept_list '{}'
```

**输出**: data: [{concept_name, concept_code}], count

---

### 25. get_concept_constituents

**描述**: 获取概念板块成分股

**CLI 示例**:
```bash
node bigquant_data_cli.js get_concept_constituents '{"concept_code":"BK0001"}'
```

**输出**: data: [股票代码列表], count

---

### 26. get_st_stocks

**描述**: 获取 ST 股票列表

**CLI 示例**:
```bash
node bigquant_data_cli.js get_st_stocks '{}'
```

**输出字段**: instrument, name

---

### 27. get_etf_list / get_etf_hist

**描述**: ETF 列表 / ETF 历史行情

**CLI 示例**:
```bash
node bigquant_data_cli.js get_etf_list '{}'
node bigquant_data_cli.js get_etf_hist '{"symbol":"510050.SH","count":3}'
```

---

### 28. get_convert_bond_list / get_convert_bond_hist

**描述**: 可转债列表 / 可转债历史行情

**CLI 示例**:
```bash
node bigquant_data_cli.js get_convert_bond_list '{}'
node bigquant_data_cli.js get_convert_bond_hist '{"symbol":"110044.SH","count":3}'
```

---

### 29. get_macro_data

**描述**: 获取宏观数据

**CLI 示例**:
```bash
node bigquant_data_cli.js get_macro_data '{"indicator":"GDP"}'
```

**输入参数**:

| 参数 | 类型 | 必填 | 默认值 | 说明 |
|------|------|------|--------|------|
| indicator | string | 否 | "GDP" | GDP/CPI/PPI/PMI/MONEY_SUPPLY/M2 |
| count | number | 否 | 20 | 返回条数 |

---

## JoinQuant 接口清单

### 通用信息

| 项目 | 内容 |
|------|------|
| CLI 文件 | `data_source/joinquant/joinquant_data_cli.js` |
| 调用方式 | `node joinquant_data_cli.js --function <func> --params '<json>'` |
| 环境变量 | `JOINQUANT_SESSION_FILE` |
| 执行引擎 | JoinQuant Research Notebook（Python） |
| 股票代码格式 | `000001.XSHE` / `600000.XSHG`（X 前缀） |
| 返回结构 | `{function, shape, data_type, data}` |

---

### 1. get_stock_daily

**描述**: 获取股票日线行情

**CLI 示例**:
```bash
node joinquant_data_cli.js --function get_stock_daily --params '{"symbol":"000001.XSHE","count":5}'
```

**输入参数**:

| 参数 | 类型 | 必填 | 默认值 | 说明 |
|------|------|------|--------|------|
| symbol | string | 是 | - | 股票代码（X 前缀） |
| start_date | string | 否 | - | 开始日期 YYYY-MM-DD |
| end_date | string | 否 | - | 结束日期 YYYY-MM-DD |
| count | number | 否 | - | 获取数量 |
| adjust | string | 否 | qfq | 复权类型: qfq/hfq/none |

**输出字段**:

| 字段 | 类型 | 说明 |
|------|------|------|
| function | string | 函数名 |
| shape | string | 形状如 "(5, 12)" |
| data_type | string | "DataFrame" |
| data | string/array | DataFrame 格式的字符串内容/JSON |
| data[].date | string | 日期 |
| data[].open | number | 开盘价 |
| data[].close | number | 收盘价 |
| data[].high | number | 最高价 |
| data[].low | number | 最低价 |
| data[].volume | number | 成交量 |
| data[].money | number | 成交额（注意：字段名为 money） |
| data[].high_limit | number | 涨停价 |
| data[].low_limit | number | 跌停价 |
| data[].avg | number | 均价 |
| data[].pre_close | number | 昨收盘 |
| data[].paused | bool | 是否停牌 |
| columns | array | 列名列表 |
| shape | string | 形状 |

**输出示例**:
```json
{
  "function": "get_stock_daily",
  "shape": "(5, 11)",
  "data_type": "DataFrame",
  "data": [...]
}
```

---

### 2. get_stock_daily_batch

**描述**: 批量获取多只股票的日线行情

**CLI 示例**:
```bash
node joinquant_data_cli.js --function get_stock_daily_batch --params '{"symbols":["000001.XSHE","000002.XSHE"],"count":5}'
```

**输入参数**:

| 参数 | 类型 | 必填 | 说明 |
|------|------|------|------|
| symbols | array | 是 | 股票代码列表 |
| start_date | string | 否 | 开始日期 |
| end_date | string | 否 | 结束日期 |
| count | number | 否 | 获取数量 |
| adjust | string | 否 | 复权类型 |

**输出**: MultiIndex DataFrame（按股票和日期分层索引）

---

### 3. get_stock_minute

**描述**: 获取分钟行情

**CLI 示例**:
```bash
node joinquant_data_cli.js --function get_stock_minute --params '{"symbol":"000001.XSHE","date":"2026-04-30","freq":"5min"}'
```

**输入参数**:

| 参数 | 类型 | 必填 | 默认值 | 说明 |
|------|------|------|--------|------|
| symbol | string | 是 | - | 股票代码 |
| date | string | 是 | - | 交易日期 |
| freq | string | 否 | "5min" | 1min/5min/15min/30min/60min |

**输出字段**: open, close, high, low, volume, money, date

---

### 4. get_call_auction

**描述**: 获取集合竞价数据

**CLI 示例**:
```bash
node joinquant_data_cli.js --function get_call_auction --params '{"symbol":"000001.XSHE","date":"2026-04-30"}'
```

---

### 5. get_ticks

**描述**: 获取 Tick 级数据

**CLI 示例**:
```bash
node joinquant_data_cli.js --function get_ticks --params '{"symbol":"000001.XSHE","date":"2026-04-30"}'
```

---

### 6. get_valuation

**描述**: 获取股票估值数据

**CLI 示例**:
```bash
node joinquant_data_cli.js --function get_valuation --params '{"symbol":"000001.XSHE","start_date":"2024-01-01","end_date":"2024-01-02"}'
```

**输入参数**: symbol, start_date, end_date

**输出字段**: pe_ratio, pb_ratio, ps_ratio, pcf_ratio, market_cap, circulating_market_cap

---

### 7. get_index_valuation

**描述**: 获取指数估值数据

**CLI 示例**:
```bash
node joinquant_data_cli.js --function get_index_valuation --params '{"index_symbol":"000300.XSHG","start_date":"2024-01-01","end_date":"2024-01-02"}'
```

---

### 8. get_financial

**描述**: 获取财务报表数据

**CLI 示例**:
```bash
node joinquant_data_cli.js --function get_financial --params '{"symbol":"000001.XSHE","table":"income","period":"quarterly"}'
```

**输入参数**:

| 参数 | 类型 | 必填 | 说明 |
|------|------|------|------|
| symbol | string | 是 | 股票代码 |
| table | string | 否 | income/balance/cashflow |
| period | string | 否 | quarterly/annual/ttm |

---

### 9. get_finance_indicators

**描述**: 获取财务指标数据

**CLI 示例**:
```bash
node joinquant_data_cli.js --function get_finance_indicators --params '{"symbol":"000001.XSHE"}'
```

---

### 10. get_dividend

**描述**: 获取分红送转数据

**CLI 示例**:
```bash
node joinquant_data_cli.js --function get_dividend --params '{"symbol":"000001.XSHE"}'
```

---

### 11. get_index_daily

**描述**: 获取指数日线行情

**CLI 示例**:
```bash
node joinquant_data_cli.js --function get_index_daily --params '{"symbol":"000300.XSHG","count":5}'
```

**输出字段**: open, close, high, low, volume, money（注意：money 可能是 rename 为 amount）

---

### 12. get_index_components

**描述**: 获取指数成分股列表

**CLI 示例**:
```bash
node joinquant_data_cli.js --function get_index_components --params '{"index_symbol":"000300.XSHG"}'
```

**输出**: 股票代码列表（list）

---

### 13. get_index_list

**描述**: 获取指数列表

**CLI 示例**:
```bash
node joinquant_data_cli.js --function get_index_list --params '{"date":"2024-01-02"}'
```

---

### 14. get_industry_daily

**描述**: 获取行业指数日线行情

**CLI 示例**:
```bash
node joinquant_data_cli.js --function get_industry_daily --params '{"industry_code":"SW1_BANK","count":5}'
```

---

### 15. get_industry_list

**描述**: 获取行业分类列表

**CLI 示例**:
```bash
node joinquant_data_cli.js --function get_industry_list --params '{"level":"sw_l1"}'
```

---

### 16. get_industry_classification

**描述**: 获取行业分类信息

**CLI 示例**:
```bash
node joinquant_data_cli.js --function get_industry_classification --params '{"symbols":["000001.XSHE","000002.XSHE"]}'
```

---

### 17. get_industry_stocks

**描述**: 获取行业成分股

**CLI 示例**:
```bash
node joinquant_data_cli.js --function get_industry_stocks --params '{"industry_code":"SW1_BANK"}'
```

---

### 18. get_market_spot

**描述**: 获取全市场行情快照

**CLI 示例**:
```bash
node joinquant_data_cli.js --function get_market_spot --params '{"date":"2024-01-02"}'
```

---

### 19. get_money_flow

**描述**: 获取资金流向数据

**CLI 示例**:
```bash
node joinquant_data_cli.js --function get_money_flow --params '{"symbol":"000001.XSHE","start_date":"2024-01-01","end_date":"2024-01-02"}'
```

---

### 20. get_money_flow_pro

**描述**: 获取资金流向数据（新版）

---

### 21. get_analyst_forecast

**描述**: 获取分析师预测数据

---

### 22. get_shareholder_data

**描述**: 获取股东人数数据

---

### 23. get_trading_calendar

**描述**: 获取交易日日历

**CLI 示例**:
```bash
node joinquant_data_cli.js --function get_trading_calendar --params '{"start_date":"2024-01-01","end_date":"2024-12-31"}'
```

---

### 24. get_stock_info

**描述**: 获取股票基本信息

**CLI 示例**:
```bash
node joinquant_data_cli.js --function get_stock_info --params '{"symbol":"000001.XSHE"}'
```

**输出字段**: name, list_date, delist_date, type, status

---

### 25. get_security_info

**描述**: 获取标的详细信息

**输出字段**: code, name, type, list_date, delist_date, status

---

### 26. get_extras

**描述**: 获取 ST 信息等

---

### 27. get_all_trade_days

**描述**: 获取所有交易日

---

### 28. get_dragon_tiger_list

**描述**: 获取龙虎榜明细

---

### 29. get_dragon_tiger_summary

**描述**: 获取龙虎榜汇总

---

### 30. get_limit_up_pool

**描述**: 获取涨停股池

**CLI 示例**:
```bash
node joinquant_data_cli.js --function get_limit_up_pool --params '{"date":"2024-01-02"}'
```

**输出字段**: symbol（注意 JoinQuant 用 symbol 而非 instrument）, close, high_limit

---

### 31. get_limit_down_pool

**描述**: 获取跌停股池

**输出字段**: symbol, close, low_limit

---

### 32. get_limit_stats

**描述**: 获取涨跌停统计

**输出字段**: date, total_stocks, limit_up, limit_down, limit_up_ratio, limit_down_ratio

---

### 33. get_restricted_release

**描述**: 获取限售解禁数据

---

### 34. get_restricted_release_detail

**描述**: 获取限售解禁明细

---

### 35. get_margin_trading

**描述**: 获取融资融券汇总数据

---

### 36. get_mtss

**描述**: 获取个股融资融券数据

---

### 37. get_margincash_stocks

**描述**: 获取融资标的列表

---

### 38. get_marginsec_stocks

**描述**: 获取融券标的列表

---

### 39. get_ah_premium

**描述**: 获取 AH 股溢价率

---

### 40. get_north_money / get_north_money_holdings / get_north_top_active

**描述**: 北向资金相关接口

---

### 41. get_concept_list

**描述**: 获取概念板块列表

**输出字段**: code, name, start_date

---

### 42. get_concept_constituents

**描述**: 获取概念板块成分股

---

### 43. get_concept

**描述**: 获取股票所属概念

---

### 44. get_stock_industry

**描述**: 获取个股行业信息

---

### 45. get_st_stocks

**描述**: 获取 ST 股票列表

**输出**: 股票代码列表（list）

---

### 46. get_etf_list

**描述**: 获取 ETF 列表

**输出字段**: symbol, display_name, name, start_date, end_date, type

---

### 47. get_etf_hist

**描述**: 获取 ETF 历史行情

---

### 48. get_lof_list / get_fund_list

**描述**: LOF / 基金列表

---

### 49. get_fund_nav

**描述**: 获取基金净值数据

---

### 50. get_fund_portfolio / get_fund_portfolio_stock

**描述**: 基金资产组合 / 持仓股票

---

### 51. get_convert_bond_list

**描述**: 获取可转债列表

---

### 52. get_convert_bond_hist

**描述**: 获取可转债历史行情

---

### 53. get_all_factors

**描述**: 获取聚宽因子库所有因子

---

### 54. get_factor_kanban_values

**描述**: 获取因子看板数据

---

### 55. get_performance_forecast / get_performance_express

**描述**: 业绩预告 / 业绩快报

---

### 56. get_equity_pledge

**描述**: 获取股权质押数据

---

### 57. get_name_history

**描述**: 获取股票名称变更记录

---

### 58. get_top_shareholders / get_top10_float_shareholders

**描述**: 前十大股东 / 前十大流通股东

---

### 59. get_shareholder_changes

**描述**: 获取股东增减持数据

---

### 60. get_block_deal

**描述**: 获取大宗交易数据

---

### 61. get_capital_change

**描述**: 获取股本变动数据

---

### 62. get_employee_info

**描述**: 获取员工信息

---

### 63. get_all_securities

**描述**: 获取证券列表

**CLI 示例**:
```bash
node joinquant_data_cli.js --function get_all_securities --params '{"types":["stock"]}'
```

**输出字段**: symbol, display_name, name, start_date, end_date, type

---

### 64. get_trade_days

**描述**: 获取交易日列表

**CLI 示例**:
```bash
node joinquant_data_cli.js --function get_trade_days --params '{"count":10}'
```

**输出**: 交易日数组

---

### 65. get_current_data

**描述**: 获取当前行情数据

---

## RiceQuant 接口清单

### 通用信息

| 项目 | 内容 |
|------|------|
| CLI 文件 | `data_source/ricequant/ricequant_data_cli.js` |
| 调用方式 | `node ricequant_data_cli.js <function> '<json_params>'` |
| 环境变量 | `RICEQUANT_SESSION_FILE` + `RICEQUANT_NOTEBOOK_URL` |
| 执行引擎 | RiceQuant Research Notebook（Python） |
| 股票代码格式 | `000001.XSHE` / `600000.XSHG`（X 前缀，与 JQ 一致） |
| 返回结构 | `{data, columns?, shape?, count?, error?}` |

---

### 1. get_stock_daily

**描述**: 获取股票日线行情

**CLI 示例**:
```bash
RICEQUANT_SESSION_FILE=/path/to/session.json \
RICEQUANT_NOTEBOOK_URL="https://www.ricequant.com/research/user/xxx" \
node ricequant_data_cli.js get_stock_daily '{"symbol":"000001.XSHE","count":5}'
```

**输入参数**:

| 参数 | 类型 | 必填 | 默认值 | 说明 |
|------|------|------|--------|------|
| symbol | string | 否 | "000001.XSHE" | 股票代码（自动 normalize） |
| start_date | string | 否 | - | 开始日期 |
| end_date | string | 否 | - | 结束日期 |
| count | number | 否 | - | 获取数量 |

**输出字段**:

| 字段 | 类型 | 说明 |
|------|------|------|
| data[].open | number | 开盘价 |
| data[].close | number | 收盘价 |
| data[].high | number | 最高价 |
| data[].low | number | 最低价 |
| data[].volume | number | 成交量 |
| data[].total_turnover | number | 成交额（注意：字段名为 total_turnover） |
| data[].limit_up | number | 涨停价 |
| data[].limit_down | number | 跌停价 |
| columns | array | 列名列表 |
| shape | array | 形状 [rows, cols] |

**输出示例**:
```json
{
  "data": [
    {
      "open": 10.98,
      "close": 11,
      "high": 11.03,
      "low": 10.92,
      "volume": 58271012,
      "total_turnover": 639781173.32,
      "limit_up": 12.1,
      "limit_down": 9.9
    }
  ],
  "columns": ["open", "close", "high", "low", "volume", "total_turnover", "limit_up", "limit_down"],
  "shape": [5, 7]
}
```

---

### 2. get_stock_daily_batch

**描述**: 批量获取多只股票日线行情

**CLI 示例**:
```bash
node ricequant_data_cli.js get_stock_daily_batch '{"symbols":["000001.XSHE","000002.XSHE"],"count":5}'
```

**输入参数**:

| 参数 | 类型 | 必填 | 默认值 | 说明 |
|------|------|------|--------|------|
| symbols | array | 否 | ["000001.XSHE","000002.XSHE"] | 股票代码列表 |
| start_date | string | 否 | - | 开始日期 |
| end_date | string | 否 | - | 结束日期 |
| count | number | 否 | - | 获取数量 |

**输出**: 按 symbol 分组的对象，每个 symbol 独立为 `{data, columns, shape}`

```json
{
  "000001.XSHE": {"data": [...], "columns": [...], "shape": [...]},
  "000002.XSHE": {"data": [...], "columns": [...], "shape": [...]}
}
```

---

### 3. get_stock_minute

**描述**: 获取分时行情数据

**CLI 示例**:
```bash
node ricequant_data_cli.js get_stock_minute '{"symbol":"000001.XSHE","freq":"5min","count":10}'
```

**输入参数**:

| 参数 | 类型 | 必填 | 默认值 | 说明 |
|------|------|------|--------|------|
| symbol | string | 否 | "000001.XSHE" | 股票代码 |
| start_date | string | 否 | - | 开始日期 |
| end_date | string | 否 | - | 结束日期 |
| count | number | 否 | - | 数量 |
| freq | string | 否 | "5min" | 1min/5min/15min/30min/60min |

**输出字段**: open, close, high, low, volume, total_turnover

---

### 4. get_call_auction

**状态**: ❌ 不支持

---

### 5. get_valuation

**描述**: 获取股票估值数据

**CLI 示例**:
```bash
node ricequant_data_cli.js get_valuation '{"symbol":"000001.XSHE","end_date":"2024-01-02"}'
```

**输入参数**:

| 参数 | 类型 | 必填 | 默认值 | 说明 |
|------|------|------|--------|------|
| symbol | string | 否 | "000001.XSHE" | 股票代码 |
| start_date | string | 否 | - | 开始日期 |
| end_date | string | 否 | - | 结束日期 |

**输出字段**: pe_ratio, pb_ratio, ps_ratio, pcf_ratio, market_cap, circulating_market_cap

---

### 6. get_valuation_batch

**描述**: 批量获取多只股票估值

**CLI 示例**:
```bash
node ricequant_data_cli.js get_valuation_batch '{"symbols":["000001.XSHE","000002.XSHE"],"end_date":"2024-01-02"}'
```

**输出**: 按 symbol 分组的对象

---

### 7. get_index_valuation

**状态**: ❌ 不支持

---

### 8. get_financial

**描述**: 获取财务报表数据

**CLI 示例**:
```bash
node ricequant_data_cli.js get_financial '{"symbol":"000001.XSHE","table":"income","period":"quarterly"}'
```

**输入参数**:

| 参数 | 类型 | 必填 | 说明 |
|------|------|------|------|
| symbol | string | 否 | 股票代码 |
| table | string | 否 | income/balance/cashflow |
| period | string | 否 | quarterly/annual/ttm |

---

### 9. get_finance_indicators

**状态**: ⚠️ 有权限/模块问题（No module named 'rqdatac.fundamentals'）

---

### 10. get_dividend

**状态**: ❌ 不支持

---

### 11. get_index_daily

**描述**: 获取指数日线行情

**CLI 示例**:
```bash
node ricequant_data_cli.js get_index_daily '{"symbol":"000300.XSHG","count":5}'
```

**输入参数**:

| 参数 | 类型 | 必填 | 默认值 | 说明 |
|------|------|------|--------|------|
| symbol | string | 否 | "000300.XSHG" | 指数代码 |
| start_date | string | 否 | - | 开始日期 |
| end_date | string | 否 | - | 结束日期 |
| count | number | 否 | - | 数量 |

**输出字段**: open, close, high, low, volume, total_turnover

---

### 12. get_index_components

**描述**: 获取指数成分股列表

**CLI 示例**:
```bash
node ricequant_data_cli.js get_index_components '{"index_symbol":"000300.XSHG"}'
```

**输入参数**:

| 参数 | 类型 | 必填 | 默认值 | 说明 |
|------|------|------|--------|------|
| index_symbol | string | 否 | "000300.XSHG" | 指数代码 |
| date | string | 否 | - | 查询日期 |

**输出**:
```json
{
  "data": ["688012.XSHG", "688506.XSHG", ...],
  "count": 300
}
```

---

### 13. get_index_weights

**状态**: ❌ 不支持

---

### 14. get_industry_list

**状态**: ❌ 不支持

---

### 15. get_industry_classification

**状态**: ❌ 不支持

---

### 16. get_stock_industry

**描述**: 获取个股行业信息

**CLI 示例**:
```bash
node ricequant_data_cli.js get_stock_industry '{"symbol":"000001.XSHE"}'
```

**输出**: 行业分类信息

---

### 17. get_industry_daily

**状态**: ❌ 不支持

---

### 18. get_bond_yield

**状态**: ❌ 不支持

---

### 19. get_market_spot

**描述**: 获取全市场行情快照

**CLI 示例**:
```bash
node ricequant_data_cli.js get_market_spot '{"date":"2026-04-29"}'
```

**输出字段**: close, volume, total_turnover（注意可能重命名 symbol）

---

### 20. get_money_flow / get_north_money / get_north_money_holdings

**状态**: ❌ 不支持

---

### 21. get_macro_indicator

**状态**: ❌ 不支持（或其子接口可用）

**支持子接口**:
- get_cpi_data
- get_ppi_data
- get_pmi_index
- get_m2_supply
- get_gdp
- get_shibor_rate

---

### 22. get_margin_trading

**状态**: ❌ 不支持

---

### 23. get_trading_calendar

**描述**: 获取交易日日历

**CLI 示例**:
```bash
node ricequant_data_cli.js get_trading_calendar '{"count":3}'
```

**输入参数**:

| 参数 | 类型 | 必填 | 默认值 | 说明 |
|------|------|------|--------|------|
| start_date | string | 否 | - | 开始日期 |
| end_date | string | 否 | - | 结束日期 |
| count | number | 否 | - | 返回条数 |

**输出**:
```json
{
  "data": ["2026-04-28", "2026-04-29", "2026-04-30"],
  "count": 3
}
```

---

### 24. get_trade_days

**描述**: 获取交易日列表

**CLI 示例**:
```bash
node ricequant_data_cli.js get_trade_days '{"count":5}'
```

**输出**: 交易日字符串数组

---

### 25. get_stock_info

**描述**: 获取股票基本信息

**CLI 示例**:
```bash
node ricequant_data_cli.js get_stock_info '{"symbol":"000001.XSHE"}'
```

---

### 26. get_all_securities

**描述**: 获取证券列表

**CLI 示例**:
```bash
node ricequant_data_cli.js get_all_securities '{"types":["stock"]}'
```

**输入参数**:

| 参数 | 类型 | 必填 | 说明 |
|------|------|------|------|
| types | array | 否 | stock/etf/index/convertible_bond 等 |
| date | string | 否 | 查询日期 |

**输出字段（RiceQuant 原生）**: order_book_id, symbol, type, listed_date, de_listed_date, status, exchange 等

---

### 27. get_ah_premium

**状态**: ❌ 不支持

---

### 28. get_dragon_tiger_list / get_dragon_tiger_summary

**状态**: ❌ 不支持

---

### 29. get_limit_up_pool

**描述**: 获取涨停股池

**CLI 示例**:
```bash
node ricequant_data_cli.js get_limit_up_pool '{"date":"2026-04-29"}'
```

**输出字段**: close, limit_up, limit_down

---

### 30. get_limit_down_pool

**描述**: 获取跌停股池

**输出字段**: close, limit_up, limit_down

---

### 31. get_limit_stats

**状态**: ❌ 不支持

---

### 32. get_limit_list

**描述**: 获取个股涨跌停历史

**输出字段**: close, limit_up, limit_down, limit_type

---

### 33. get_block_deal / get_block_deal_summary

**状态**: ❌ 不支持

---

### 34. get_equity_pledge / get_restricted_release

**状态**: ❌ 不支持

---

### 35. get_concept_list / get_concept_constituents

**状态**: ❌ 不支持

---

### 36. get_st_stocks

**描述**: 获取 ST 股票列表

**CLI 示例**:
```bash
node ricequant_data_cli.js get_st_stocks '{}'
```

**输出**: 股票代码列表

---

### 37. get_name_history

**状态**: ❌ 不支持

---

### 38. get_etf_list

**描述**: 获取 ETF 列表

**CLI 示例**:
```bash
node ricequant_data_cli.js get_etf_list '{}'
```

**输出字段（RiceQuant 原生）**: order_book_id, symbol, type, listed_date, de_listed_date 等

---

### 39. get_etf_hist

**描述**: 获取 ETF 历史行情

**CLI 示例**:
```bash
node ricequant_data_cli.js get_etf_hist '{"symbol":"510300.XSHG","count":5}'
```

**输出字段**: open, close, high, low, volume, total_turnover

---

### 40. get_fund_nav

**描述**: 获取基金净值

**输出字段**: close, total_turnover

---

### 41. get_convert_bond_list

**描述**: 获取可转债列表

**CLI 示例**:
```bash
node ricequant_data_cli.js get_convert_bond_list '{}'
```

**输出字段**: order_book_id, symbol, type, listed_date, de_listed_date, exchange, status, stock_code 等

---

### 42. get_convert_bond_hist

**状态**: ⚠️ 权限问题（无权限访问可转债日线）

---

### 43. get_fund_portfolio / get_lof_list

**状态**: ❌ 不支持

---

### 44. get_futures_list

**描述**: 获取期货列表

---

### 45. get_futures_daily

**描述**: 获取期货日线行情

**额外字段**: open_interest, settlement, prev_settlement

---

### 46. get_dominant_futures

**状态**: ❌ 不支持

---

### 47. get_options_list / get_options_daily

**描述**: 期权列表/期权日线

**状态**: get_options_daily ⚠️ 权限问题

---

### 不支持接口汇总

以下 RiceQuant 不支持的接口（共 50+ 个）：

get_call_auction, get_index_valuation, get_dividend, get_index_weights,
get_industry_list, get_industry_classification, get_industry_daily,
get_bond_yield, get_money_flow, get_north_money, get_north_money_holdings,
get_analyst_forecast, get_shareholder_data, get_margin_trading,
get_ah_premium, get_limit_stats, get_dragon_tiger_list,
get_dragon_tiger_summary, get_block_deal, get_block_deal_summary,
get_equity_pledge, get_restricted_release, get_goodwill_data,
get_repurchase_data, get_performance_forecast, get_performance_express,
get_institutional_research, get_concept_list, get_concept_constituents,
get_name_history, get_fund_portfolio, get_lof_list, get_top_shareholders,
get_top10_float_shareholders, get_institution_holdings,
get_shareholder_changes, get_dominant_futures,
以及所有宏观指标独立接口（get_cpi_data, get_ppi_data 等）

---

## 关键差异对照

### 字段命名差异

| 标准含义 | BigQuant | JoinQuant | RiceQuant |
|---------|----------|-----------|-----------|
| 成交额 | amount | money | total_turnover |
| 股票代码 | instrument | symbol | order_book_id / symbol |
| 涨停价 | upper_limit | high_limit | limit_up |
| 跌停价 | lower_limit | low_limit | limit_down |
| 换手率 | turn | (需通过公式) | turnover_rate |

### 股票代码格式

| 交易所 | BigQuant | JoinQuant | RiceQuant |
|--------|----------|-----------|-----------|
| 深圳 | 000001.SZ | 000001.XSHE | 000001.XSHE |
| 上海 | 600000.SH | 600000.XSHG | 600000.XSHG |

### 批量查询返回结构

| 服务 | 格式 |
|------|------|
| BigQuant | 平铺数组，每条带 instrument 字段 |
| JoinQuant | MultiIndex DataFrame（按股票+日期分层索引） |
| RiceQuant | 按 symbol 分组的对象 `{symbol: {data, columns, shape}}` |

### CLI 参数风格

| 服务 | 格式 |
|------|------|
| BigQuant | `node cli.js <function> '<json_params>'`（positional） |
| JoinQuant | `node cli.js --function <func> --params '<json>'`（named） |
| RiceQuant | `node cli.js <function> '<json_params>'`（positional） |

### 返回结构顶层差异

| 服务 | 结构 |
|------|------|
| BigQuant | `{data, columns, shape, count?, error?}` |
| JoinQuant | `{function, shape, data_type, data}` |
| RiceQuant | `{data, columns?, shape?, count?, error?}` |
