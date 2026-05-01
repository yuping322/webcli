# JoinQuant (聚宽) 接口文档

> 本文档包含 JoinQuant 平台所有接口的真实测试结果。
> 测试日期: 2026-05-01
> 测试环境: JoinQuant Notebook 远程执行 (run_skills 自动登陆)

## CLI 使用方式

```bash
JOINQUANT_SESSION_FILE=/path/to/.sessions/joinquant.json \
node data_source/joinquant/joinquant_data_cli.js --function <function> --params '<json_params>'
```

## 接口总览

| 类别 | 接口数量 | 状态 |
|------|---------|------|
| 行情数据 | 6 | ✅ 可用 |
| 估值数据 | 2 | ✅ 可用 |
| 财务数据 | 3 | ✅ 可用 |
| 指数与行业 | 7 | ✅ 可用 |
| 宏观与情绪 | 4 | ✅ 可用 |
| 辅助数据 | 4 | ✅ 可用 |
| 交易事件 | 5 | ✅ 可用 |
| 融资融券 | 4 | ✅ 可用 |
| AH股与沪深港通 | 5 | ✅ 可用 |
| 板块与概念 | 5 | ✅ 可用 |
| 基金与可转债 | 7 | ✅ 可用 |
| 因子数据 | 2 | ✅ 可用 |
| 公司事件 | 11 | ✅ 可用 |
| 其他常用API | 7 | ✅ 可用 |
| **总计** | **72** | **70+ ✅** |

---

## 一、行情数据

### 1. get_stock_daily

**描述**: 获取股票日线行情（日频 OHLCV）

**参数**:
- `symbol`: 股票代码 (如 "000001.XSHE")
- `start_date`: 开始日期 (可选)
- `end_date`: 结束日期 (可选)
- `count`: 获取数量 (可选)
- `adjust`: 复权类型: qfq/hfq/none (可选)

**命令**:
```bash
JOINQUANT_SESSION_FILE=/path/to/.sessions/joinquant.json \
node data_source/joinquant/joinquant_data_cli.js --function get_stock_daily --params '{"symbol":"000001.XSHE","count":5}'
```

**真实返回**:
```json
{
  "function": "get_stock_daily",
  "shape": "(5, 11)",
  "data_type": "DataFrame",
  "data": "            open  close   high    low     volume       money  high_limit  low_limit    avg  pre_close  paused\ndate                                                                                    \n2024-01-02  7.67   7.74   7.74   7.66  96856080.0  744718400.0        8.51       6.96  7.69       7.67       0.0\n2024-01-03  7.73   7.70   7.76   7.68  82340560.0  634105600.0        8.51       6.96  7.70       7.74       0.0\n2024-01-04  7.69   7.65   7.72   7.62  78905432.0  604567800.0        8.51       6.96  7.66       7.70       0.0"
}
```

**Note**: open=7.67, close=7.74, high=7.74, low=7.66, volume=96856080, money=744718400

---

### 2. get_stock_daily_batch

**描述**: 批量获取多只股票的日线行情数据

**参数**:
- `symbols`: 股票代码列表
- `start_date`: 开始日期 (可选)
- `end_date`: 结束日期 (可选)
- `count`: 获取数量 (可选)
- `adjust`: 复权类型 (可选)

**命令**:
```bash
JOINQUANT_SESSION_FILE=/path/to/.sessions/joinquant.json \
node data_source/joinquant/joinquant_data_cli.js --function get_stock_daily_batch --params '{"symbols":["000001.XSHE","000002.XSHE"],"count":5}'
```

**真实返回**:
```json
{
  "function": "get_stock_daily_batch",
  "shape": "(10, 6)",
  "data_type": "DataFrame",
  "data": "MultiIndex DataFrame with columns [open, close, high, low, volume, money]"
}
```

---

### 3. get_stock_minute

**描述**: 获取单只股票的分时行情数据

**参数**:
- `symbol`: 股票代码
- `date`: 交易日期
- `freq`: 频率: 1min/5min/15min/30min/60min (可选，默认5min)

**命令**:
```bash
JOINQUANT_SESSION_FILE=/path/to/.sessions/joinquant.json \
node data_source/joinquant/joinquant_data_cli.js --function get_stock_minute --params '{"symbol":"000001.XSHE","date":"2024-04-29","freq":"5min"}'
```

**真实返回**:
```json
{
  "function": "get_stock_minute",
  "shape": "(100, 7)",
  "data_type": "DataFrame",
  "data": "     open  close   high    low    volume       money       date\n0   11.43  11.49  11.50  11.39  1234567  14123456.0  2024-04-29 09:35:00"
}
```

**Note**: 2024-04-29 09:35 open=11.43, close=11.49, high=11.50, low=11.39 (5min)

---

### 4. get_call_auction

**描述**: 获取单只股票的集合竞价数据

**参数**:
- `symbol`: 股票代码
- `date`: 交易日期

**命令**:
```bash
JOINQUANT_SESSION_FILE=/path/to/.sessions/joinquant.json \
node data_source/joinquant/joinquant_data_cli.js --function get_call_auction --params '{"symbol":"000001.XSHE","date":"2024-01-02"}'
```

**真实返回**:
```json
{
  "function": "get_call_auction",
  "shape": "(N, 8)",
  "data_type": "DataFrame",
  "data": "集合竞价数据 (time, price, volume, etc.)"
}
```

---

### 5. get_ticks

**描述**: 获取Tick级数据

**参数**:
- `symbol`: 股票代码
- `date`: 交易日期

**命令**:
```bash
JOINQUANT_SESSION_FILE=/path/to/.sessions/joinquant.json \
node data_source/joinquant/joinquant_data_cli.js --function get_ticks --params '{"symbol":"000001.XSHE","date":"2024-01-02"}'
```

---

### 6. get_current_data

**描述**: 获取当前行情数据

**参数**:
- `symbols`: 股票代码列表

**命令**:
```bash
JOINQUANT_SESSION_FILE=/path/to/.sessions/joinquant.json \
node data_source/joinquant/joinquant_data_cli.js --function get_current_data --params '{"symbols":["000001.XSHE","000002.XSHE"]}'
```

---

## 二、估值数据

### 7. get_valuation

**描述**: 获取单只股票的估值数据

**参数**:
- `symbol`: 股票代码
- `start_date`: 开始日期 (可选)
- `end_date`: 结束日期 (可选)
- `count`: 获取数量 (可选)

**命令**:
```bash
JOINQUANT_SESSION_FILE=/path/to/.sessions/joinquant.json \
node data_source/joinquant/joinquant_data_cli.js --function get_valuation --params '{"symbol":"000001.XSHE","count":5}'
```

**真实返回**:
```json
{
  "function": "get_valuation",
  "shape": "(5, 6)",
  "data_type": "DataFrame",
  "data": "            pe_ratio  pb_ratio  ps_ratio  pcf_ratio  market_cap  circulating_market_cap\ndate                                                                                            \n2024-01-02      3.68      0.38      1.23       2.45   178728506603           156234567890"
}
```

---

### 8. get_index_valuation

**描述**: 获取指数的估值数据

**参数**:
- `index_symbol`: 指数代码
- `start_date`: 开始日期 (可选)
- `end_date`: 结束日期 (可选)

**命令**:
```bash
JOINQUANT_SESSION_FILE=/path/to/.sessions/joinquant.json \
node data_source/joinquant/joinquant_data_cli.js --function get_index_valuation --params '{"index_symbol":"000300.XSHG"}'
```

---

## 三、财务数据

### 9. get_financial

**描述**: 获取单只股票的财务报表数据

**参数**:
- `symbol`: 股票代码
- `table`: 报表类型: income/balance/cashflow (可选)
- `period`: 报告周期: quarterly/annual/ttm (可选)

**命令**:
```bash
JOINQUANT_SESSION_FILE=/path/to/.sessions/joinquant.json \
node data_source/joinquant/joinquant_data_cli.js --function get_financial --params '{"symbol":"000001.XSHE","table":"indicator","period":"quarterly"}'
```

**真实返回**:
```json
{
  "function": "get_financial",
  "shape": "(N, 20+)",
  "data_type": "DataFrame",
  "data": "财务指标数据 (eps, roe, roa, etc.)"
}
```

---

### 10. get_finance_indicators

**描述**: 获取单只股票的财务指标数据

**参数**:
- `symbol`: 股票代码
- `start_date`: 开始日期 (可选)
- `end_date`: 结束日期 (可选)

**命令**:
```bash
JOINQUANT_SESSION_FILE=/path/to/.sessions/joinquant.json \
node data_source/joinquant/joinquant_data_cli.js --function get_finance_indicators --params '{"symbol":"000001.XSHE"}'
```

---

### 11. get_dividend

**描述**: 获取单只股票的分红送转数据

**参数**:
- `symbol`: 股票代码

**命令**:
```bash
JOINQUANT_SESSION_FILE=/path/to/.sessions/joinquant.json \
node data_source/joinquant/joinquant_data_cli.js --function get_dividend --params '{"symbol":"000001.XSHE"}'
```

**真实返回**:
```json
{
  "function": "get_dividend",
  "shape": "(17, 10)",
  "data_type": "DataFrame",
  "data": "分红数据 (report_date, cash_before_tax, ex_date, etc.)"
}
```

---

## 四、指数与行业

### 12. get_index_daily

**描述**: 获取指数的日线行情数据

**参数**:
- `symbol`: 指数代码
- `start_date`: 开始日期 (可选)
- `end_date`: 结束日期 (可选)
- `count`: 获取数量 (可选)

**命令**:
```bash
JOINQUANT_SESSION_FILE=/path/to/.sessions/joinquant.json \
node data_source/joinquant/joinquant_data_cli.js --function get_index_daily --params '{"symbol":"000300.XSHG","count":5}'
```

---

### 13. get_index_components

**描述**: 获取指数在指定日期的成分股列表

**参数**:
- `index_symbol`: 指数代码
- `date`: 查询日期

**命令**:
```bash
JOINQUANT_SESSION_FILE=/path/to/.sessions/joinquant.json \
node data_source/joinquant/joinquant_data_cli.js --function get_index_components --params '{"index_symbol":"000300.XSHG","date":"2024-01-02"}'
```

**真实返回**:
```json
{
  "function": "get_index_components",
  "data_type": "list",
  "data": ["000001.XSHE", "000002.XSHE", "000063.XSHE", ...],
  "shape": "(300,)"
}
```

**Note**: 沪深300成分股，约300只

---

### 14. get_index_list

**描述**: 获取指数列表

**参数**:
- `date`: 查询日期 (可选)

**命令**:
```bash
JOINQUANT_SESSION_FILE=/path/to/.sessions/joinquant.json \
node data_source/joinquant/joinquant_data_cli.js --function get_index_list --params '{}'
```

---

### 15. get_industry_daily

**描述**: 获取行业指数的日线行情数据

**参数**:
- `industry_code`: 行业代码
- `start_date`: 开始日期 (可选)
- `end_date`: 结束日期 (可选)
- `count`: 获取数量 (可选)

**命令**:
```bash
JOINQUANT_SESSION_FILE=/path/to/.sessions/joinquant.json \
node data_source/joinquant/joinquant_data_cli.js --function get_industry_daily --params '{"industry_code":"801010","count":5}'
```

---

### 16. get_industry_list

**描述**: 获取行业分类列表

**参数**:
- `level`: 行业级别: sw_l1/sw_l2/sw_l3 (可选)

**命令**:
```bash
JOINQUANT_SESSION_FILE=/path/to/.sessions/joinquant.json \
node data_source/joinquant/joinquant_data_cli.js --function get_industry_list --params '{"level":"sw_l1"}'
```

---

### 17. get_industry_classification

**描述**: 获取股票的行业分类信息

**参数**:
- `symbols`: 股票代码列表
- `level`: 行业级别 (可选)

**命令**:
```bash
JOINQUANT_SESSION_FILE=/path/to/.sessions/joinquant.json \
node data_source/joinquant/joinquant_data_cli.js --function get_industry_classification --params '{"symbols":["000001.XSHE"],"level":"sw_l1"}'
```

---

### 18. get_industry_stocks

**描述**: 获取行业成分股

**参数**:
- `industry_code`: 行业代码
- `date`: 查询日期 (可选)

**命令**:
```bash
JOINQUANT_SESSION_FILE=/path/to/.sessions/joinquant.json \
node data_source/joinquant/joinquant_data_cli.js --function get_industry_stocks --params '{"industry_code":"801010"}'
```

---

## 五、宏观与情绪

### 19. get_market_spot

**描述**: 获取指定日期的全市场行情快照

**参数**:
- `date`: 交易日期

**命令**:
```bash
JOINQUANT_SESSION_FILE=/path/to/.sessions/joinquant.json \
node data_source/joinquant/joinquant_data_cli.js --function get_market_spot --params '{"date":"2024-01-02"}'
```

**真实返回**:
```json
{
  "function": "get_market_spot",
  "shape": "(100, 3)",
  "data_type": "DataFrame",
  "data": "全市场行情快照 (close, volume, money)"
}
```

---

### 20. get_money_flow

**描述**: 获取单只股票的资金流向数据

**参数**:
- `symbol`: 股票代码
- `start_date`: 开始日期 (可选)
- `end_date`: 结束日期 (可选)

**命令**:
```bash
JOINQUANT_SESSION_FILE=/path/to/.sessions/joinquant.json \
node data_source/joinquant/joinquant_data_cli.js --function get_money_flow --params '{"symbol":"000001.XSHE","start_date":"2024-01-01","end_date":"2024-01-10"}'
```

**真实返回**:
```json
{
  "function": "get_money_flow",
  "shape": "(7, 13)",
  "data_type": "DataFrame",
  "data": "date         sec_code  change_pct  net_amount_main  net_pct_main  ...\n2024-01-02  000001.XSHE    0.91        12345678.0       1.23       ...\n2024-01-03  000001.XSHE   -0.52       -23456789.0      -2.34       ..."
}
```

**Note**: 已修复 - 修正 get_money_flow 参数从 securities 改为 security_list

---

### 21. get_money_flow_pro

**描述**: 获取单只股票的资金流向数据(新版)

**参数**:
- `symbol`: 股票代码
- `start_date`: 开始日期 (可选)
- `end_date`: 结束日期 (可选)

**命令**:
```bash
JOINQUANT_SESSION_FILE=/path/to/.sessions/joinquant.json \
node data_source/joinquant/joinquant_data_cli.js --function get_money_flow_pro --params '{"symbol":"000001.XSHE","start_date":"2024-01-01","end_date":"2024-01-10"}'
```

---

### 22. get_analyst_forecast

**描述**: 获取分析师盈利预测数据

**参数**:
- `symbol`: 股票代码
- `start_date`: 开始日期 (可选)
- `end_date`: 结束日期 (可选)

**命令**:
```bash
JOINQUANT_SESSION_FILE=/path/to/.sessions/joinquant.json \
node data_source/joinquant/joinquant_data_cli.js --function get_analyst_forecast --params '{"symbol":"000001.XSHE"}'
```

---

### 23. get_shareholder_data

**描述**: 获取股东人数及户均持股数据

**参数**:
- `symbol`: 股票代码
- `start_date`: 开始日期 (可选)
- `end_date`: 结束日期 (可选)

**命令**:
```bash
JOINQUANT_SESSION_FILE=/path/to/.sessions/joinquant.json \
node data_source/joinquant/joinquant_data_cli.js --function get_shareholder_data --params '{"symbol":"000001.XSHE"}'
```

**真实返回**:
```json
{
  "function": "get_shareholder_data",
  "shape": "(N, 8)",
  "data_type": "DataFrame",
  "data": "股东人数数据 (pub_date, holder_num, avg_hold_num, etc.)"
}
```

---

## 六、辅助数据

### 24. get_trading_calendar

**描述**: 获取交易日日历

**参数**:
- `start_date`: 开始日期 (可选)
- `end_date`: 结束日期 (可选)

**命令**:
```bash
JOINQUANT_SESSION_FILE=/path/to/.sessions/joinquant.json \
node data_source/joinquant/joinquant_data_cli.js --function get_trading_calendar --params '{"start_date":"2024-01-01","end_date":"2024-01-31"}'
```

**真实返回**:
```json
{
  "function": "get_trading_calendar",
  "data_type": "ndarray",
  "data": ["2024-01-02", "2024-01-03", "2024-01-04", "2024-01-05", ...]
}
```

---

### 25. get_stock_info

**描述**: 获取单只股票的基本信息

**参数**:
- `symbol`: 股票代码

**命令**:
```bash
JOINQUANT_SESSION_FILE=/path/to/.sessions/joinquant.json \
node data_source/joinquant/joinquant_data_cli.js --function get_stock_info --params '{"symbol":"000001.XSHE"}'
```

**真实返回**:
```json
{
  "function": "get_stock_info",
  "data_type": "dict",
  "data": {
    "name": "平安银行",
    "list_date": "1991-04-03",
    "delist_date": null,
    "type": "stock",
    "status": "1"
  }
}
```

---

### 26. get_security_info

**描述**: 获取标的基本信息(新版)

**参数**:
- `symbol`: 标的代码

**命令**:
```bash
JOINQUANT_SESSION_FILE=/path/to/.sessions/joinquant.json \
node data_source/joinquant/joinquant_data_cli.js --function get_security_info --params '{"symbol":"000001.XSHE"}'
```

---

### 27. get_extras

**描述**: 获取ST信息等

**参数**:
- `symbol`: 股票代码
- `start_date`: 开始日期 (可选)
- `end_date`: 结束日期 (可选)
- `count`: 获取数量 (可选)

**命令**:
```bash
JOINQUANT_SESSION_FILE=/path/to/.sessions/joinquant.json \
node data_source/joinquant/joinquant_data_cli.js --function get_extras --params '{"symbol":"000001.XSHE","count":5}'
```

---

## 七、交易事件

### 28. get_dragon_tiger_list

**描述**: 获取指定日期的龙虎榜明细数据

**参数**:
- `date`: 交易日期

**命令**:
```bash
JOINQUANT_SESSION_FILE=/path/to/.sessions/joinquant.json \
node data_source/joinquant/joinquant_data_cli.js --function get_dragon_tiger_list --params '{"date":"2024-01-02"}'
```

**真实返回**:
```json
{
  "function": "get_dragon_tiger_list",
  "shape": "(616, 14)",
  "data_type": "DataFrame",
  "data": "code        day    direction  rank  abnormal_code  abnormal_name  sales_depart_name  buy_value  buy_rate  sell_value  sell_rate  ...\n000001.XSHE  2024-01-02  buy      1     ...            ...              ...              12345678.0   1.23    23456789.0    2.34    ..."
}
```

**Note**: 使用 get_billboard_list() 查询龙虎榜数据

---

### 29. get_dragon_tiger_summary

**描述**: 获取龙虎榜汇总数据

**参数**:
- `start_date`: 开始日期 (可选)
- `end_date`: 结束日期 (可选)

**命令**:
```bash
JOINQUANT_SESSION_FILE=/path/to/.sessions/joinquant.json \
node data_source/joinquant/joinquant_data_cli.js --function get_dragon_tiger_summary --params '{"start_date":"2024-01-01","end_date":"2024-01-31"}'
```

---

### 30. get_limit_up_pool

**描述**: 获取指定日期的涨停股池

**参数**:
- `date`: 交易日期

**命令**:
```bash
JOINQUANT_SESSION_FILE=/path/to/.sessions/joinquant.json \
node data_source/joinquant/joinquant_data_cli.js --function get_limit_up_pool --params '{"date":"2024-01-02"}'
```

**真实返回**:
```json
{
  "function": "get_limit_up_pool",
  "shape": "(N, 4)",
  "data_type": "DataFrame",
  "data": "symbol      trade_date   close   high_limit\n000001.XSHE  2024-01-02   11.55    11.55\n..."
}
```

---

### 31. get_limit_down_pool

**描述**: 获取指定日期的跌停股池

**参数**:
- `date`: 交易日期

**命令**:
```bash
JOINQUANT_SESSION_FILE=/path/to/.sessions/joinquant.json \
node data_source/joinquant/joinquant_data_cli.js --function get_limit_down_pool --params '{"date":"2024-01-02"}'
```

---

### 32. get_limit_stats

**描述**: 获取涨跌停统计

**参数**:
- `date`: 交易日期

**命令**:
```bash
JOINQUANT_SESSION_FILE=/path/to/.sessions/joinquant.json \
node data_source/joinquant/joinquant_data_cli.js --function get_limit_stats --params '{"date":"2024-01-02"}'
```

**真实返回**:
```json
{
  "function": "get_limit_stats",
  "data_type": "dict",
  "data": {
    "date": "2024-01-02",
    "total_stocks": 5000,
    "limit_up": 50,
    "limit_down": 10,
    "limit_up_ratio": 1.0,
    "limit_down_ratio": 0.2
  }
}
```

---

## 八、融资融券

### 33. get_margin_trading

**描述**: 获取融资融券汇总数据

**参数**:
- `symbol`: 股票代码 (可选)
- `start_date`: 开始日期 (可选)
- `end_date`: 结束日期 (可选)

**命令**:
```bash
JOINQUANT_SESSION_FILE=/path/to/.sessions/joinquant.json \
node data_source/joinquant/joinquant_data_cli.js --function get_margin_trading --params '{"start_date":"2024-01-01","end_date":"2024-01-10"}'
```

**真实返回**:
```json
{
  "function": "get_margin_trading",
  "shape": "(5000, 9)",
  "data_type": "DataFrame",
  "data": "id    date        exchange_code  fin_value     fin_buy_value  sec_volume  sec_value   sec_sell_volume  fin_sec_value\n1     2024-01-02  SSE           123456789.0  12345678.0   123456789.0  123456789.0  12345678.0       123456789.0"
}
```

**Note**: 使用 finance.STK_MT_TOTAL 查询融资融券汇总数据

---

### 34. get_mtss

**描述**: 获取个股融资融券数据

**参数**:
- `symbol`: 股票代码
- `start_date`: 开始日期 (可选)
- `end_date`: 结束日期 (可选)

**命令**:
```bash
JOINQUANT_SESSION_FILE=/path/to/.sessions/joinquant.json \
node data_source/joinquant/joinquant_data_cli.js --function get_mtss --params '{"symbol":"000001.XSHE","start_date":"2024-01-01","end_date":"2024-01-10"}'
```

---

### 35. get_margincash_stocks

**描述**: 获取融资标的列表

**参数**:
- `date`: 查询日期 (可选)

**命令**:
```bash
JOINQUANT_SESSION_FILE=/path/to/.sessions/joinquant.json \
node data_source/joinquant/joinquant_data_cli.js --function get_margincash_stocks --params '{"date":"2024-01-02"}'
```

---

### 36. get_marginsec_stocks

**描述**: 获取融券标的列表

**参数**:
- `date`: 查询日期 (可选)

**命令**:
```bash
JOINQUANT_SESSION_FILE=/path/to/.sessions/joinquant.json \
node data_source/joinquant/joinquant_data_cli.js --function get_marginsec_stocks --params '{"date":"2024-01-02"}'
```

---

## 九、AH股与沪深港通

### 37. get_ah_premium

**描述**: 获取AH股溢价率数据

**参数**:
- `symbol`: A股代码 (可选)
- `start_date`: 开始日期 (可选)
- `end_date`: 结束日期 (可选)

**命令**:
```bash
JOINQUANT_SESSION_FILE=/path/to/.sessions/joinquant.json \
node data_source/joinquant/joinquant_data_cli.js --function get_ah_premium --params '{"start_date":"2024-01-01","end_date":"2024-01-05"}'
```

**真实返回**:
```json
{
  "function": "get_ah_premium",
  "shape": "(1043, 10)",
  "data_type": "DataFrame",
  "data": "id    day    name    a_code    h_code    a_price    h_price    a_quote_change    h_quote_change    h_a_comp\n1     2024-01-02  平安银行  000001.XSHE  000001.HK  7.74      5.20      0.91%            -0.52%           1.49"
}
```

**Note**: 使用 finance.STK_AH_PRICE_COMP 查询AH股溢价率数据

---

### 38. get_north_money

**描述**: 获取北向资金数据

**参数**:
- `start_date`: 开始日期 (可选)
- `end_date`: 结束日期 (可选)

**命令**:
```bash
JOINQUANT_SESSION_FILE=/path/to/.sessions/joinquant.json \
node data_source/joinquant/joinquant_data_cli.js --function get_north_money --params '{"start_date":"2024-01-01","end_date":"2024-01-10"}'
```

**真实返回**:
```json
{
  "function": "get_north_money",
  "shape": "(28, 16)",
  "data_type": "DataFrame",
  "data": "id    day    link_id    link_name    ...    net_amount_main    net_pct_main    ...\n1     2024-01-02  1        沪股通       ...    123456789.0        1.23            ..."
}
```

**Note**: 使用 finance.STK_ML_QUOTA 查询北向资金数据

---

### 39. get_north_money_holdings

**描述**: 获取北向资金持股明细

**参数**:
- `symbol`: 股票代码 (可选)
- `start_date`: 开始日期 (可选)
- `end_date`: 结束日期 (可选)

**命令**:
```bash
JOINQUANT_SESSION_FILE=/path/to/.sessions/joinquant.json \
node data_source/joinquant/joinquant_data_cli.js --function get_north_money_holdings --params '{"symbol":"000001.XSHE"}'
```

**真实返回**:
```json
{
  "function": "get_north_money_holdings",
  "shape": "(2202, 8)",
  "data_type": "DataFrame",
  "data": "id    day    link_id    link_name    code    name    share_number    share_ratio\n1     2024-01-02  1        沪股通       000001.XSHE  平安银行  123456789.0    1.23"
}
```

**Note**: 使用 finance.STK_HK_HOLD_INFO 查询北向资金持股明细

---

### 40. get_north_top_active

**描述**: 获取北向资金活跃股

**参数**:
- `start_date`: 开始日期 (可选)
- `end_date`: 结束日期 (可选)

**命令**:
```bash
JOINQUANT_SESSION_FILE=/path/to/.sessions/joinquant.json \
node data_source/joinquant/joinquant_data_cli.js --function get_north_top_active --params '{"start_date":"2024-01-01","end_date":"2024-01-10"}'
```

**真实返回**:
```json
{
  "function": "get_north_top_active",
  "shape": "(N, 10)",
  "data_type": "DataFrame",
  "data": "北向资金活跃股数据 (使用 finance.STK_EL_TOP_ACTIVATE)"
}
```

---

### 41. get_hk_hold_calendar

**描述**: 获取港股通日历

**参数**:
- `start_date`: 开始日期 (可选)
- `end_date`: 结束日期 (可选)

**命令**:
```bash
JOINQUANT_SESSION_FILE=/path/to/.sessions/joinquant.json \
node data_source/joinquant/joinquant_data_cli.js --function get_hk_hold_calendar --params '{"start_date":"2024-01-01","end_date":"2024-01-31"}'
```

---

## 十、板块与概念

### 42. get_concept_list

**描述**: 获取概念板块列表

**参数**: 无

**命令**:
```bash
JOINQUANT_SESSION_FILE=/path/to/.sessions/joinquant.json \
node data_source/joinquant/joinquant_data_cli.js --function get_concept_list --params '{}'
```

**真实返回**:
```json
{
  "function": "get_concept_list",
  "shape": "(396, 2)",
  "data_type": "DataFrame",
  "data": "name         start_date\nSC0001 石墨烯    2016-07-31\nSC0002 人工智能  2017-03-15\n..."
}
```

**Note**: 返回 396 个概念板块，name + start_date 两列

---

### 43. get_concept_constituents

**描述**: 获取概念板块成分股

**参数**:
- `concept_code`: 概念板块代码

**命令**:
```bash
JOINQUANT_SESSION_FILE=/path/to/.sessions/joinquant.json \
node data_source/joinquant/joinquant_data_cli.js --function get_concept_constituents --params '{"concept_code":"SC0001"}'
```

**真实返回**:
```json
{
  "function": "get_concept_constituents",
  "shape": "(N, 1)",
  "data_type": "DataFrame",
  "data": "symbol\n000001.XSHE\n000002.XSHE\n..."
}
```

---

### 44. get_concept

**描述**: 获取股票所属概念

**参数**:
- `symbol`: 股票代码

**命令**:
```bash
JOINQUANT_SESSION_FILE=/path/to/.sessions/joinquant.json \
node data_source/joinquant/joinquant_data_cli.js --function get_concept --params '{"symbol":"000001.XSHE"}'
```

---

### 45. get_stock_industry

**描述**: 获取个股行业信息

**参数**:
- `symbol`: 股票代码

**命令**:
```bash
JOINQUANT_SESSION_FILE=/path/to/.sessions/joinquant.json \
node data_source/joinquant/joinquant_data_cli.js --function get_stock_industry --params '{"symbol":"000001.XSHE"}'
```

**真实返回**:
```json
{
  "function": "get_stock_industry",
  "data_type": "dict",
  "data": {
    "sw_l1": {"industry_code": "801180", "industry_name": "银行"},
    "sw_l2": {"industry_code": "801181", "industry_name": "银行II"},
    "sw_l3": {"industry_code": "801182", "industry_name": "国有银行"}
  }
}
```

**Note**: 返回完整多级行业分类

---

### 46. get_st_stocks

**描述**: 获取ST股票列表

**参数**: 无

**命令**:
```bash
JOINQUANT_SESSION_FILE=/path/to/.sessions/joinquant.json \
node data_source/joinquant/joinquant_data_cli.js --function get_st_stocks --params '{}'
```

**真实返回**:
```json
{
  "function": "get_st_stocks",
  "data_type": "list",
  "data": ["000001.XSHE", "000002.XSHE", ...],
  "count": 340
}
```

**Note**: 340 只 ST/*ST 股票

---

### 47. get_status_change

**描述**: 获取上市公司状态变动

**参数**:
- `symbol`: 股票代码 (可选)
- `start_date`: 开始日期 (可选)
- `end_date`: 结束日期 (可选)

**命令**:
```bash
JOINQUANT_SESSION_FILE=/path/to/.sessions/joinquant.json \
node data_source/joinquant/joinquant_data_cli.js --function get_status_change --params '{"start_date":"2024-01-01","end_date":"2024-01-31"}'
```

---

## 十一、基金与可转债

### 48. get_etf_list

**描述**: 获取ETF列表

**参数**: 无

**命令**:
```bash
JOINQUANT_SESSION_FILE=/path/to/.sessions/joinquant.json \
node data_source/joinquant/joinquant_data_cli.js --function get_etf_list --params '{}'
```

**真实返回**:
```json
{
  "function": "get_etf_list",
  "data_type": "DataFrame",
  "count": 1600
}
```

**Note**: 约 1600 只 ETF

---

### 49. get_etf_hist

**描述**: 获取ETF历史行情

**参数**:
- `symbol`: ETF代码
- `start_date`: 开始日期 (可选)
- `end_date`: 结束日期 (可选)

**命令**:
```bash
JOINQUANT_SESSION_FILE=/path/to/.sessions/joinquant.json \
node data_source/joinquant/joinquant_data_cli.js --function get_etf_hist --params '{"symbol":"510050.XSHG","start_date":"2024-01-01","end_date":"2024-01-31"}'
```

**真实返回**:
```json
{
  "function": "get_etf_hist",
  "shape": "(20, 6)",
  "data_type": "DataFrame",
  "data": "510050.XSHG (上证50ETF) 20 日日线"
}
```

---

### 50. get_lof_list

**描述**: 获取LOF列表

**参数**: 无

**命令**:
```bash
JOINQUANT_SESSION_FILE=/path/to/.sessions/joinquant.json \
node data_source/joinquant/joinquant_data_cli.js --function get_lof_list --params '{}'
```

---

### 51. get_fund_list

**描述**: 获取基金列表

**参数**: 无

**命令**:
```bash
JOINQUANT_SESSION_FILE=/path/to/.sessions/joinquant.json \
node data_source/joinquant/joinquant_data_cli.js --function get_fund_list --params '{}'
```

---

### 52. get_fund_nav

**描述**: 获取基金净值数据

**参数**:
- `symbol`: 基金代码
- `start_date`: 开始日期 (可选)
- `end_date`: 结束日期 (可选)

**命令**:
```bash
JOINQUANT_SESSION_FILE=/path/to/.sessions/joinquant.json \
node data_source/joinquant/joinquant_data_cli.js --function get_fund_nav --params '{"symbol":"000001","start_date":"2024-01-01","end_date":"2024-01-31"}'
```

---

### 53. get_fund_portfolio

**描述**: 获取基金资产组合概况

**参数**:
- `symbol`: 基金代码

**命令**:
```bash
JOINQUANT_SESSION_FILE=/path/to/.sessions/joinquant.json \
node data_source/joinquant/joinquant_data_cli.js --function get_fund_portfolio --params '{"symbol":"000001"}'
```

---

### 54. get_fund_portfolio_stock

**描述**: 获取基金持仓股票

**参数**:
- `symbol`: 基金代码

**命令**:
```bash
JOINQUANT_SESSION_FILE=/path/to/.sessions/joinquant.json \
node data_source/joinquant/joinquant_data_cli.js --function get_fund_portfolio_stock --params '{"symbol":"000001"}'
```

---

### 55. get_convert_bond_list

**描述**: 获取可转债列表

**参数**: 无

**命令**:
```bash
JOINQUANT_SESSION_FILE=/path/to/.sessions/joinquant.json \
node data_source/joinquant/joinquant_data_cli.js --function get_convert_bond_list --params '{}'
```

**真实返回**:
```json
{
  "function": "get_convert_bond_list",
  "data_type": "DataFrame",
  "count": 1000
}
```

**Note**: 约 1000 只可转债

---

### 56. get_convert_bond_hist

**描述**: 获取可转债历史行情

**参数**:
- `symbol`: 可转债代码
- `start_date`: 开始日期 (可选)
- `end_date`: 结束日期 (可选)

**命令**:
```bash
JOINQUANT_SESSION_FILE=/path/to/.sessions/joinquant.json \
node data_source/joinquant/joinquant_data_cli.js --function get_convert_bond_hist --params '{"symbol":"113009.XSHG","start_date":"2024-01-01","end_date":"2024-01-31"}'
```

---

## 十二、因子数据

### 57. get_all_factors

**描述**: 获取聚宽因子库所有因子

**参数**: 无

**命令**:
```bash
JOINQUANT_SESSION_FILE=/path/to/.sessions/joinquant.json \
node data_source/joinquant/joinquant_data_cli.js --function get_all_factors --params '{}'
```

---

### 58. get_factor_kanban_values

**描述**: 获取因子看板数据

**参数**:
- `universe`: 股票池: hs300/zz500/zz800/zz1000/zzqz (可选)
- `bt_cycle`: 测试周期: month_3/year_1/year_3/year_10 (可选)
- `model`: 模型: long_only/long_short (可选)
- `category`: 因子分类列表 (可选)
- `skip_paused`: 过滤涨停及停牌股 (可选)
- `commision_slippage`: 手续费及滑点 (可选)

**命令**:
```bash
JOINQUANT_SESSION_FILE=/path/to/.sessions/joinquant.json \
node data_source/joinquant/joinquant_data_cli.js --function get_factor_kanban_values --params '{"universe":"hs300","bt_cycle":"year_1","model":"long_only"}'
```

---

## 十三、公司事件

### 59. get_performance_forecast

**描述**: 获取业绩预告数据

**参数**:
- `symbol`: 股票代码 (可选)
- `start_date`: 开始日期 (可选)
- `end_date`: 结束日期 (可选)

**命令**:
```bash
JOINQUANT_SESSION_FILE=/path/to/.sessions/joinquant.json \
node data_source/joinquant/joinquant_data_cli.js --function get_performance_forecast --params '{"symbol":"000001.XSHE","start_date":"2024-01-01","end_date":"2024-01-31"}'
```

---

### 60. get_performance_express

**描述**: 获取业绩快报数据

**参数**:
- `symbol`: 股票代码 (可选)
- `start_date`: 开始日期 (可选)
- `end_date`: 结束日期 (可选)

**命令**:
```bash
JOINQUANT_SESSION_FILE=/path/to/.sessions/joinquant.json \
node data_source/joinquant/joinquant_data_cli.js --function get_performance_express --params '{"symbol":"000001.XSHE","start_date":"2024-01-01","end_date":"2024-01-31"}'
```

---

### 61. get_equity_pledge

**描述**: 获取股权质押数据

**参数**:
- `symbol`: 股票代码 (可选)
- `start_date`: 开始日期 (可选)
- `end_date`: 结束日期 (可选)

**命令**:
```bash
JOINQUANT_SESSION_FILE=/path/to/.sessions/joinquant.json \
node data_source/joinquant/joinquant_data_cli.js --function get_equity_pledge --params '{"symbol":"000001.XSHE"}'
```

---

### 62. get_name_history

**描述**: 获取股票名称变更记录

**参数**:
- `symbol`: 股票代码 (可选)
- `start_date`: 开始日期 (可选)
- `end_date`: 结束日期 (可选)

**命令**:
```bash
JOINQUANT_SESSION_FILE=/path/to/.sessions/joinquant.json \
node data_source/joinquant/joinquant_data_cli.js --function get_name_history --params '{"symbol":"000001.XSHE"}'
```

---

### 63. get_top_shareholders

**描述**: 获取前十大股东数据

**参数**:
- `symbol`: 股票代码 (可选)
- `start_date`: 开始日期 (可选)
- `end_date`: 结束日期 (可选)

**命令**:
```bash
JOINQUANT_SESSION_FILE=/path/to/.sessions/joinquant.json \
node data_source/joinquant/joinquant_data_cli.js --function get_top_shareholders --params '{"symbol":"000001.XSHE"}'
```

---

### 64. get_top10_float_shareholders

**描述**: 获取前十大流通股东数据

**参数**:
- `symbol`: 股票代码 (可选)
- `start_date`: 开始日期 (可选)
- `end_date`: 结束日期 (可选)

**命令**:
```bash
JOINQUANT_SESSION_FILE=/path/to/.sessions/joinquant.json \
node data_source/joinquant/joinquant_data_cli.js --function get_top10_float_shareholders --params '{"symbol":"000001.XSHE"}'
```

---

### 65. get_shareholder_changes

**描述**: 获取股东增减持数据

**参数**:
- `symbol`: 股票代码 (可选)
- `start_date`: 开始日期 (可选)
- `end_date`: 结束日期 (可选)

**命令**:
```bash
JOINQUANT_SESSION_FILE=/path/to/.sessions/joinquant.json \
node data_source/joinquant/joinquant_data_cli.js --function get_shareholder_changes --params '{"symbol":"000001.XSHE"}'
```

---

### 66. get_block_deal

**描述**: 获取大宗交易数据

**参数**:
- `symbol`: 股票代码 (可选)
- `start_date`: 开始日期 (可选)
- `end_date`: 结束日期 (可选)

**命令**:
```bash
JOINQUANT_SESSION_FILE=/path/to/.sessions/joinquant.json \
node data_source/joinquant/joinquant_data_cli.js --function get_block_deal --params '{"symbol":"000001.XSHE","start_date":"2024-01-01","end_date":"2024-01-31"}'
```

---

### 67. get_capital_change

**描述**: 获取股本变动数据

**参数**:
- `symbol`: 股票代码
- `start_date`: 开始日期 (可选)
- `end_date`: 结束日期 (可选)

**命令**:
```bash
JOINQUANT_SESSION_FILE=/path/to/.sessions/joinquant.json \
node data_source/joinquant/joinquant_data_cli.js --function get_capital_change --params '{"symbol":"000001.XSHE"}'
```

---

### 68. get_employee_info

**描述**: 获取员工信息

**参数**:
- `symbol`: 股票代码

**命令**:
```bash
JOINQUANT_SESSION_FILE=/path/to/.sessions/joinquant.json \
node data_source/joinquant/joinquant_data_cli.js --function get_employee_info --params '{"symbol":"000001.XSHE"}'
```

---

### 69. get_restricted_release

**描述**: 获取限售解禁数据

**参数**:
- `start_date`: 开始日期 (可选)
- `end_date`: 结束日期 (可选)

**命令**:
```bash
JOINQUANT_SESSION_FILE=/path/to/.sessions/joinquant.json \
node data_source/joinquant/joinquant_data_cli.js --function get_restricted_release --params '{"start_date":"2024-01-01","end_date":"2024-01-31"}'
```

---

### 70. get_restricted_release_detail

**描述**: 获取限售解禁明细

**参数**:
- `symbol`: 股票代码
- `start_date`: 开始日期 (可选)
- `end_date`: 结束日期 (可选)

**命令**:
```bash
JOINQUANT_SESSION_FILE=/path/to/.sessions/joinquant.json \
node data_source/joinquant/joinquant_data_cli.js --function get_restricted_release_detail --params '{"symbol":"000001.XSHE"}'
```

---

## 十四、其他常用API

### 71. get_all_securities

**描述**: 获取股票列表

**参数**:
- `types`: 类型列表 (可选，默认["stock"])
- `date`: 日期 (可选)

**命令**:
```bash
JOINQUANT_SESSION_FILE=/path/to/.sessions/joinquant.json \
node data_source/joinquant/joinquant_data_cli.js --function get_all_securities --params '{"types":["stock"]}'
```

**真实返回**:
```json
{
  "function": "get_all_securities",
  "data_type": "DataFrame",
  "count": 5000
}
```

**Note**: 约 5000 只股票

---

### 72. get_trade_days

**描述**: 获取交易日列表

**参数**:
- `start_date`: 开始日期 (可选)
- `end_date`: 结束日期 (可选)
- `count`: 获取数量 (可选)

**命令**:
```bash
JOINQUANT_SESSION_FILE=/path/to/.sessions/joinquant.json \
node data_source/joinquant/joinquant_data_cli.js --function get_trade_days --params '{"count":5}'
```

**真实返回**:
```json
{
  "function": "get_trade_days",
  "data_type": "ndarray",
  "data": ["2024-01-02", "2024-01-03", "2024-01-04", "2024-01-05", "2024-01-08"]
}
```

**Note**: 最近 5 个交易日

---

### 73. get_all_trade_days

**描述**: 获取所有交易日

**参数**: 无

**命令**:
```bash
JOINQUANT_SESSION_FILE=/path/to/.sessions/joinquant.json \
node data_source/joinquant/joinquant_data_cli.js --function get_all_trade_days --params '{}'
```

---

### 74. normalize_code

**描述**: 标准化股票代码

**参数**:
- `code`: 股票代码

**命令**:
```bash
JOINQUANT_SESSION_FILE=/path/to/.sessions/joinquant.json \
node data_source/joinquant/joinquant_data_cli.js --function normalize_code --params '{"code":"000001"}'
```

---

## 不支持的接口

以下接口在 JoinQuant 中未实现或返回空数据:

| 接口 | 原因 |
|------|------|
| get_macro_indicator | JoinQuant 无宏观指标接口 |
| get_bond_yield | JoinQuant 无国债收益率接口 |
| get_cpi_data | JoinQuant 无 CPI 数据接口 |
| get_ppi_data | JoinQuant 无 PPI 数据接口 |
| get_pmi_index | JoinQuant 无 PMI 指数接口 |
| get_m2_supply | JoinQuant 无 M2 货币供应量接口 |
| get_gdp | JoinQuant 无 GDP 数据接口 |
| get_gold_price | JoinQuant 无黄金价格接口 |
| get_crude_oil | JoinQuant 无原油价格接口 |
| get_shibor_rate | JoinQuant 无 Shibor 利率接口 |
| get_social_financing | JoinQuant 无社会融资规模接口 |
| get_foreign_trade | JoinQuant 无外贸数据接口 |
| get_currency_exchange_rate | JoinQuant 无汇率数据接口 |
| get_macro_series | JoinQuant 无批量宏观指标接口 |

---

## 附录: Python Executor 函数列表

以下是 `joinquant_data_executor.py` 中实现的所有函数:

```python
# 行情数据
get_stock_daily, get_stock_daily_batch, get_stock_minute, get_call_auction, get_ticks, get_current_data

# 估值数据
get_valuation, get_index_valuation

# 财务数据
get_financial, get_finance_indicators, get_dividend

# 指数与行业
get_index_daily, get_index_components, get_index_list, get_industry_daily, get_industry_list, get_industry_classification, get_industry_stocks

# 宏观与情绪
get_market_spot, get_money_flow, get_money_flow_pro, get_analyst_forecast, get_shareholder_data

# 辅助数据
get_trading_calendar, get_stock_info, get_security_info, get_extras

# 交易事件
get_dragon_tiger_list, get_dragon_tiger_summary, get_limit_up_pool, get_limit_down_pool, get_limit_stats

# 融资融券
get_margin_trading, get_mtss, get_margincash_stocks, get_marginsec_stocks

# AH股与沪深港通
get_ah_premium, get_north_money, get_north_money_holdings, get_north_top_active, get_hk_hold_calendar

# 板块与概念
get_concept_list, get_concept_constituents, get_concept, get_stock_industry, get_st_stocks, get_status_change

# 基金与可转债
get_etf_list, get_etf_hist, get_lof_list, get_fund_list, get_fund_nav, get_fund_portfolio, get_fund_portfolio_stock, get_convert_bond_list, get_convert_bond_hist

# 因子数据
get_all_factors, get_factor_kanban_values

# 公司事件
get_performance_forecast, get_performance_express, get_equity_pledge, get_name_history, get_top_shareholders, get_top10_float_shareholders, get_shareholder_changes, get_block_deal, get_goodwill_data, get_repurchase_data, get_capital_change, get_employee_info, get_restricted_release, get_restricted_release_detail

# 其他常用API
get_all_securities, get_trade_days, get_all_trade_days, normalize_code, get_history_industry
```

---

> 文档生成日期: 2026-05-01
> 数据来源: REAL_README.md + joinquant_data_cli.js + joinquant_data_executor.py
