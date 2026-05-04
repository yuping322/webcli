# BigQuant 接口测试报告

> 测试时间: 2026-05-03 22:06:27
> 测试环境: BigQuant AIStudio Notebook
> CLI 路径: `data_source/bigquant/bigquant_data_cli.js`

## 测试结果概览

| 接口 | 描述 | 状态 | 耗时(s) |
|------|------|------|---------|
| `get_stock_daily` | 股票日线行情 | ✅ 成功 | 43s |
| `get_stock_daily_batch` | 批量股票日线 | ✅ 成功 | 42s |
| `get_stock_minute` | 分钟行情 | ✅ 成功 | 42s |
| `get_valuation` | 股票估值 | ✅ 成功 | 42s |
| `get_index_valuation` | 指数估值 | ⚠️ 返回错误 | 36s |
| `get_index_daily` | 指数日线 | ✅ 成功 | 43s |
| `get_index_daily` | 指数日线 | ✅ 成功 | 42s |
| `get_index_components` | 指数成分股 | ✅ 成功 | 43s |
| `get_index_components` | 指数成分股 | ✅ 成功 | 43s |
| `get_index_list` | 指数列表 | ✅ 成功 | 36s |
| `get_index_list` | 指数列表 | ✅ 成功 | 42s |
| `get_trading_calendar` | 交易日历 | ❌ 解析失败 | 18s |
| `get_trading_calendar` | 交易日历 | ✅ 成功 | 43s |
| `get_trade_days` | 交易日列表 | ✅ 成功 | 36s |
| `get_trade_days` | 交易日列表 | ✅ 成功 | 43s |
| `get_stock_info` | 股票基本信息 | ✅ 成功 | 42s |
| `get_stock_info` | 股票基本信息 | ✅ 成功 | 48s |
| `get_all_securities` | 证券列表 | ✅ 成功 | 42s |
| `get_all_securities` | 证券列表 | ✅ 成功 | 42s |
| `get_stock_list` | 分页股票列表 | ✅ 成功 | 42s |
| `get_stock_list` | 分页股票列表 | ✅ 成功 | 42s |
| `get_industry_list` | 行业分类列表 | ✅ 成功 | 44s |
| `get_industry_list` | 行业分类列表 | ✅ 成功 | 43s |
| `get_industry_classification` | 行业分类 | ✅ 成功 | 42s |
| `get_industry_classification` | 行业分类 | ✅ 成功 | 43s |
| `get_stock_industry` | 个股行业 | ✅ 成功 | 37s |
| `get_stock_industry` | 个股行业 | ✅ 成功 | 43s |
| `get_financial` | 财务报表 | ✅ 成功 | 43s |
| `get_financial` | 财务报表 | ✅ 成功 | 43s |
| `get_finance_indicators` | 财务指标 | ✅ 成功 | 43s |
| `get_finance_indicators` | 财务指标 | ✅ 成功 | 37s |
| `get_dividend` | 分红数据 | ✅ 成功 | 42s |
| `get_dividend` | 分红数据 | ✅ 成功 | 43s |
| `get_market_spot` | 全市场行情快照 | ✅ 成功 | 43s |
| `get_market_spot` | 全市场行情快照 | ✅ 成功 | 42s |
| `get_money_flow` | 资金流向 | ✅ 成功 | 42s |
| `get_money_flow` | 资金流向 | ✅ 成功 | 42s |
| `get_shareholder_data` | 股东数据 | ✅ 成功 | 43s |
| `get_shareholder_data` | 股东数据 | ✅ 成功 | 42s |
| `get_suspend_data` | 停牌数据 | ✅ 成功 | 49s |
| `get_suspend_data` | 停牌数据 | ✅ 成功 | 42s |
| `get_limit_up_pool` | 涨停股池 | ✅ 成功 | 42s |
| `get_limit_up_pool` | 涨停股池 | ✅ 成功 | 42s |
| `get_limit_down_pool` | 跌停股池 | ✅ 成功 | 42s |
| `get_limit_down_pool` | 跌停股池 | ✅ 成功 | 42s |
| `get_limit_up_stats` | 涨停统计 | ✅ 成功 | 42s |
| `get_limit_up_stats` | 涨停统计 | ✅ 成功 | 42s |
| `get_limit_down_stats` | 跌停统计 | ✅ 成功 | 42s |
| `get_limit_down_stats` | 跌停统计 | ✅ 成功 | 42s |
| `get_daily_market_summary` | 每日市场汇总 | ✅ 成功 | 42s |
| `get_daily_market_summary` | 每日市场汇总 | ✅ 成功 | 42s |
| `get_margin_trading` | 融资融券 | ✅ 成功 | 42s |
| `get_margin_trading` | 融资融券 | ✅ 成功 | 42s |
| `get_concept_list` | 概念板块列表 | ✅ 成功 | 42s |
| `get_concept_list` | 概念板块列表 | ✅ 成功 | 42s |
| `get_concept_constituents` | 概念成分股 | ✅ 成功 | 42s |
| `get_concept_constituents` | 概念成分股 | ✅ 成功 | 42s |
| `get_st_stocks` | ST股票列表 | ❌ 解析失败 | 48s |
| `get_st_stocks` | ST股票列表 | ❌ 解析失败 | 54s |
| `get_stock_st_mark` | 个股ST标记 | ✅ 成功 | 48s |
| `get_stock_st_mark` | 个股ST标记 | ✅ 成功 | 42s |
| `get_etf_list` | ETF列表 | ✅ 成功 | 42s |
| `get_etf_list` | ETF列表 | ✅ 成功 | 42s |
| `get_etf_hist` | ETF历史行情 | ✅ 成功 | 42s |
| `get_etf_hist` | ETF历史行情 | ✅ 成功 | 42s |
| `get_convert_bond_list` | 可转债列表 | ✅ 成功 | 42s |
| `get_convert_bond_list` | 可转债列表 | ✅ 成功 | 42s |
| `get_convert_bond_hist` | 可转债历史行情 | ✅ 成功 | 42s |
| `get_convert_bond_hist` | 可转债历史行情 | ✅ 成功 | 42s |
| `get_macro_data` | 宏观数据 | ✅ 成功 | 42s |
| `get_macro_data` | 宏观数据 | ✅ 成功 | 42s |
| `get_valuation_batch` | 批量估值 | ✅ 成功 | 42s |
| `get_valuation_batch` | 批量估值 | ✅ 成功 | 42s |
| `get_market_cap_ranking` | 市值排名 | ✅ 成功 | 42s |
| `get_market_cap_ranking` | 市值排名 | ✅ 成功 | 42s |
| `get_pe_ranking` | PE排名 | ✅ 成功 | 42s |
| `get_pe_ranking` | PE排名 | ✅ 成功 | 42s |
| `get_pb_ranking` | PB排名 | ✅ 成功 | 42s |
| `get_pb_ranking` | PB排名 | ✅ 成功 | 42s |
| `get_turnover_ranking` | 换手率排名 | ✅ 成功 | 42s |
| `get_turnover_ranking` | 换手率排名 | ✅ 成功 | 42s |
| `get_stock_real_bar1d` | 未复权日线 | ✅ 成功 | 42s |
| `get_stock_real_bar1d` | 未复权日线 | ✅ 成功 | 43s |
| `get_stock_bar1m` | 1分钟行情 | ✅ 成功 | 42s |
| `get_stock_bar1m` | 1分钟行情 | ✅ 成功 | 36s |
| `get_stock_weekly` | 周线行情 | ✅ 成功 | 36s |
| `get_stock_weekly` | 周线行情 | ✅ 成功 | 42s |
| `get_stock_monthly` | 月线行情 | ✅ 成功 | 43s |
| `get_stock_monthly` | 月线行情 | ✅ 成功 | 42s |
| `get_stock_status` | 股票状态 | ✅ 成功 | 42s |
| `get_stock_status` | 股票状态 | ✅ 成功 | 42s |
| `get_index_weights` | 指数权重 | ✅ 成功 | 42s |
| `get_index_weights` | 指数权重 | ✅ 成功 | 42s |
| `get_income_sheet` | 利润表 | ✅ 成功 | 42s |
| `get_income_sheet` | 利润表 | ✅ 成功 | 42s |
| `get_balance_sheet` | 资产负债表 | ✅ 成功 | 42s |
| `get_balance_sheet` | 资产负债表 | ✅ 成功 | 42s |
| `get_cash_flow_sheet` | 现金流量表 | ✅ 成功 | 42s |
| `get_cash_flow_sheet` | 现金流量表 | ✅ 成功 | 36s |
| `get_stock_announcement` | 公告数据 | ✅ 成功 | 42s |
| `get_stock_announcement` | 公告数据 | ✅ 成功 | 42s |
| `get_stock_rights_issue` | 配股数据 | ✅ 成功 | 42s |
| `get_stock_rights_issue` | 配股数据 | ✅ 成功 | 42s |
| `get_stock_split` | 拆股数据 | ✅ 成功 | 36s |
| `get_stock_split` | 拆股数据 | ✅ 成功 | 43s |
| `get_stock_repurchase` | 回购数据 | ✅ 成功 | 42s |
| `get_stock_repurchase` | 回购数据 | ✅ 成功 | 42s |
| `get_macro_national_economy` | 国民经济 | ✅ 成功 | 42s |
| `get_macro_national_economy` | 国民经济 | ✅ 成功 | 36s |
| `get_macro_cpi` | CPI | ✅ 成功 | 42s |
| `get_macro_cpi` | CPI | ✅ 成功 | 42s |
| `get_macro_ppi` | PPI | ✅ 成功 | 42s |
| `get_macro_ppi` | PPI | ✅ 成功 | 43s |
| `get_macro_pmi` | PMI | ✅ 成功 | 36s |
| `get_macro_pmi` | PMI | ✅ 成功 | 42s |
| `get_hk_stock_daily` | 港股日线 | ✅ 成功 | 42s |
| `get_hk_stock_daily` | 港股日线 | ✅ 成功 | 42s |
| `get_us_stock_daily` | 美股日线 | ✅ 成功 | 42s |
| `get_us_stock_daily` | 美股日线 | ✅ 成功 | 42s |
| `get_bond_daily` | 债券行情 | ✅ 成功 | 42s |
| `get_bond_daily` | 债券行情 | ✅ 成功 | 42s |
| `get_fund_list` | 基金列表 | ✅ 成功 | 42s |
| `get_fund_list` | 基金列表 | ✅ 成功 | 42s |
| `get_fund_daily` | 基金日线 | ✅ 成功 | 42s |
| `get_fund_daily` | 基金日线 | ✅ 成功 | 42s |
| `get_future_list` | 期货列表 | ✅ 成功 | 42s |
| `get_future_list` | 期货列表 | ✅ 成功 | 43s |
| `get_future_daily` | 期货日线 | ✅ 成功 | 42s |
| `get_future_daily` | 期货日线 | ✅ 成功 | 42s |
| `get_option_daily` | 期权日线 | ✅ 成功 | 42s |
| `get_option_daily` | 期权日线 | ✅ 成功 | 42s |
| `probe_tables` | 探测数据表 | ✅ 成功 | 42s |
| `probe_tables` | 探测数据表 | ✅ 成功 | 43s |
| `probe_instruments` | 探测instruments表 | ❌ 解析失败 | 46s |
| `probe_instruments` | 探测instruments表 | ❌ 解析失败 | 43s |

**统计**: 共 135 个接口 | ✅ 成功 129 | ⚠️ 空数据/错误 6 | ⏱️ 超时 0

---

## 详细测试结果

### get_stock_daily

- **描述**: 股票日线行情
- **状态**: ✅ success
- **耗时**: 43s

**命令**:
```bash
node data_source/bigquant/bigquant_data_cli.js --function get_stock_daily --params {"symbol":"000001.SZ","count":3}
```

**数据预览 (截断)**:
```json
[
  {
    "date": "2026-04-28",
    "instrument": "000001.SZ",
    "open": 1528.8261771803827,
    "high": 1542.284154092182,
    "low": 1523.4429864156632,
    "close": 1542.284154092182,
    "volume": 167425883,
    "amount": 1908333958.72,
    "pre_close": 1531.5177725627427,
    "change_ratio": 0.00702987697715288,
    "turn": 0.008627709391418239,
    "upper_limit": 1684.938709357253,
    "lower_limit": 1378.0968357682325,
    "deal_number": 121018
  },
  {
    "date": "2026-04-29",
    "instrument": "000001.SZ",
    "open": 1538.2467610186422,
    "high": 1553.050535621621,
    "low": 1532.8635702539227,
    "close": 1550.3589402392613,
    "volume": 137842344,
    "amount": 1583294868.98,
    "pre_close": 1542.284154092182,
    "change_ratio": 0.005235602094240712,
    "turn": 0.00710322480941554,
    "upper_limit": 1697.050888577872,
    "lower_limit": 1387.5174196064918,
    "deal_number": 99419
  },
  {
    "date": "2026-04-30",
    "instrument": "000001.SZ",
    "open": 1547...
```

---

### get_stock_daily_batch

- **描述**: 批量股票日线
- **状态**: ✅ success
- **耗时**: 42s

**命令**:
```bash
node data_source/bigquant/bigquant_data_cli.js --function get_stock_daily_batch --params {"symbols":["000001.SZ","000002.SZ"],"count":3}
```

**数据预览 (截断)**:
```json
[
  {
    "date": "2026-04-24",
    "instrument": "000001.SZ",
    "open": 1477.685864915546,
    "high": 1484.4148533714456,
    "low": 1469.6110787684665,
    "close": 1480.3774602979058,
    "volume": 58271012,
    "amount": 639781173.32
  },
  {
    "date": "2026-04-27",
    "instrument": "000001.SZ",
    "open": 1524.7887841068432,
    "high": 1557.087928695161,
    "low": 1519.4055933421232,
    "close": 1531.5177725627427,
    "volume": 340127567,
    "amount": 3891707615.21
  },
  {
    "date": "2026-04-28",
    "instrument": "000001.SZ",
    "open": 1528.8261771803827,
    "high": 1542.284154092182,
    "low": 1523.4429864156632,
    "close": 1542.284154092182,
    "volume": 167425883,
    "amount": 1908333958.72
  },
  {
    "date": "2026-04-24",
    "instrument": "000002.SZ",
    "open": 690.4743722435887,
    "high": 692.2914100652824,
    "low": 679.5721453134269,
    "close": 681.3891831351204,
    "volume": 90444334,
    "amount": 340528638.59
  },
  {
    "date": "2026-...
```

---

### get_stock_minute

- **描述**: 分钟行情
- **状态**: ✅ success
- **耗时**: 42s

**命令**:
```bash
node data_source/bigquant/bigquant_data_cli.js --function get_stock_minute --params {"symbol":"000001.SZ","date":"2024-01-02","count":10}
```

**返回数据**:
```json
[]
```

---

### get_valuation

- **描述**: 股票估值
- **状态**: ✅ success
- **耗时**: 42s

**命令**:
```bash
node data_source/bigquant/bigquant_data_cli.js --function get_valuation --params {"symbol":"000001.SZ","end_date":"2024-01-02"}
```

**返回数据**:
```json
[
  {
    "date": "2024-01-02",
    "instrument": "000001.SZ",
    "total_market_cap": 178728506603.58002,
    "float_market_cap": 178725087409.50003,
    "pe_ttm": 3.685731803257857,
    "pe_leading": 3.3820204352891388,
    "pe_trailing": 3.9267182222422887,
    "pb": 0.38365282832520503,
    "ps_ttm": 1.0559156501298563,
    "pcf_net_ttm": 1.6397411567513167,
    "pcf_op_ttm": 1.1313076425687412,
    "dividend_yield_ratio": 0.030944625407166113
  }
]
```

---

### get_index_valuation

- **描述**: 指数估值
- **状态**: ⚠️ error
- **耗时**: 36s

**命令**:
```bash
node data_source/bigquant/bigquant_data_cli.js --function get_index_valuation --params {"index_symbol":"000300.SH","end_date":"2024-01-02"}
```

**错误信息**: Invalid Input Error: Attempting to execute an unsuccessful or closed pending query result
Error: Catalog Error: Table with name cn_index_components does not exist!
Did you mean "pg_indexes"?

---

### get_index_daily

- **描述**: 指数日线
- **状态**: ✅ success
- **耗时**: 43s

**命令**:
```bash
node data_source/bigquant/bigquant_data_cli.js --function get_index_daily --params {"symbol":"000300.SH","count":3}
```

**返回数据**:
```json
[]
```

---

### get_index_daily

- **描述**: 指数日线
- **状态**: ✅ success
- **耗时**: 42s

**命令**:
```bash
node data_source/bigquant/bigquant_data_cli.js --function get_index_daily --params {"symbol":"000300.SH","count":3}
```

**返回数据**:
```json
[]
```

---

### get_index_components

- **描述**: 指数成分股
- **状态**: ✅ success
- **耗时**: 43s

**命令**:
```bash
node data_source/bigquant/bigquant_data_cli.js --function get_index_components --params {"index_symbol":"000300.SH"}
```

**返回数据**:
```json
[]
```

---

### get_index_components

- **描述**: 指数成分股
- **状态**: ✅ success
- **耗时**: 43s

**命令**:
```bash
node data_source/bigquant/bigquant_data_cli.js --function get_index_components --params {"index_symbol":"000300.SH"}
```

**返回数据**:
```json
[]
```

---

### get_index_list

- **描述**: 指数列表
- **状态**: ✅ success
- **耗时**: 36s

**命令**:
```bash
node data_source/bigquant/bigquant_data_cli.js --function get_index_list --params {}
```

**数据预览**:
```json
[
  {
    "date": "2000-01-24",
    "instrument": "801730.SWI",
    "name": "电力设备"
  },
  {
    "date": "2000-01-24",
    "instrument": "801140.SWI",
    "name": "轻工制造"
  },
  {
    "date": "2000-01-24",
    "instrument": "801010.SWI",
    "name": "农林牧渔"
  },
  {
    "date": "2000-01-24",
    "instrument": "801020.SWI",
    "name": "采掘"
  },
  {
    "date": "2000-01-24",
    "instrument": "801040.SWI",
    "name": "钢铁"
  }
]
```

---

### get_index_list

- **描述**: 指数列表
- **状态**: ✅ success
- **耗时**: 42s

**命令**:
```bash
node data_source/bigquant/bigquant_data_cli.js --function get_index_list --params {}
```

**数据预览**:
```json
[
  {
    "date": "2000-01-24",
    "instrument": "801730.SWI",
    "name": "电力设备"
  },
  {
    "date": "2000-01-24",
    "instrument": "801140.SWI",
    "name": "轻工制造"
  },
  {
    "date": "2000-01-24",
    "instrument": "801010.SWI",
    "name": "农林牧渔"
  },
  {
    "date": "2000-01-24",
    "instrument": "801020.SWI",
    "name": "采掘"
  },
  {
    "date": "2000-01-24",
    "instrument": "801040.SWI",
    "name": "钢铁"
  }
]
```

---

### get_trading_calendar

- **描述**: 交易日历
- **状态**: ❌ parse_error
- **耗时**: 18s

**命令**:
```bash
node data_source/bigquant/bigquant_data_cli.js --function get_trading_calendar --params {"count":5}
```

**原始输出 (前500字符)**:
```
◇ injected env (68) from node_api/common_auth/.env // tip: ⌁ auth for agents [www.vestauth.com]
🔌 使用代理: http://127.0.0.1:7897
🔌 使用代理: http://127.0.0.1:7897
🔌 使用代理: http://127.0.0.1:7897
🔍 [bigquant] 正在验证缓存 Session...
✅ [bigquant] 缓存验证成功: yuping322
```

---

### get_trading_calendar

- **描述**: 交易日历
- **状态**: ✅ success
- **耗时**: 43s

**命令**:
```bash
node data_source/bigquant/bigquant_data_cli.js --function get_trading_calendar --params {"count":5}
```

**返回数据**:
```json
[
  "2026-04-24",
  "2026-04-27",
  "2026-04-28",
  "2026-04-29",
  "2026-04-30"
]
```

---

### get_trade_days

- **描述**: 交易日列表
- **状态**: ✅ success
- **耗时**: 36s

**命令**:
```bash
node data_source/bigquant/bigquant_data_cli.js --function get_trade_days --params {"count":5}
```

**返回数据**:
```json
[
  "2026-04-24",
  "2026-04-27",
  "2026-04-28",
  "2026-04-29",
  "2026-04-30"
]
```

---

### get_trade_days

- **描述**: 交易日列表
- **状态**: ✅ success
- **耗时**: 43s

**命令**:
```bash
node data_source/bigquant/bigquant_data_cli.js --function get_trade_days --params {"count":5}
```

**返回数据**:
```json
[
  "2026-04-24",
  "2026-04-27",
  "2026-04-28",
  "2026-04-29",
  "2026-04-30"
]
```

---

### get_stock_info

- **描述**: 股票基本信息
- **状态**: ✅ success
- **耗时**: 42s

**命令**:
```bash
node data_source/bigquant/bigquant_data_cli.js --function get_stock_info --params {"symbol":"000001.SZ"}
```

**返回数据**:
```json
{
  "date": "2005-01-04 00:00:00",
  "instrument": "000001.SZ",
  "name": "深发展A",
  "type": "stock"
}
```

---

### get_stock_info

- **描述**: 股票基本信息
- **状态**: ✅ success
- **耗时**: 48s

**命令**:
```bash
node data_source/bigquant/bigquant_data_cli.js --function get_stock_info --params {"symbol":"000001.SZ"}
```

**返回数据**:
```json
{
  "date": "2005-01-04 00:00:00",
  "instrument": "000001.SZ",
  "name": "深发展A",
  "type": "stock"
}
```

---

### get_all_securities

- **描述**: 证券列表
- **状态**: ✅ success
- **耗时**: 42s

**命令**:
```bash
node data_source/bigquant/bigquant_data_cli.js --function get_all_securities --params {"types":["stock"],"count":10}
```

**数据预览 (截断)**:
```json
[
  {
    "date": "2005-01-04",
    "instrument": "000001.SZ",
    "name": "深发展A",
    "type": "stock"
  },
  {
    "date": "2005-01-04",
    "instrument": "000002.SZ",
    "name": "万科A",
    "type": "stock"
  },
  {
    "date": "2005-01-04",
    "instrument": "000004.SZ",
    "name": "北大高科",
    "type": "stock"
  },
  {
    "date": "2005-01-04",
    "instrument": "000005.SZ",
    "name": "ST星源",
    "type": "stock"
  },
  {
    "date": "2005-01-04",
    "instrument": "000006.SZ",
    "name": "深振业A",
    "type": "stock"
  },
  {
    "date": "2005-01-04",
    "instrument": "000007.SZ",
    "name": "深达声A",
    "type": "stock"
  },
  {
    "date": "2005-01-04",
    "instrument": "000008.SZ",
    "name": "ST亿安",
    "type": "stock"
  },
  {
    "date": "2005-01-04",
    "instrument": "000009.SZ",
    "name": "深宝安A",
    "type": "stock"
  },
  {
    "date": "2005-01-04",
    "instrument": "000010.SZ",
    "name": "深华新",
    "type": "stock"
  },
  {
    "date": "2005-01-04",
    "instrument"...
```

---

### get_all_securities

- **描述**: 证券列表
- **状态**: ✅ success
- **耗时**: 42s

**命令**:
```bash
node data_source/bigquant/bigquant_data_cli.js --function get_all_securities --params {"types":["stock"],"count":10}
```

**数据预览 (截断)**:
```json
[
  {
    "date": "2005-01-04",
    "instrument": "000001.SZ",
    "name": "深发展A",
    "type": "stock"
  },
  {
    "date": "2005-01-04",
    "instrument": "000002.SZ",
    "name": "万科A",
    "type": "stock"
  },
  {
    "date": "2005-01-04",
    "instrument": "000004.SZ",
    "name": "北大高科",
    "type": "stock"
  },
  {
    "date": "2005-01-04",
    "instrument": "000005.SZ",
    "name": "ST星源",
    "type": "stock"
  },
  {
    "date": "2005-01-04",
    "instrument": "000006.SZ",
    "name": "深振业A",
    "type": "stock"
  },
  {
    "date": "2005-01-04",
    "instrument": "000007.SZ",
    "name": "深达声A",
    "type": "stock"
  },
  {
    "date": "2005-01-04",
    "instrument": "000008.SZ",
    "name": "ST亿安",
    "type": "stock"
  },
  {
    "date": "2005-01-04",
    "instrument": "000009.SZ",
    "name": "深宝安A",
    "type": "stock"
  },
  {
    "date": "2005-01-04",
    "instrument": "000010.SZ",
    "name": "深华新",
    "type": "stock"
  },
  {
    "date": "2005-01-04",
    "instrument"...
```

---

### get_stock_list

- **描述**: 分页股票列表
- **状态**: ✅ success
- **耗时**: 42s

**命令**:
```bash
node data_source/bigquant/bigquant_data_cli.js --function get_stock_list --params {"page":1,"page_size":10}
```

**数据预览 (截断)**:
```json
[
  {
    "date": "2005-01-04",
    "instrument": "000001.SZ",
    "name": "深发展A",
    "type": "stock"
  },
  {
    "date": "2005-01-04",
    "instrument": "000002.SZ",
    "name": "万科A",
    "type": "stock"
  },
  {
    "date": "2005-01-04",
    "instrument": "000004.SZ",
    "name": "北大高科",
    "type": "stock"
  },
  {
    "date": "2005-01-04",
    "instrument": "000005.SZ",
    "name": "ST星源",
    "type": "stock"
  },
  {
    "date": "2005-01-04",
    "instrument": "000006.SZ",
    "name": "深振业A",
    "type": "stock"
  },
  {
    "date": "2005-01-04",
    "instrument": "000007.SZ",
    "name": "深达声A",
    "type": "stock"
  },
  {
    "date": "2005-01-04",
    "instrument": "000008.SZ",
    "name": "ST亿安",
    "type": "stock"
  },
  {
    "date": "2005-01-04",
    "instrument": "000009.SZ",
    "name": "深宝安A",
    "type": "stock"
  },
  {
    "date": "2005-01-04",
    "instrument": "000010.SZ",
    "name": "深华新",
    "type": "stock"
  },
  {
    "date": "2005-01-04",
    "instrument"...
```

---

### get_stock_list

- **描述**: 分页股票列表
- **状态**: ✅ success
- **耗时**: 42s

**命令**:
```bash
node data_source/bigquant/bigquant_data_cli.js --function get_stock_list --params {"page":1,"page_size":10}
```

**数据预览 (截断)**:
```json
[
  {
    "date": "2005-01-04",
    "instrument": "000001.SZ",
    "name": "深发展A",
    "type": "stock"
  },
  {
    "date": "2005-01-04",
    "instrument": "000002.SZ",
    "name": "万科A",
    "type": "stock"
  },
  {
    "date": "2005-01-04",
    "instrument": "000004.SZ",
    "name": "北大高科",
    "type": "stock"
  },
  {
    "date": "2005-01-04",
    "instrument": "000005.SZ",
    "name": "ST星源",
    "type": "stock"
  },
  {
    "date": "2005-01-04",
    "instrument": "000006.SZ",
    "name": "深振业A",
    "type": "stock"
  },
  {
    "date": "2005-01-04",
    "instrument": "000007.SZ",
    "name": "深达声A",
    "type": "stock"
  },
  {
    "date": "2005-01-04",
    "instrument": "000008.SZ",
    "name": "ST亿安",
    "type": "stock"
  },
  {
    "date": "2005-01-04",
    "instrument": "000009.SZ",
    "name": "深宝安A",
    "type": "stock"
  },
  {
    "date": "2005-01-04",
    "instrument": "000010.SZ",
    "name": "深华新",
    "type": "stock"
  },
  {
    "date": "2005-01-04",
    "instrument"...
```

---

### get_industry_list

- **描述**: 行业分类列表
- **状态**: ✅ success
- **耗时**: 44s

**命令**:
```bash
node data_source/bigquant/bigquant_data_cli.js --function get_industry_list --params {}
```

**返回数据**:
```json
[
  "cs",
  "hs2023",
  "sw2014",
  "sw2021"
]
```

---

### get_industry_list

- **描述**: 行业分类列表
- **状态**: ✅ success
- **耗时**: 43s

**命令**:
```bash
node data_source/bigquant/bigquant_data_cli.js --function get_industry_list --params {}
```

**返回数据**:
```json
[
  "cs",
  "hs2023",
  "sw2014",
  "sw2021"
]
```

---

### get_industry_classification

- **描述**: 行业分类
- **状态**: ✅ success
- **耗时**: 42s

**命令**:
```bash
node data_source/bigquant/bigquant_data_cli.js --function get_industry_classification --params {"symbols":["000001.SZ","000002.SZ"]}
```

**返回数据**:
```json
[]
```

---

### get_industry_classification

- **描述**: 行业分类
- **状态**: ✅ success
- **耗时**: 43s

**命令**:
```bash
node data_source/bigquant/bigquant_data_cli.js --function get_industry_classification --params {"symbols":["000001.SZ","000002.SZ"]}
```

**返回数据**:
```json
[]
```

---

### get_stock_industry

- **描述**: 个股行业
- **状态**: ✅ success
- **耗时**: 37s

**命令**:
```bash
node data_source/bigquant/bigquant_data_cli.js --function get_stock_industry --params {"symbol":"000001.SZ"}
```

**返回数据**:
```json
{}
```

---

### get_stock_industry

- **描述**: 个股行业
- **状态**: ✅ success
- **耗时**: 43s

**命令**:
```bash
node data_source/bigquant/bigquant_data_cli.js --function get_stock_industry --params {"symbol":"000001.SZ"}
```

**返回数据**:
```json
{}
```

---

### get_financial

- **描述**: 财务报表
- **状态**: ✅ success
- **耗时**: 43s

**命令**:
```bash
node data_source/bigquant/bigquant_data_cli.js --function get_financial --params {"symbol":"000001.SZ","table":"balance_sheet"}
```

**数据预览**:
```json
[
  {
    "date": "2024-10-19",
    "instrument": "000001.SZ",
    "fs_quarter_index": 4,
    "report_date": "2023-12-31 00:00:00",
    "change_type": 1,
    "currency_fund": NaN,
    "settle_reserves": NaN,
    "lending_fund": 220707000000.0,
    "tradable_fnncl_assets": 450293000000.0,
    "derivative_fnncl_assets": 40521000000.0,
    "bill_receivable": NaN,
    "account_receivable": NaN,
    "bill_and_account_receivable": NaN,
    "receivable_financing": NaN,
    "prepays": NaN,
    "premium_receivable": NaN,
    "rein_account_receivable": NaN,
    "rein_contract_reserve": NaN,
    "interest_receivable": NaN,
    "dividend_receivable": NaN,
    "other_receivables": NaN,
    "other_receivables_sum": NaN,
    "buy_resale_fnncl_assets": 110830000000.0,
    "inventory": NaN,
    "contract_a
```

---

### get_financial

- **描述**: 财务报表
- **状态**: ✅ success
- **耗时**: 43s

**命令**:
```bash
node data_source/bigquant/bigquant_data_cli.js --function get_financial --params {"symbol":"000001.SZ","table":"balance_sheet"}
```

**数据预览**:
```json
[
  {
    "date": "2024-10-19",
    "instrument": "000001.SZ",
    "fs_quarter_index": 4,
    "report_date": "2023-12-31 00:00:00",
    "change_type": 1,
    "currency_fund": NaN,
    "settle_reserves": NaN,
    "lending_fund": 220707000000.0,
    "tradable_fnncl_assets": 450293000000.0,
    "derivative_fnncl_assets": 40521000000.0,
    "bill_receivable": NaN,
    "account_receivable": NaN,
    "bill_and_account_receivable": NaN,
    "receivable_financing": NaN,
    "prepays": NaN,
    "premium_receivable": NaN,
    "rein_account_receivable": NaN,
    "rein_contract_reserve": NaN,
    "interest_receivable": NaN,
    "dividend_receivable": NaN,
    "other_receivables": NaN,
    "other_receivables_sum": NaN,
    "buy_resale_fnncl_assets": 110830000000.0,
    "inventory": NaN,
    "contract_a
```

---

### get_finance_indicators

- **描述**: 财务指标
- **状态**: ✅ success
- **耗时**: 43s

**命令**:
```bash
node data_source/bigquant/bigquant_data_cli.js --function get_finance_indicators --params {"symbol":"000001.SZ","start_date":"2023-01-01","end_date":"2024-01-02"}
```

**返回数据**:
```json
[]
```

---

### get_finance_indicators

- **描述**: 财务指标
- **状态**: ✅ success
- **耗时**: 37s

**命令**:
```bash
node data_source/bigquant/bigquant_data_cli.js --function get_finance_indicators --params {"symbol":"000001.SZ","start_date":"2023-01-01","end_date":"2024-01-02"}
```

**返回数据**:
```json
[]
```

---

### get_dividend

- **描述**: 分红数据
- **状态**: ✅ success
- **耗时**: 42s

**命令**:
```bash
node data_source/bigquant/bigquant_data_cli.js --function get_dividend --params {"symbol":"000001.SZ"}
```

**数据预览 (截断)**:
```json
[
  {
    "date": "2025-10-15",
    "instrument": "000001.SZ",
    "report_date": "2025-06-30 00:00:00",
    "publish_date": "2025-08-23 00:00:00",
    "bonus_rate": NaN,
    "conversed_rate": NaN,
    "cash_before_tax": 0.236,
    "cash_after_tax": 0.236,
    "register_date": "2025-10-14 00:00:00",
    "ex_date": "2025-10-15 00:00:00"
  },
  {
    "date": "2025-06-12",
    "instrument": "000001.SZ",
    "report_date": "2024-12-31 00:00:00",
    "publish_date": "2025-03-15 00:00:00",
    "bonus_rate": NaN,
    "conversed_rate": NaN,
    "cash_before_tax": 0.362,
    "cash_after_tax": 0.362,
    "register_date": "2025-06-11 00:00:00",
    "ex_date": "2025-06-12 00:00:00"
  },
  {
    "date": "2024-10-10",
    "instrument": "000001.SZ",
    "report_date": "2024-06-30 00:00:00",
    "publish_date": "2024-08-16 00:00:00",
    "bonus_rate": NaN,
    "conversed_rate": NaN,
    "cash_before_tax": 0.246,
    "cash_after_tax": 0.246,
    "register_date": "2024-10-09 00:00:00",
    "ex_date": "2...
```

---

### get_dividend

- **描述**: 分红数据
- **状态**: ✅ success
- **耗时**: 43s

**命令**:
```bash
node data_source/bigquant/bigquant_data_cli.js --function get_dividend --params {"symbol":"000001.SZ"}
```

**数据预览 (截断)**:
```json
[
  {
    "date": "2025-10-15",
    "instrument": "000001.SZ",
    "report_date": "2025-06-30 00:00:00",
    "publish_date": "2025-08-23 00:00:00",
    "bonus_rate": NaN,
    "conversed_rate": NaN,
    "cash_before_tax": 0.236,
    "cash_after_tax": 0.236,
    "register_date": "2025-10-14 00:00:00",
    "ex_date": "2025-10-15 00:00:00"
  },
  {
    "date": "2025-06-12",
    "instrument": "000001.SZ",
    "report_date": "2024-12-31 00:00:00",
    "publish_date": "2025-03-15 00:00:00",
    "bonus_rate": NaN,
    "conversed_rate": NaN,
    "cash_before_tax": 0.362,
    "cash_after_tax": 0.362,
    "register_date": "2025-06-11 00:00:00",
    "ex_date": "2025-06-12 00:00:00"
  },
  {
    "date": "2024-10-10",
    "instrument": "000001.SZ",
    "report_date": "2024-06-30 00:00:00",
    "publish_date": "2024-08-16 00:00:00",
    "bonus_rate": NaN,
    "conversed_rate": NaN,
    "cash_before_tax": 0.246,
    "cash_after_tax": 0.246,
    "register_date": "2024-10-09 00:00:00",
    "ex_date": "2...
```

---

### get_market_spot

- **描述**: 全市场行情快照
- **状态**: ✅ success
- **耗时**: 43s

**命令**:
```bash
node data_source/bigquant/bigquant_data_cli.js --function get_market_spot --params {"date":"2024-01-02","count":5}
```

**数据预览 (截断)**:
```json
[
  {
    "instrument": "601288.SH",
    "open": 7.291899003982544,
    "high": 7.372029762268067,
    "low": 7.271866314411163,
    "close": 7.331964383125306,
    "volume": 347908816,
    "amount": 1274151353.0,
    "change_ratio": 0.0054945054945055825,
    "turn": 0.0010897889585945316
  },
  {
    "instrument": "000725.SZ",
    "open": 20.6945817899704,
    "high": 20.747781229019164,
    "low": 20.428584594726562,
    "close": 20.588182911872863,
    "volume": 310637188,
    "amount": 1201721504.0,
    "change_ratio": -0.007692307692307686,
    "turn": 0.008450255507843098
  },
  {
    "instrument": "600157.SH",
    "open": 70.04696044921874,
    "high": 71.0621337890625,
    "low": 70.04696044921874,
    "close": 70.55454711914062,
    "volume": 296362600,
    "amount": 411328990.0,
    "change_ratio": 0.014598540145985278,
    "turn": 0.013338992981735067
  },
  {
    "instrument": "300315.SZ",
    "open": 63.554454803466804,
    "high": 66.98321151733398,
    "low": 63.1870880...
```

---

### get_market_spot

- **描述**: 全市场行情快照
- **状态**: ✅ success
- **耗时**: 42s

**命令**:
```bash
node data_source/bigquant/bigquant_data_cli.js --function get_market_spot --params {"date":"2024-01-02","count":5}
```

**数据预览 (截断)**:
```json
[
  {
    "instrument": "601288.SH",
    "open": 7.291899003982544,
    "high": 7.372029762268067,
    "low": 7.271866314411163,
    "close": 7.331964383125306,
    "volume": 347908816,
    "amount": 1274151353.0,
    "change_ratio": 0.0054945054945055825,
    "turn": 0.0010897889585945316
  },
  {
    "instrument": "000725.SZ",
    "open": 20.6945817899704,
    "high": 20.747781229019164,
    "low": 20.428584594726562,
    "close": 20.588182911872863,
    "volume": 310637188,
    "amount": 1201721504.0,
    "change_ratio": -0.007692307692307686,
    "turn": 0.008450255507843098
  },
  {
    "instrument": "600157.SH",
    "open": 70.04696044921874,
    "high": 71.0621337890625,
    "low": 70.04696044921874,
    "close": 70.55454711914062,
    "volume": 296362600,
    "amount": 411328990.0,
    "change_ratio": 0.014598540145985278,
    "turn": 0.013338992981735067
  },
  {
    "instrument": "300315.SZ",
    "open": 63.554454803466804,
    "high": 66.98321151733398,
    "low": 63.1870880...
```

---

### get_money_flow

- **描述**: 资金流向
- **状态**: ✅ success
- **耗时**: 42s

**命令**:
```bash
node data_source/bigquant/bigquant_data_cli.js --function get_money_flow --params {"symbol":"000001.SZ","start_date":"2024-01-01","end_date":"2024-01-02"}
```

**返回数据**:
```json
[]
```

---

### get_money_flow

- **描述**: 资金流向
- **状态**: ✅ success
- **耗时**: 42s

**命令**:
```bash
node data_source/bigquant/bigquant_data_cli.js --function get_money_flow --params {"symbol":"000001.SZ","start_date":"2024-01-01","end_date":"2024-01-02"}
```

**返回数据**:
```json
[]
```

---

### get_shareholder_data

- **描述**: 股东数据
- **状态**: ✅ success
- **耗时**: 43s

**命令**:
```bash
node data_source/bigquant/bigquant_data_cli.js --function get_shareholder_data --params {"symbol":"000001.SZ"}
```

**返回数据**:
```json
[]
```

---

### get_shareholder_data

- **描述**: 股东数据
- **状态**: ✅ success
- **耗时**: 42s

**命令**:
```bash
node data_source/bigquant/bigquant_data_cli.js --function get_shareholder_data --params {"symbol":"000001.SZ"}
```

**返回数据**:
```json
[]
```

---

### get_suspend_data

- **描述**: 停牌数据
- **状态**: ✅ success
- **耗时**: 49s

**命令**:
```bash
node data_source/bigquant/bigquant_data_cli.js --function get_suspend_data --params {"symbol":"000001.SZ"}
```

**数据预览**:
```json
[
  {
    "date": "2014-07-15",
    "instrument": "000001.SZ",
    "suspend_period": 1,
    "suspend_reason": "重大事项"
  },
  {
    "date": "2013-09-06",
    "instrument": "000001.SZ",
    "suspend_period": 1,
    "suspend_reason": "重大事项"
  },
  {
    "date": "2012-05-23",
    "instrument": "000001.SZ",
    "suspend_period": 1,
    "suspend_reason": "召开股东大会"
  },
  {
    "date": "2012-02-09",
    "instrument": "000001.SZ",
    "suspend_period": 1,
    "suspend_reason": "召开股东大会"
  },
  {
    "date": "2012-01-19",
    "instrument": "000001.SZ",
    "suspend_period": 8,
    "suspend_reason": "因公司发生对股价可能产生较大影响没有公开披露的重大事项"
  }
]
```

---

### get_suspend_data

- **描述**: 停牌数据
- **状态**: ✅ success
- **耗时**: 42s

**命令**:
```bash
node data_source/bigquant/bigquant_data_cli.js --function get_suspend_data --params {"symbol":"000001.SZ"}
```

**数据预览**:
```json
[
  {
    "date": "2014-07-15",
    "instrument": "000001.SZ",
    "suspend_period": 1,
    "suspend_reason": "重大事项"
  },
  {
    "date": "2013-09-06",
    "instrument": "000001.SZ",
    "suspend_period": 1,
    "suspend_reason": "重大事项"
  },
  {
    "date": "2012-05-23",
    "instrument": "000001.SZ",
    "suspend_period": 1,
    "suspend_reason": "召开股东大会"
  },
  {
    "date": "2012-02-09",
    "instrument": "000001.SZ",
    "suspend_period": 1,
    "suspend_reason": "召开股东大会"
  },
  {
    "date": "2012-01-19",
    "instrument": "000001.SZ",
    "suspend_period": 8,
    "suspend_reason": "因公司发生对股价可能产生较大影响没有公开披露的重大事项"
  }
]
```

---

### get_limit_up_pool

- **描述**: 涨停股池
- **状态**: ✅ success
- **耗时**: 42s

**命令**:
```bash
node data_source/bigquant/bigquant_data_cli.js --function get_limit_up_pool --params {"date":"2024-01-02"}
```

**数据预览**:
```json
[
  {
    "instrument": "002578.SZ",
    "open": 23.65904016494751,
    "high": 25.63496000289917,
    "low": 21.943109779357908,
    "close": 25.63496000289917,
    "volume": 166199017,
    "amount": 744738438.0,
    "pre_close": 23.295054931640628,
    "change_ratio": 0.10044642857142844,
    "upper_limit": 25.63496000289917
  },
  {
    "instrument": "002584.SZ",
    "open": 26.179116654396054,
    "high": 28.858657765388486,
    "low": 26.179116654396054,
    "close": 28.858657765388486,
    "volume": 138938469,
    "amount": 1422875874.0,
    "pre_close": 26.232707476615904,
    "change_ratio": 0.10010214504596525,
    "upper_limit": 28.858657765388486
  },
  {
    "instrument": "002177.SZ",
    "open": 38.9678606891632,
    "high": 43.31734855651855,
    "low": 38.9678606891632,
    
```

---

### get_limit_up_pool

- **描述**: 涨停股池
- **状态**: ✅ success
- **耗时**: 42s

**命令**:
```bash
node data_source/bigquant/bigquant_data_cli.js --function get_limit_up_pool --params {"date":"2024-01-02"}
```

**数据预览**:
```json
[
  {
    "instrument": "002578.SZ",
    "open": 23.65904016494751,
    "high": 25.63496000289917,
    "low": 21.943109779357908,
    "close": 25.63496000289917,
    "volume": 166199017,
    "amount": 744738438.0,
    "pre_close": 23.295054931640628,
    "change_ratio": 0.10044642857142844,
    "upper_limit": 25.63496000289917
  },
  {
    "instrument": "002584.SZ",
    "open": 26.179116654396054,
    "high": 28.858657765388486,
    "low": 26.179116654396054,
    "close": 28.858657765388486,
    "volume": 138938469,
    "amount": 1422875874.0,
    "pre_close": 26.232707476615904,
    "change_ratio": 0.10010214504596525,
    "upper_limit": 28.858657765388486
  },
  {
    "instrument": "002177.SZ",
    "open": 38.9678606891632,
    "high": 43.31734855651855,
    "low": 38.9678606891632,
    
```

---

### get_limit_down_pool

- **描述**: 跌停股池
- **状态**: ✅ success
- **耗时**: 42s

**命令**:
```bash
node data_source/bigquant/bigquant_data_cli.js --function get_limit_down_pool --params {"date":"2024-01-02"}
```

**数据预览 (截断)**:
```json
[
  {
    "instrument": "002238.SZ",
    "open": 51.126117687225346,
    "high": 51.79095666885376,
    "low": 46.472244815826414,
    "close": 46.505486764907836,
    "volume": 96459017,
    "amount": 1388671812.0,
    "pre_close": 51.62474692344665,
    "change_ratio": -0.0991629104958145,
    "lower_limit": 46.472244815826414
  },
  {
    "instrument": "600506.SH",
    "open": 23.86447163581848,
    "high": 26.000202560424807,
    "low": 21.715475301742554,
    "close": 21.715475301742554,
    "volume": 57948180,
    "amount": 1017974746.0,
    "pre_close": 24.129779825210573,
    "change_ratio": -0.10005497526113254,
    "lower_limit": 21.715475301742554
  },
  {
    "instrument": "000620.SZ",
    "open": 4.1343203544616705,
    "high": 4.225686550140381,
    "low": 4.111478805541992,
    "close": 4.111478805541992,
    "volume": 45992089,
    "amount": 83549164.0,
    "pre_close": 4.317052745819091,
    "change_ratio": -0.0476190476190475,
    "lower_limit": 4.111478805541992
  },...
```

---

### get_limit_down_pool

- **描述**: 跌停股池
- **状态**: ✅ success
- **耗时**: 42s

**命令**:
```bash
node data_source/bigquant/bigquant_data_cli.js --function get_limit_down_pool --params {"date":"2024-01-02"}
```

**数据预览 (截断)**:
```json
[
  {
    "instrument": "002238.SZ",
    "open": 51.126117687225346,
    "high": 51.79095666885376,
    "low": 46.472244815826414,
    "close": 46.505486764907836,
    "volume": 96459017,
    "amount": 1388671812.0,
    "pre_close": 51.62474692344665,
    "change_ratio": -0.0991629104958145,
    "lower_limit": 46.472244815826414
  },
  {
    "instrument": "600506.SH",
    "open": 23.86447163581848,
    "high": 26.000202560424807,
    "low": 21.715475301742554,
    "close": 21.715475301742554,
    "volume": 57948180,
    "amount": 1017974746.0,
    "pre_close": 24.129779825210573,
    "change_ratio": -0.10005497526113254,
    "lower_limit": 21.715475301742554
  },
  {
    "instrument": "000620.SZ",
    "open": 4.1343203544616705,
    "high": 4.225686550140381,
    "low": 4.111478805541992,
    "close": 4.111478805541992,
    "volume": 45992089,
    "amount": 83549164.0,
    "pre_close": 4.317052745819091,
    "change_ratio": -0.0476190476190475,
    "lower_limit": 4.111478805541992
  },...
```

---

### get_limit_up_stats

- **描述**: 涨停统计
- **状态**: ✅ success
- **耗时**: 42s

**命令**:
```bash
node data_source/bigquant/bigquant_data_cli.js --function get_limit_up_stats --params {"date":"2024-01-02"}
```

**返回数据**:
```json
{
  "total_count": 5335,
  "limit_up_count": "66",
  "near_limit_up_count": "59"
}
```

---

### get_limit_up_stats

- **描述**: 涨停统计
- **状态**: ✅ success
- **耗时**: 42s

**命令**:
```bash
node data_source/bigquant/bigquant_data_cli.js --function get_limit_up_stats --params {"date":"2024-01-02"}
```

**返回数据**:
```json
{
  "total_count": 5335,
  "limit_up_count": "66",
  "near_limit_up_count": "59"
}
```

---

### get_limit_down_stats

- **描述**: 跌停统计
- **状态**: ✅ success
- **耗时**: 42s

**命令**:
```bash
node data_source/bigquant/bigquant_data_cli.js --function get_limit_down_stats --params {"date":"2024-01-02"}
```

**返回数据**:
```json
{
  "total_count": 5335,
  "limit_down_count": "8",
  "near_limit_down_count": "10"
}
```

---

### get_limit_down_stats

- **描述**: 跌停统计
- **状态**: ✅ success
- **耗时**: 42s

**命令**:
```bash
node data_source/bigquant/bigquant_data_cli.js --function get_limit_down_stats --params {"date":"2024-01-02"}
```

**返回数据**:
```json
{
  "total_count": 5335,
  "limit_down_count": "8",
  "near_limit_down_count": "10"
}
```

---

### get_daily_market_summary

- **描述**: 每日市场汇总
- **状态**: ✅ success
- **耗时**: 42s

**命令**:
```bash
node data_source/bigquant/bigquant_data_cli.js --function get_daily_market_summary --params {"date":"2024-01-02"}
```

**返回数据**:
```json
{
  "total_stocks": 5335,
  "up_count": "2876",
  "down_count": "2307",
  "flat_count": "152",
  "avg_change_ratio": 0.003654392521887378,
  "total_amount": 810069713909.0,
  "avg_turnover": 0.032725118407926156
}
```

---

### get_daily_market_summary

- **描述**: 每日市场汇总
- **状态**: ✅ success
- **耗时**: 42s

**命令**:
```bash
node data_source/bigquant/bigquant_data_cli.js --function get_daily_market_summary --params {"date":"2024-01-02"}
```

**返回数据**:
```json
{
  "total_stocks": 5335,
  "up_count": "2876",
  "down_count": "2307",
  "flat_count": "152",
  "avg_change_ratio": 0.003654392521887378,
  "total_amount": 810069713909.0,
  "avg_turnover": 0.032725118407926156
}
```

---

### get_margin_trading

- **描述**: 融资融券
- **状态**: ✅ success
- **耗时**: 42s

**命令**:
```bash
node data_source/bigquant/bigquant_data_cli.js --function get_margin_trading --params {"symbol":"000001.SZ","start_date":"2024-01-01","end_date":"2024-01-02"}
```

**返回数据**:
```json
[]
```

---

### get_margin_trading

- **描述**: 融资融券
- **状态**: ✅ success
- **耗时**: 42s

**命令**:
```bash
node data_source/bigquant/bigquant_data_cli.js --function get_margin_trading --params {"symbol":"000001.SZ","start_date":"2024-01-01","end_date":"2024-01-02"}
```

**返回数据**:
```json
[]
```

---

### get_concept_list

- **描述**: 概念板块列表
- **状态**: ✅ success
- **耗时**: 42s

**命令**:
```bash
node data_source/bigquant/bigquant_data_cli.js --function get_concept_list --params {}
```

**返回数据**:
```json
[]
```

---

### get_concept_list

- **描述**: 概念板块列表
- **状态**: ✅ success
- **耗时**: 42s

**命令**:
```bash
node data_source/bigquant/bigquant_data_cli.js --function get_concept_list --params {}
```

**返回数据**:
```json
[]
```

---

### get_concept_constituents

- **描述**: 概念成分股
- **状态**: ✅ success
- **耗时**: 42s

**命令**:
```bash
node data_source/bigquant/bigquant_data_cli.js --function get_concept_constituents --params {"concept_code":"BK0001"}
```

**返回数据**:
```json
[]
```

---

### get_concept_constituents

- **描述**: 概念成分股
- **状态**: ✅ success
- **耗时**: 42s

**命令**:
```bash
node data_source/bigquant/bigquant_data_cli.js --function get_concept_constituents --params {"concept_code":"BK0001"}
```

**返回数据**:
```json
[]
```

---

### get_st_stocks

- **描述**: ST股票列表
- **状态**: ❌ parse_error
- **耗时**: 48s

**命令**:
```bash
node data_source/bigquant/bigquant_data_cli.js --function get_st_stocks --params {}
```

**原始输出 (前500字符)**:
```
◇ injected env (68) from node_api/common_auth/.env // tip: ⌘ override existing { override: true }
🔌 使用代理: http://127.0.0.1:7897
🔌 使用代理: http://127.0.0.1:7897
🔌 使用代理: http://127.0.0.1:7897
🔍 [bigquant] 正在验证缓存 Session...
✅ [bigquant] 缓存验证成功: yuping322

    [1] 状态: running...
    [2] 状态: running...
    [3] 状态: completed...2026-05-03 21:37:32 任务运行开始调度 state=trigger event= 441d4968-1f62-4047-836a-5fa700bab02f ..
2026-05-03 21:37:35 任务运行状态更新 state=scheduled event=20260430 441d4968-1f62-4047-836a-5fa70
```

---

### get_st_stocks

- **描述**: ST股票列表
- **状态**: ❌ parse_error
- **耗时**: 54s

**命令**:
```bash
node data_source/bigquant/bigquant_data_cli.js --function get_st_stocks --params {}
```

**原始输出 (前500字符)**:
```
◇ injected env (68) from node_api/common_auth/.env // tip: ⌁ auth for agents [www.vestauth.com]
🔌 使用代理: http://127.0.0.1:7897
🔌 使用代理: http://127.0.0.1:7897
🔌 使用代理: http://127.0.0.1:7897
🔍 [bigquant] 正在验证缓存 Session...
✅ [bigquant] 缓存验证成功: yuping322

    [1] 状态: scheduled...
    [2] 状态: running...
    [3] 状态: running...
    [4] 状态: completed...2026-05-03 21:37:45 任务运行开始调度 state=trigger event= 3434fc39-f8a3-4fcb-ab4e-20147a301d3c ..
2026-05-03 21:37:47 任务运行状态更新 state=scheduled event=20260430 3434fc
```

---

### get_stock_st_mark

- **描述**: 个股ST标记
- **状态**: ✅ success
- **耗时**: 48s

**命令**:
```bash
node data_source/bigquant/bigquant_data_cli.js --function get_stock_st_mark --params {"symbol":"000004.SZ"}
```

**返回数据**:
```json
[
  {
    "instrument": "000004.SZ",
    "special_treatment": "*ST:20060421;摘*:20070525;*ST:20090421;摘*:20100531;摘帽:20110608;ST:20220506;摘帽:20230628;*ST:20250430"
  }
]
```

---

### get_stock_st_mark

- **描述**: 个股ST标记
- **状态**: ✅ success
- **耗时**: 42s

**命令**:
```bash
node data_source/bigquant/bigquant_data_cli.js --function get_stock_st_mark --params {"symbol":"000004.SZ"}
```

**返回数据**:
```json
[
  {
    "instrument": "000004.SZ",
    "special_treatment": "*ST:20060421;摘*:20070525;*ST:20090421;摘*:20100531;摘帽:20110608;ST:20220506;摘帽:20230628;*ST:20250430"
  }
]
```

---

### get_etf_list

- **描述**: ETF列表
- **状态**: ✅ success
- **耗时**: 42s

**命令**:
```bash
node data_source/bigquant/bigquant_data_cli.js --function get_etf_list --params {}
```

**返回数据**:
```json
[
  {
    "type": "stock",
    "cnt": 15982326
  }
]
```

---

### get_etf_list

- **描述**: ETF列表
- **状态**: ✅ success
- **耗时**: 42s

**命令**:
```bash
node data_source/bigquant/bigquant_data_cli.js --function get_etf_list --params {}
```

**返回数据**:
```json
[
  {
    "type": "stock",
    "cnt": 15982326
  }
]
```

---

### get_etf_hist

- **描述**: ETF历史行情
- **状态**: ✅ success
- **耗时**: 42s

**命令**:
```bash
node data_source/bigquant/bigquant_data_cli.js --function get_etf_hist --params {"symbol":"510050.SH","count":3}
```

**返回数据**:
```json
[]
```

---

### get_etf_hist

- **描述**: ETF历史行情
- **状态**: ✅ success
- **耗时**: 42s

**命令**:
```bash
node data_source/bigquant/bigquant_data_cli.js --function get_etf_hist --params {"symbol":"510050.SH","count":3}
```

**返回数据**:
```json
[]
```

---

### get_convert_bond_list

- **描述**: 可转债列表
- **状态**: ✅ success
- **耗时**: 42s

**命令**:
```bash
node data_source/bigquant/bigquant_data_cli.js --function get_convert_bond_list --params {}
```

**返回数据**:
```json
[]
```

---

### get_convert_bond_list

- **描述**: 可转债列表
- **状态**: ✅ success
- **耗时**: 42s

**命令**:
```bash
node data_source/bigquant/bigquant_data_cli.js --function get_convert_bond_list --params {}
```

**返回数据**:
```json
[]
```

---

### get_convert_bond_hist

- **描述**: 可转债历史行情
- **状态**: ✅ success
- **耗时**: 42s

**命令**:
```bash
node data_source/bigquant/bigquant_data_cli.js --function get_convert_bond_hist --params {"symbol":"110044.SH","count":3}
```

**返回数据**:
```json
[]
```

---

### get_convert_bond_hist

- **描述**: 可转债历史行情
- **状态**: ✅ success
- **耗时**: 42s

**命令**:
```bash
node data_source/bigquant/bigquant_data_cli.js --function get_convert_bond_hist --params {"symbol":"110044.SH","count":3}
```

**返回数据**:
```json
[]
```

---

### get_macro_data

- **描述**: 宏观数据
- **状态**: ✅ success
- **耗时**: 42s

**命令**:
```bash
node data_source/bigquant/bigquant_data_cli.js --function get_macro_data --params {"indicator":"GDP","count":3}
```

**返回数据**:
```json
[]
```

---

### get_macro_data

- **描述**: 宏观数据
- **状态**: ✅ success
- **耗时**: 42s

**命令**:
```bash
node data_source/bigquant/bigquant_data_cli.js --function get_macro_data --params {"indicator":"GDP","count":3}
```

**返回数据**:
```json
[]
```

---

### get_valuation_batch

- **描述**: 批量估值
- **状态**: ✅ success
- **耗时**: 42s

**命令**:
```bash
node data_source/bigquant/bigquant_data_cli.js --function get_valuation_batch --params {"symbols":["000001.SZ","000002.SZ"],"date":"2024-01-02"}
```

**返回数据**:
```json
[
  {
    "date": "2024-01-02",
    "instrument": "000001.SZ",
    "total_market_cap": 178728506603.58002,
    "float_market_cap": 178725087409.50003,
    "pe_ttm": 3.685731803257857,
    "pe_leading": 3.3820204352891388,
    "pe_trailing": 3.9267182222422887,
    "pb": 0.38365282832520503,
    "ps_ttm": 1.0559156501298563,
    "pcf_net_ttm": 1.6397411567513167,
    "pcf_op_ttm": 1.1313076425687412,
    "dividend_yield_ratio": 0.030944625407166113
  },
  {
    "date": "2024-01-02",
    "instrument": "000002.SZ",
    "total_market_cap": 121096701130.65001,
    "float_market_cap": 98624172232.25,
    "pe_ttm": 6.32493530063876,
    "pe_leading": 6.667597284063272,
    "pe_trailing": 5.354049295450298,
    "pb": 0.2974417911956773,
    "ps_ttm": 0.2652874046166438,
    "pcf_net_ttm": -8.316678916839365,
    "pcf_op_ttm": 16.909446624678075,
    "dividend_yield_ratio": 0.06699507389162562
  }
]
```

---

### get_valuation_batch

- **描述**: 批量估值
- **状态**: ✅ success
- **耗时**: 42s

**命令**:
```bash
node data_source/bigquant/bigquant_data_cli.js --function get_valuation_batch --params {"symbols":["000001.SZ","000002.SZ"],"date":"2024-01-02"}
```

**返回数据**:
```json
[
  {
    "date": "2024-01-02",
    "instrument": "000001.SZ",
    "total_market_cap": 178728506603.58002,
    "float_market_cap": 178725087409.50003,
    "pe_ttm": 3.685731803257857,
    "pe_leading": 3.3820204352891388,
    "pe_trailing": 3.9267182222422887,
    "pb": 0.38365282832520503,
    "ps_ttm": 1.0559156501298563,
    "pcf_net_ttm": 1.6397411567513167,
    "pcf_op_ttm": 1.1313076425687412,
    "dividend_yield_ratio": 0.030944625407166113
  },
  {
    "date": "2024-01-02",
    "instrument": "000002.SZ",
    "total_market_cap": 121096701130.65001,
    "float_market_cap": 98624172232.25,
    "pe_ttm": 6.32493530063876,
    "pe_leading": 6.667597284063272,
    "pe_trailing": 5.354049295450298,
    "pb": 0.2974417911956773,
    "ps_ttm": 0.2652874046166438,
    "pcf_net_ttm": -8.316678916839365,
    "pcf_op_ttm": 16.909446624678075,
    "dividend_yield_ratio": 0.06699507389162562
  }
]
```

---

### get_market_cap_ranking

- **描述**: 市值排名
- **状态**: ✅ success
- **耗时**: 42s

**命令**:
```bash
node data_source/bigquant/bigquant_data_cli.js --function get_market_cap_ranking --params {"date":"2024-01-02","count":5}
```

**数据预览 (截断)**:
```json
[
  {
    "date": "2024-01-02",
    "instrument": "600519.SH",
    "total_market_cap": 2116705854978.0,
    "float_market_cap": 2116705854978.0,
    "pe_ttm": 29.732002541423245,
    "pb": 9.406795597706418,
    "ps_ttm": 14.793451108825206,
    "dividend_yield_ratio": 0.01537735681093881
  },
  {
    "date": "2024-01-02",
    "instrument": "601398.SH",
    "total_market_cap": 1707185971456.31,
    "float_market_cap": 1291442498061.81,
    "pe_ttm": 4.708309582328002,
    "pb": 0.4644294428314297,
    "ps_ttm": 1.9095271012087993,
    "dividend_yield_ratio": 0.06336116910229644
  },
  {
    "date": "2024-01-02",
    "instrument": "601288.SH",
    "total_market_cap": 1280937903975.18,
    "float_market_cap": 1168433811443.82,
    "pe_ttm": 4.762594546268116,
    "pb": 0.4539985723605242,
    "ps_ttm": 1.7741546788502198,
    "dividend_yield_ratio": 0.060710382513661204
  },
  {
    "date": "2024-01-02",
    "instrument": "601857.SH",
    "total_market_cap": 1306769781620.52,
    "float_...
```

---

### get_market_cap_ranking

- **描述**: 市值排名
- **状态**: ✅ success
- **耗时**: 42s

**命令**:
```bash
node data_source/bigquant/bigquant_data_cli.js --function get_market_cap_ranking --params {"date":"2024-01-02","count":5}
```

**数据预览 (截断)**:
```json
[
  {
    "date": "2024-01-02",
    "instrument": "600519.SH",
    "total_market_cap": 2116705854978.0,
    "float_market_cap": 2116705854978.0,
    "pe_ttm": 29.732002541423245,
    "pb": 9.406795597706418,
    "ps_ttm": 14.793451108825206,
    "dividend_yield_ratio": 0.01537735681093881
  },
  {
    "date": "2024-01-02",
    "instrument": "601398.SH",
    "total_market_cap": 1707185971456.31,
    "float_market_cap": 1291442498061.81,
    "pe_ttm": 4.708309582328002,
    "pb": 0.4644294428314297,
    "ps_ttm": 1.9095271012087993,
    "dividend_yield_ratio": 0.06336116910229644
  },
  {
    "date": "2024-01-02",
    "instrument": "601288.SH",
    "total_market_cap": 1280937903975.18,
    "float_market_cap": 1168433811443.82,
    "pe_ttm": 4.762594546268116,
    "pb": 0.4539985723605242,
    "ps_ttm": 1.7741546788502198,
    "dividend_yield_ratio": 0.060710382513661204
  },
  {
    "date": "2024-01-02",
    "instrument": "601857.SH",
    "total_market_cap": 1306769781620.52,
    "float_...
```

---

### get_pe_ranking

- **描述**: PE排名
- **状态**: ✅ success
- **耗时**: 42s

**命令**:
```bash
node data_source/bigquant/bigquant_data_cli.js --function get_pe_ranking --params {"date":"2024-01-02","count":5}
```

**数据预览 (截断)**:
```json
[
  {
    "date": "2024-01-02",
    "instrument": "603603.SH",
    "pe_ttm": 0.739883221784591,
    "pe_leading": 29.30948395393536,
    "pe_trailing": 0.8732215576099573,
    "pb": 0.7239413627296322,
    "total_market_cap": 1394633953.44,
    "float_market_cap": 1177261521.12
  },
  {
    "date": "2024-01-02",
    "instrument": "600153.SH",
    "pe_ttm": 1.910363523848645,
    "pe_leading": 1.7341299903463598,
    "pe_trailing": 4.571941263898023,
    "pb": 0.1252725827978105,
    "total_market_cap": 28718921991.280003,
    "float_market_cap": 27278318784.56
  },
  {
    "date": "2024-01-02",
    "instrument": "600396.SH",
    "pe_ttm": 2.653199629062612,
    "pe_leading": 1.3291938963576644,
    "pe_trailing": -1.9046439836284048,
    "pb": 4.299158316306805,
    "total_market_cap": 3843764792.37,
    "float_market_cap": 3843764792.37
  },
  {
    "date": "2024-01-02",
    "instrument": "601997.SH",
    "pe_ttm": 3.131427152990455,
    "pe_leading": 3.2954416193523097,
    "pe_trail...
```

---

### get_pe_ranking

- **描述**: PE排名
- **状态**: ✅ success
- **耗时**: 42s

**命令**:
```bash
node data_source/bigquant/bigquant_data_cli.js --function get_pe_ranking --params {"date":"2024-01-02","count":5}
```

**数据预览 (截断)**:
```json
[
  {
    "date": "2024-01-02",
    "instrument": "603603.SH",
    "pe_ttm": 0.739883221784591,
    "pe_leading": 29.30948395393536,
    "pe_trailing": 0.8732215576099573,
    "pb": 0.7239413627296322,
    "total_market_cap": 1394633953.44,
    "float_market_cap": 1177261521.12
  },
  {
    "date": "2024-01-02",
    "instrument": "600153.SH",
    "pe_ttm": 1.910363523848645,
    "pe_leading": 1.7341299903463598,
    "pe_trailing": 4.571941263898023,
    "pb": 0.1252725827978105,
    "total_market_cap": 28718921991.280003,
    "float_market_cap": 27278318784.56
  },
  {
    "date": "2024-01-02",
    "instrument": "600396.SH",
    "pe_ttm": 2.653199629062612,
    "pe_leading": 1.3291938963576644,
    "pe_trailing": -1.9046439836284048,
    "pb": 4.299158316306805,
    "total_market_cap": 3843764792.37,
    "float_market_cap": 3843764792.37
  },
  {
    "date": "2024-01-02",
    "instrument": "601997.SH",
    "pe_ttm": 3.131427152990455,
    "pe_leading": 3.2954416193523097,
    "pe_trail...
```

---

### get_pb_ranking

- **描述**: PB排名
- **状态**: ✅ success
- **耗时**: 42s

**命令**:
```bash
node data_source/bigquant/bigquant_data_cli.js --function get_pb_ranking --params {"date":"2024-01-02","count":5}
```

**数据预览 (截断)**:
```json
[
  {
    "date": "2024-01-02",
    "instrument": "600823.SH",
    "pb": 0.1121633987482763,
    "pe_ttm": -0.6753503275300847,
    "total_market_cap": 4238820134.93,
    "float_market_cap": 4238820134.93
  },
  {
    "date": "2024-01-02",
    "instrument": "600376.SH",
    "pb": 0.12045701536424544,
    "pe_ttm": -2.5824130690107623,
    "total_market_cap": 7635513116.32,
    "float_market_cap": 7635513116.32
  },
  {
    "date": "2024-01-02",
    "instrument": "600153.SH",
    "pb": 0.1252725827978105,
    "pe_ttm": 1.910363523848645,
    "total_market_cap": 28718921991.280003,
    "float_market_cap": 27278318784.56
  },
  {
    "date": "2024-01-02",
    "instrument": "600325.SH",
    "pb": 0.15822689898246484,
    "pe_ttm": 7.349197084342382,
    "total_market_cap": 19127457206.2,
    "float_market_cap": 14714207206.2
  },
  {
    "date": "2024-01-02",
    "instrument": "600383.SH",
    "pb": 0.16716567437091753,
    "pe_ttm": 6.787202955348925,
    "total_market_cap": 19141834345.2...
```

---

### get_pb_ranking

- **描述**: PB排名
- **状态**: ✅ success
- **耗时**: 42s

**命令**:
```bash
node data_source/bigquant/bigquant_data_cli.js --function get_pb_ranking --params {"date":"2024-01-02","count":5}
```

**数据预览 (截断)**:
```json
[
  {
    "date": "2024-01-02",
    "instrument": "600823.SH",
    "pb": 0.1121633987482763,
    "pe_ttm": -0.6753503275300847,
    "total_market_cap": 4238820134.93,
    "float_market_cap": 4238820134.93
  },
  {
    "date": "2024-01-02",
    "instrument": "600376.SH",
    "pb": 0.12045701536424544,
    "pe_ttm": -2.5824130690107623,
    "total_market_cap": 7635513116.32,
    "float_market_cap": 7635513116.32
  },
  {
    "date": "2024-01-02",
    "instrument": "600153.SH",
    "pb": 0.1252725827978105,
    "pe_ttm": 1.910363523848645,
    "total_market_cap": 28718921991.280003,
    "float_market_cap": 27278318784.56
  },
  {
    "date": "2024-01-02",
    "instrument": "600325.SH",
    "pb": 0.15822689898246484,
    "pe_ttm": 7.349197084342382,
    "total_market_cap": 19127457206.2,
    "float_market_cap": 14714207206.2
  },
  {
    "date": "2024-01-02",
    "instrument": "600383.SH",
    "pb": 0.16716567437091753,
    "pe_ttm": 6.787202955348925,
    "total_market_cap": 19141834345.2...
```

---

### get_turnover_ranking

- **描述**: 换手率排名
- **状态**: ✅ success
- **耗时**: 42s

**命令**:
```bash
node data_source/bigquant/bigquant_data_cli.js --function get_turnover_ranking --params {"date":"2024-01-02","count":5}
```

**数据预览 (截断)**:
```json
[
  {
    "date": "2024-01-02",
    "instrument": "301566.SZ",
    "turn": 0.6840328659149384,
    "volume": 31278028,
    "amount": 953318524.0,
    "close": 30.71,
    "change_ratio": 0.05933080372542265
  },
  {
    "date": "2024-01-02",
    "instrument": "920001.BJ",
    "turn": 0.643872235459412,
    "volume": 24740244,
    "amount": 427690978.0,
    "close": 16.869679248332975,
    "change_ratio": 0.06919060052219306
  },
  {
    "date": "2024-01-02",
    "instrument": "920357.BJ",
    "turn": 0.5830407012653067,
    "volume": 13527413,
    "amount": 386161183.0,
    "close": 39.381998187303545,
    "change_ratio": 0.06324850299401213
  },
  {
    "date": "2024-01-02",
    "instrument": "920634.BJ",
    "turn": 0.5621793580965952,
    "volume": 8710362,
    "amount": 135670874.0,
    "close": 23.14859337449074,
    "change_ratio": 0.29977289931869816
  },
  {
    "date": "2024-01-02",
    "instrument": "001339.SZ",
    "turn": 0.5356219815528577,
    "volume": 38007468,
    "amou...
```

---

### get_turnover_ranking

- **描述**: 换手率排名
- **状态**: ✅ success
- **耗时**: 42s

**命令**:
```bash
node data_source/bigquant/bigquant_data_cli.js --function get_turnover_ranking --params {"date":"2024-01-02","count":5}
```

**数据预览 (截断)**:
```json
[
  {
    "date": "2024-01-02",
    "instrument": "301566.SZ",
    "turn": 0.6840328659149384,
    "volume": 31278028,
    "amount": 953318524.0,
    "close": 30.71,
    "change_ratio": 0.05933080372542265
  },
  {
    "date": "2024-01-02",
    "instrument": "920001.BJ",
    "turn": 0.643872235459412,
    "volume": 24740244,
    "amount": 427690978.0,
    "close": 16.869679248332975,
    "change_ratio": 0.06919060052219306
  },
  {
    "date": "2024-01-02",
    "instrument": "920357.BJ",
    "turn": 0.5830407012653067,
    "volume": 13527413,
    "amount": 386161183.0,
    "close": 39.381998187303545,
    "change_ratio": 0.06324850299401213
  },
  {
    "date": "2024-01-02",
    "instrument": "920634.BJ",
    "turn": 0.5621793580965952,
    "volume": 8710362,
    "amount": 135670874.0,
    "close": 23.14859337449074,
    "change_ratio": 0.29977289931869816
  },
  {
    "date": "2024-01-02",
    "instrument": "001339.SZ",
    "turn": 0.5356219815528577,
    "volume": 38007468,
    "amou...
```

---

### get_stock_real_bar1d

- **描述**: 未复权日线
- **状态**: ✅ success
- **耗时**: 42s

**命令**:
```bash
node data_source/bigquant/bigquant_data_cli.js --function get_stock_real_bar1d --params {"symbol":"000001.SZ","count":3}
```

**数据预览 (截断)**:
```json
[
  {
    "date": "2026-04-30",
    "instrument": "000001.SZ",
    "open": 11.5,
    "high": 11.6,
    "low": 11.46,
    "close": 11.49,
    "volume": 113924162,
    "amount": 1312827775.76,
    "pre_close": 11.52,
    "change_ratio": -0.0026041666666666114,
    "turn": 0.005870684656307608,
    "deal_number": 78023,
    "upper_limit": 12.67,
    "lower_limit": 10.37
  },
  {
    "date": "2026-04-29",
    "instrument": "000001.SZ",
    "open": 11.43,
    "high": 11.54,
    "low": 11.39,
    "close": 11.52,
    "volume": 137842344,
    "amount": 1583294868.98,
    "pre_close": 11.46,
    "change_ratio": 0.005235602094240726,
    "turn": 0.00710322480941554,
    "deal_number": 99419,
    "upper_limit": 12.61,
    "lower_limit": 10.31
  },
  {
    "date": "2026-04-28",
    "instrument": "000001.SZ",
    "open": 11.36,
    "high": 11.46,
    "low": 11.32,
    "close": 11.46,
    "volume": 167425883,
    "amount": 1908333958.72,
    "pre_close": 11.38,
    "change_ratio": 0.0070298769771529...
```

---

### get_stock_real_bar1d

- **描述**: 未复权日线
- **状态**: ✅ success
- **耗时**: 43s

**命令**:
```bash
node data_source/bigquant/bigquant_data_cli.js --function get_stock_real_bar1d --params {"symbol":"000001.SZ","count":3}
```

**数据预览 (截断)**:
```json
[
  {
    "date": "2026-04-30",
    "instrument": "000001.SZ",
    "open": 11.5,
    "high": 11.6,
    "low": 11.46,
    "close": 11.49,
    "volume": 113924162,
    "amount": 1312827775.76,
    "pre_close": 11.52,
    "change_ratio": -0.0026041666666666114,
    "turn": 0.005870684656307608,
    "deal_number": 78023,
    "upper_limit": 12.67,
    "lower_limit": 10.37
  },
  {
    "date": "2026-04-29",
    "instrument": "000001.SZ",
    "open": 11.43,
    "high": 11.54,
    "low": 11.39,
    "close": 11.52,
    "volume": 137842344,
    "amount": 1583294868.98,
    "pre_close": 11.46,
    "change_ratio": 0.005235602094240726,
    "turn": 0.00710322480941554,
    "deal_number": 99419,
    "upper_limit": 12.61,
    "lower_limit": 10.31
  },
  {
    "date": "2026-04-28",
    "instrument": "000001.SZ",
    "open": 11.36,
    "high": 11.46,
    "low": 11.32,
    "close": 11.46,
    "volume": 167425883,
    "amount": 1908333958.72,
    "pre_close": 11.38,
    "change_ratio": 0.0070298769771529...
```

---

### get_stock_bar1m

- **描述**: 1分钟行情
- **状态**: ✅ success
- **耗时**: 42s

**命令**:
```bash
node data_source/bigquant/bigquant_data_cli.js --function get_stock_bar1m --params {"symbol":"000001.SZ","date":"2024-01-02","count":10}
```

**返回数据**:
```json
[]
```

---

### get_stock_bar1m

- **描述**: 1分钟行情
- **状态**: ✅ success
- **耗时**: 36s

**命令**:
```bash
node data_source/bigquant/bigquant_data_cli.js --function get_stock_bar1m --params {"symbol":"000001.SZ","date":"2024-01-02","count":10}
```

**返回数据**:
```json
[]
```

---

### get_stock_weekly

- **描述**: 周线行情
- **状态**: ✅ success
- **耗时**: 36s

**命令**:
```bash
node data_source/bigquant/bigquant_data_cli.js --function get_stock_weekly --params {"symbol":"000001.SZ","count":3}
```

**返回数据**:
```json
[
  {
    "date": "2026-05-01",
    "instrument": "000001.SZ",
    "open": 1524.7887841068432,
    "high": 1561.1253217687008,
    "low": 1519.4055933421232,
    "close": 1546.3215471657218,
    "volume": 759319956,
    "amount": 8696164218.67,
    "pre_close": 1480.3774602979058,
    "change_ratio": 0.044545454545454666
  },
  {
    "date": "2026-04-24",
    "instrument": "000001.SZ",
    "open": 1481.7232579890858,
    "high": 1501.9102233567846,
    "low": 1469.6110787684665,
    "close": 1480.3774602979058,
    "volume": 350681072,
    "amount": 3866498458.67,
    "pre_close": 1481.7232579890858,
    "change_ratio": -0.0009082652134423386
  },
  {
    "date": "2026-04-17",
    "instrument": "000001.SZ",
    "open": 1487.1064487538056,
    "high": 1511.330807195044,
    "low": 1479.031662606726,
    "close": 1481.7232579890858,
    "volume": 280963817,
    "amount": 3120515323.59,
    "pre_close": 1492.489639518525,
    "change_ratio": -0.007213706041478751
  }
]
```

---

### get_stock_weekly

- **描述**: 周线行情
- **状态**: ✅ success
- **耗时**: 42s

**命令**:
```bash
node data_source/bigquant/bigquant_data_cli.js --function get_stock_weekly --params {"symbol":"000001.SZ","count":3}
```

**返回数据**:
```json
[
  {
    "date": "2026-05-01",
    "instrument": "000001.SZ",
    "open": 1524.7887841068432,
    "high": 1561.1253217687008,
    "low": 1519.4055933421232,
    "close": 1546.3215471657218,
    "volume": 759319956,
    "amount": 8696164218.67,
    "pre_close": 1480.3774602979058,
    "change_ratio": 0.044545454545454666
  },
  {
    "date": "2026-04-24",
    "instrument": "000001.SZ",
    "open": 1481.7232579890858,
    "high": 1501.9102233567846,
    "low": 1469.6110787684665,
    "close": 1480.3774602979058,
    "volume": 350681072,
    "amount": 3866498458.67,
    "pre_close": 1481.7232579890858,
    "change_ratio": -0.0009082652134423386
  },
  {
    "date": "2026-04-17",
    "instrument": "000001.SZ",
    "open": 1487.1064487538056,
    "high": 1511.330807195044,
    "low": 1479.031662606726,
    "close": 1481.7232579890858,
    "volume": 280963817,
    "amount": 3120515323.59,
    "pre_close": 1492.489639518525,
    "change_ratio": -0.007213706041478751
  }
]
```

---

### get_stock_monthly

- **描述**: 月线行情
- **状态**: ✅ success
- **耗时**: 43s

**命令**:
```bash
node data_source/bigquant/bigquant_data_cli.js --function get_stock_monthly --params {"symbol":"000001.SZ","count":3}
```

**返回数据**:
```json
[
  {
    "date": "2026-04-30",
    "instrument": "000001.SZ",
    "open": 1492.489639518525,
    "high": 1561.1253217687008,
    "low": 1469.6110787684665,
    "close": 1546.3215471657218,
    "volume": 1923956935,
    "amount": 21627716522.66,
    "pre_close": 1491.1438418273453,
    "change_ratio": 0.03700361010830311
  },
  {
    "date": "2026-03-31",
    "instrument": "000001.SZ",
    "open": 1460.1904949302073,
    "high": 1504.6018187391444,
    "low": 1403.6669919006508,
    "close": 1491.1438418273453,
    "volume": 1958751714,
    "amount": 21272766931.61,
    "pre_close": 1466.9194833861068,
    "change_ratio": 0.016513761467890076
  },
  {
    "date": "2026-02-28",
    "instrument": "000001.SZ",
    "open": 1456.1531018566675,
    "high": 1499.2186279744249,
    "low": 1449.4241134007677,
    "close": 1466.9194833861068,
    "volume": 1050869802,
    "amount": 11510616346.06,
    "pre_close": 1457.4988995478475,
    "change_ratio": 0.006463527239150446
  }
]
```

---

### get_stock_monthly

- **描述**: 月线行情
- **状态**: ✅ success
- **耗时**: 42s

**命令**:
```bash
node data_source/bigquant/bigquant_data_cli.js --function get_stock_monthly --params {"symbol":"000001.SZ","count":3}
```

**返回数据**:
```json
[
  {
    "date": "2026-04-30",
    "instrument": "000001.SZ",
    "open": 1492.489639518525,
    "high": 1561.1253217687008,
    "low": 1469.6110787684665,
    "close": 1546.3215471657218,
    "volume": 1923956935,
    "amount": 21627716522.66,
    "pre_close": 1491.1438418273453,
    "change_ratio": 0.03700361010830311
  },
  {
    "date": "2026-03-31",
    "instrument": "000001.SZ",
    "open": 1460.1904949302073,
    "high": 1504.6018187391444,
    "low": 1403.6669919006508,
    "close": 1491.1438418273453,
    "volume": 1958751714,
    "amount": 21272766931.61,
    "pre_close": 1466.9194833861068,
    "change_ratio": 0.016513761467890076
  },
  {
    "date": "2026-02-28",
    "instrument": "000001.SZ",
    "open": 1456.1531018566675,
    "high": 1499.2186279744249,
    "low": 1449.4241134007677,
    "close": 1466.9194833861068,
    "volume": 1050869802,
    "amount": 11510616346.06,
    "pre_close": 1457.4988995478475,
    "change_ratio": 0.006463527239150446
  }
]
```

---

### get_stock_status

- **描述**: 股票状态
- **状态**: ✅ success
- **耗时**: 42s

**命令**:
```bash
node data_source/bigquant/bigquant_data_cli.js --function get_stock_status --params {"symbol":"000001.SZ"}
```

**返回数据**:
```json
[]
```

---

### get_stock_status

- **描述**: 股票状态
- **状态**: ✅ success
- **耗时**: 42s

**命令**:
```bash
node data_source/bigquant/bigquant_data_cli.js --function get_stock_status --params {"symbol":"000001.SZ"}
```

**返回数据**:
```json
[]
```

---

### get_index_weights

- **描述**: 指数权重
- **状态**: ✅ success
- **耗时**: 42s

**命令**:
```bash
node data_source/bigquant/bigquant_data_cli.js --function get_index_weights --params {"index_symbol":"000300.SH"}
```

**返回数据**:
```json
[]
```

---

### get_index_weights

- **描述**: 指数权重
- **状态**: ✅ success
- **耗时**: 42s

**命令**:
```bash
node data_source/bigquant/bigquant_data_cli.js --function get_index_weights --params {"index_symbol":"000300.SH"}
```

**返回数据**:
```json
[]
```

---

### get_income_sheet

- **描述**: 利润表
- **状态**: ✅ success
- **耗时**: 42s

**命令**:
```bash
node data_source/bigquant/bigquant_data_cli.js --function get_income_sheet --params {"symbol":"000001.SZ"}
```

**返回数据**:
```json
[]
```

---

### get_income_sheet

- **描述**: 利润表
- **状态**: ✅ success
- **耗时**: 42s

**命令**:
```bash
node data_source/bigquant/bigquant_data_cli.js --function get_income_sheet --params {"symbol":"000001.SZ"}
```

**返回数据**:
```json
[]
```

---

### get_balance_sheet

- **描述**: 资产负债表
- **状态**: ✅ success
- **耗时**: 42s

**命令**:
```bash
node data_source/bigquant/bigquant_data_cli.js --function get_balance_sheet --params {"symbol":"000001.SZ"}
```

**数据预览**:
```json
[
  {
    "date": "2024-10-19",
    "instrument": "000001.SZ",
    "fs_quarter_index": 3,
    "report_date": "2024-09-30 00:00:00",
    "change_type": 0,
    "currency_fund": NaN,
    "settle_reserves": NaN,
    "lending_fund": 271428000000.0,
    "tradable_fnncl_assets": 620826000000.0,
    "derivative_fnncl_assets": 40607000000.0,
    "bill_receivable": NaN,
    "account_receivable": NaN,
    "bill_and_account_receivable": NaN,
    "receivable_financing": NaN,
    "prepays": NaN,
    "premium_receivable": NaN,
    "rein_account_receivable": NaN,
    "rein_contract_reserve": NaN,
    "interest_receivable": NaN,
    "dividend_receivable": NaN,
    "other_receivables": NaN,
    "other_receivables_sum": NaN,
    "buy_resale_fnncl_assets": 17031000000.0,
    "inventory": NaN,
    "contract_as
```

---

### get_balance_sheet

- **描述**: 资产负债表
- **状态**: ✅ success
- **耗时**: 42s

**命令**:
```bash
node data_source/bigquant/bigquant_data_cli.js --function get_balance_sheet --params {"symbol":"000001.SZ"}
```

**数据预览**:
```json
[
  {
    "date": "2024-10-19",
    "instrument": "000001.SZ",
    "fs_quarter_index": 3,
    "report_date": "2024-09-30 00:00:00",
    "change_type": 0,
    "currency_fund": NaN,
    "settle_reserves": NaN,
    "lending_fund": 271428000000.0,
    "tradable_fnncl_assets": 620826000000.0,
    "derivative_fnncl_assets": 40607000000.0,
    "bill_receivable": NaN,
    "account_receivable": NaN,
    "bill_and_account_receivable": NaN,
    "receivable_financing": NaN,
    "prepays": NaN,
    "premium_receivable": NaN,
    "rein_account_receivable": NaN,
    "rein_contract_reserve": NaN,
    "interest_receivable": NaN,
    "dividend_receivable": NaN,
    "other_receivables": NaN,
    "other_receivables_sum": NaN,
    "buy_resale_fnncl_assets": 17031000000.0,
    "inventory": NaN,
    "contract_as
```

---

### get_cash_flow_sheet

- **描述**: 现金流量表
- **状态**: ✅ success
- **耗时**: 42s

**命令**:
```bash
node data_source/bigquant/bigquant_data_cli.js --function get_cash_flow_sheet --params {"symbol":"000001.SZ"}
```

**返回数据**:
```json
[]
```

---

### get_cash_flow_sheet

- **描述**: 现金流量表
- **状态**: ✅ success
- **耗时**: 36s

**命令**:
```bash
node data_source/bigquant/bigquant_data_cli.js --function get_cash_flow_sheet --params {"symbol":"000001.SZ"}
```

**返回数据**:
```json
[]
```

---

### get_stock_announcement

- **描述**: 公告数据
- **状态**: ✅ success
- **耗时**: 42s

**命令**:
```bash
node data_source/bigquant/bigquant_data_cli.js --function get_stock_announcement --params {"symbol":"000001.SZ","count":3}
```

**返回数据**:
```json
[]
```

---

### get_stock_announcement

- **描述**: 公告数据
- **状态**: ✅ success
- **耗时**: 42s

**命令**:
```bash
node data_source/bigquant/bigquant_data_cli.js --function get_stock_announcement --params {"symbol":"000001.SZ","count":3}
```

**返回数据**:
```json
[]
```

---

### get_stock_rights_issue

- **描述**: 配股数据
- **状态**: ✅ success
- **耗时**: 42s

**命令**:
```bash
node data_source/bigquant/bigquant_data_cli.js --function get_stock_rights_issue --params {"symbol":"000001.SZ"}
```

**返回数据**:
```json
[]
```

---

### get_stock_rights_issue

- **描述**: 配股数据
- **状态**: ✅ success
- **耗时**: 42s

**命令**:
```bash
node data_source/bigquant/bigquant_data_cli.js --function get_stock_rights_issue --params {"symbol":"000001.SZ"}
```

**返回数据**:
```json
[]
```

---

### get_stock_split

- **描述**: 拆股数据
- **状态**: ✅ success
- **耗时**: 36s

**命令**:
```bash
node data_source/bigquant/bigquant_data_cli.js --function get_stock_split --params {"symbol":"000001.SZ"}
```

**返回数据**:
```json
[]
```

---

### get_stock_split

- **描述**: 拆股数据
- **状态**: ✅ success
- **耗时**: 43s

**命令**:
```bash
node data_source/bigquant/bigquant_data_cli.js --function get_stock_split --params {"symbol":"000001.SZ"}
```

**返回数据**:
```json
[]
```

---

### get_stock_repurchase

- **描述**: 回购数据
- **状态**: ✅ success
- **耗时**: 42s

**命令**:
```bash
node data_source/bigquant/bigquant_data_cli.js --function get_stock_repurchase --params {"symbol":"000001.SZ"}
```

**返回数据**:
```json
[]
```

---

### get_stock_repurchase

- **描述**: 回购数据
- **状态**: ✅ success
- **耗时**: 42s

**命令**:
```bash
node data_source/bigquant/bigquant_data_cli.js --function get_stock_repurchase --params {"symbol":"000001.SZ"}
```

**返回数据**:
```json
[]
```

---

### get_macro_national_economy

- **描述**: 国民经济
- **状态**: ✅ success
- **耗时**: 42s

**命令**:
```bash
node data_source/bigquant/bigquant_data_cli.js --function get_macro_national_economy --params {"indicator":"GDP","count":3}
```

**返回数据**:
```json
[]
```

---

### get_macro_national_economy

- **描述**: 国民经济
- **状态**: ✅ success
- **耗时**: 36s

**命令**:
```bash
node data_source/bigquant/bigquant_data_cli.js --function get_macro_national_economy --params {"indicator":"GDP","count":3}
```

**返回数据**:
```json
[]
```

---

### get_macro_cpi

- **描述**: CPI
- **状态**: ✅ success
- **耗时**: 42s

**命令**:
```bash
node data_source/bigquant/bigquant_data_cli.js --function get_macro_cpi --params {"count":3}
```

**返回数据**:
```json
[]
```

---

### get_macro_cpi

- **描述**: CPI
- **状态**: ✅ success
- **耗时**: 42s

**命令**:
```bash
node data_source/bigquant/bigquant_data_cli.js --function get_macro_cpi --params {"count":3}
```

**返回数据**:
```json
[]
```

---

### get_macro_ppi

- **描述**: PPI
- **状态**: ✅ success
- **耗时**: 42s

**命令**:
```bash
node data_source/bigquant/bigquant_data_cli.js --function get_macro_ppi --params {"count":3}
```

**返回数据**:
```json
[]
```

---

### get_macro_ppi

- **描述**: PPI
- **状态**: ✅ success
- **耗时**: 43s

**命令**:
```bash
node data_source/bigquant/bigquant_data_cli.js --function get_macro_ppi --params {"count":3}
```

**返回数据**:
```json
[]
```

---

### get_macro_pmi

- **描述**: PMI
- **状态**: ✅ success
- **耗时**: 36s

**命令**:
```bash
node data_source/bigquant/bigquant_data_cli.js --function get_macro_pmi --params {"count":3}
```

**返回数据**:
```json
[]
```

---

### get_macro_pmi

- **描述**: PMI
- **状态**: ✅ success
- **耗时**: 42s

**命令**:
```bash
node data_source/bigquant/bigquant_data_cli.js --function get_macro_pmi --params {"count":3}
```

**返回数据**:
```json
[]
```

---

### get_hk_stock_daily

- **描述**: 港股日线
- **状态**: ✅ success
- **耗时**: 42s

**命令**:
```bash
node data_source/bigquant/bigquant_data_cli.js --function get_hk_stock_daily --params {"symbol":"00700.HK","count":3}
```

**返回数据**:
```json
[]
```

---

### get_hk_stock_daily

- **描述**: 港股日线
- **状态**: ✅ success
- **耗时**: 42s

**命令**:
```bash
node data_source/bigquant/bigquant_data_cli.js --function get_hk_stock_daily --params {"symbol":"00700.HK","count":3}
```

**返回数据**:
```json
[]
```

---

### get_us_stock_daily

- **描述**: 美股日线
- **状态**: ✅ success
- **耗时**: 42s

**命令**:
```bash
node data_source/bigquant/bigquant_data_cli.js --function get_us_stock_daily --params {"symbol":"AAPL.US","count":3}
```

**返回数据**:
```json
[]
```

---

### get_us_stock_daily

- **描述**: 美股日线
- **状态**: ✅ success
- **耗时**: 42s

**命令**:
```bash
node data_source/bigquant/bigquant_data_cli.js --function get_us_stock_daily --params {"symbol":"AAPL.US","count":3}
```

**返回数据**:
```json
[]
```

---

### get_bond_daily

- **描述**: 债券行情
- **状态**: ✅ success
- **耗时**: 42s

**命令**:
```bash
node data_source/bigquant/bigquant_data_cli.js --function get_bond_daily --params {"symbol":"110044.SH","count":3}
```

**返回数据**:
```json
[]
```

---

### get_bond_daily

- **描述**: 债券行情
- **状态**: ✅ success
- **耗时**: 42s

**命令**:
```bash
node data_source/bigquant/bigquant_data_cli.js --function get_bond_daily --params {"symbol":"110044.SH","count":3}
```

**返回数据**:
```json
[]
```

---

### get_fund_list

- **描述**: 基金列表
- **状态**: ✅ success
- **耗时**: 42s

**命令**:
```bash
node data_source/bigquant/bigquant_data_cli.js --function get_fund_list --params {}
```

**数据预览**:
```json
[
  {
    "date": "2005-01-14",
    "instrument": "500003.SH",
    "name": "华安安信封闭"
  },
  {
    "date": "2005-01-14",
    "instrument": "184703.SZ",
    "name": "基金金盛"
  },
  {
    "date": "2005-01-14",
    "instrument": "184701.SZ",
    "name": "大成景福封闭"
  },
  {
    "date": "2005-01-14",
    "instrument": "184700.SZ",
    "name": "基金鸿飞"
  },
  {
    "date": "2005-01-14",
    "instrument": "184699.SZ",
    "name": "长盛同盛封闭"
  }
]
```

---

### get_fund_list

- **描述**: 基金列表
- **状态**: ✅ success
- **耗时**: 42s

**命令**:
```bash
node data_source/bigquant/bigquant_data_cli.js --function get_fund_list --params {}
```

**数据预览**:
```json
[
  {
    "date": "2005-01-14",
    "instrument": "500003.SH",
    "name": "华安安信封闭"
  },
  {
    "date": "2005-01-14",
    "instrument": "184703.SZ",
    "name": "基金金盛"
  },
  {
    "date": "2005-01-14",
    "instrument": "184701.SZ",
    "name": "大成景福封闭"
  },
  {
    "date": "2005-01-14",
    "instrument": "184700.SZ",
    "name": "基金鸿飞"
  },
  {
    "date": "2005-01-14",
    "instrument": "184699.SZ",
    "name": "长盛同盛封闭"
  }
]
```

---

### get_fund_daily

- **描述**: 基金日线
- **状态**: ✅ success
- **耗时**: 42s

**命令**:
```bash
node data_source/bigquant/bigquant_data_cli.js --function get_fund_daily --params {"symbol":"510050.SH","count":3}
```

**数据预览 (截断)**:
```json
[
  {
    "date": "2026-04-28",
    "instrument": "510050.SH",
    "open": 4.353889224048804,
    "high": 4.3958648847859765,
    "low": 4.350994350894515,
    "close": 4.377048209283106,
    "volume": 1238367402,
    "amount": 3748025654.046,
    "pre_close": 4.361126406934523,
    "change_ratio": 0.0036508425204539157,
    "turn": 0.061441379778709004,
    "upper_limit": 4.7968048166548325,
    "lower_limit": 3.925447997214214,
    "iopv": 3.023
  },
  {
    "date": "2026-04-29",
    "instrument": "510050.SH",
    "open": 4.369811026397387,
    "high": 4.408891813980271,
    "low": 4.362573843511667,
    "close": 4.4016546310945515,
    "volume": 1287005615,
    "amount": 3894058815.481,
    "pre_close": 4.377048209283106,
    "change_ratio": 0.00562171659015693,
    "turn": 0.066745555818157,
    "upper_limit": 4.814174055580559,
    "lower_limit": 3.939922362985653,
    "iopv": 3.042
  },
  {
    "date": "2026-04-30",
    "instrument": "510050.SH",
    "open": 4.403102067671695,
  ...
```

---

### get_fund_daily

- **描述**: 基金日线
- **状态**: ✅ success
- **耗时**: 42s

**命令**:
```bash
node data_source/bigquant/bigquant_data_cli.js --function get_fund_daily --params {"symbol":"510050.SH","count":3}
```

**数据预览 (截断)**:
```json
[
  {
    "date": "2026-04-28",
    "instrument": "510050.SH",
    "open": 4.353889224048804,
    "high": 4.3958648847859765,
    "low": 4.350994350894515,
    "close": 4.377048209283106,
    "volume": 1238367402,
    "amount": 3748025654.046,
    "pre_close": 4.361126406934523,
    "change_ratio": 0.0036508425204539157,
    "turn": 0.061441379778709004,
    "upper_limit": 4.7968048166548325,
    "lower_limit": 3.925447997214214,
    "iopv": 3.023
  },
  {
    "date": "2026-04-29",
    "instrument": "510050.SH",
    "open": 4.369811026397387,
    "high": 4.408891813980271,
    "low": 4.362573843511667,
    "close": 4.4016546310945515,
    "volume": 1287005615,
    "amount": 3894058815.481,
    "pre_close": 4.377048209283106,
    "change_ratio": 0.00562171659015693,
    "turn": 0.066745555818157,
    "upper_limit": 4.814174055580559,
    "lower_limit": 3.939922362985653,
    "iopv": 3.042
  },
  {
    "date": "2026-04-30",
    "instrument": "510050.SH",
    "open": 4.403102067671695,
  ...
```

---

### get_future_list

- **描述**: 期货列表
- **状态**: ✅ success
- **耗时**: 42s

**命令**:
```bash
node data_source/bigquant/bigquant_data_cli.js --function get_future_list --params {}
```

**数据预览**:
```json
[
  {
    "date": "2010-01-05",
    "instrument": "rb1005.SHF",
    "name": "螺纹钢1005",
    "trading_code": "rb1005",
    "product_code": "rb"
  },
  {
    "date": "2010-01-05",
    "instrument": "a1003.DCE",
    "name": "豆一1003",
    "trading_code": "a1003",
    "product_code": "a"
  },
  {
    "date": "2010-01-05",
    "instrument": "a0000.DCE",
    "name": "a指数",
    "trading_code": "a0000",
    "product_code": "a"
  },
  {
    "date": "2010-01-05",
    "instrument": "WT9999.CZC",
    "name": "WT前复权",
    "trading_code": "WT005",
    "product_code": "WT"
  },
  {
    "date": "2010-01-05",
    "instrument": "WT8888.CZC",
    "name": "WT主力",
    "trading_code": "WT005",
    "product_code": "WT"
  }
]
```

---

### get_future_list

- **描述**: 期货列表
- **状态**: ✅ success
- **耗时**: 43s

**命令**:
```bash
node data_source/bigquant/bigquant_data_cli.js --function get_future_list --params {}
```

**数据预览**:
```json
[
  {
    "date": "2010-01-05",
    "instrument": "rb1005.SHF",
    "name": "螺纹钢1005",
    "trading_code": "rb1005",
    "product_code": "rb"
  },
  {
    "date": "2010-01-05",
    "instrument": "a1003.DCE",
    "name": "豆一1003",
    "trading_code": "a1003",
    "product_code": "a"
  },
  {
    "date": "2010-01-05",
    "instrument": "a0000.DCE",
    "name": "a指数",
    "trading_code": "a0000",
    "product_code": "a"
  },
  {
    "date": "2010-01-05",
    "instrument": "WT9999.CZC",
    "name": "WT前复权",
    "trading_code": "WT005",
    "product_code": "WT"
  },
  {
    "date": "2010-01-05",
    "instrument": "WT8888.CZC",
    "name": "WT主力",
    "trading_code": "WT005",
    "product_code": "WT"
  }
]
```

---

### get_future_daily

- **描述**: 期货日线
- **状态**: ✅ success
- **耗时**: 42s

**命令**:
```bash
node data_source/bigquant/bigquant_data_cli.js --function get_future_daily --params {"symbol":"rb2501.SHF","count":3}
```

**返回数据**:
```json
[]
```

---

### get_future_daily

- **描述**: 期货日线
- **状态**: ✅ success
- **耗时**: 42s

**命令**:
```bash
node data_source/bigquant/bigquant_data_cli.js --function get_future_daily --params {"symbol":"rb2501.SHF","count":3}
```

**返回数据**:
```json
[]
```

---

### get_option_daily

- **描述**: 期权日线
- **状态**: ✅ success
- **耗时**: 42s

**命令**:
```bash
node data_source/bigquant/bigquant_data_cli.js --function get_option_daily --params {"symbol":"10000001.SH","count":3}
```

**返回数据**:
```json
[]
```

---

### get_option_daily

- **描述**: 期权日线
- **状态**: ✅ success
- **耗时**: 42s

**命令**:
```bash
node data_source/bigquant/bigquant_data_cli.js --function get_option_daily --params {"symbol":"10000001.SH","count":3}
```

**返回数据**:
```json
[]
```

---

### probe_tables

- **描述**: 探测数据表
- **状态**: ✅ success
- **耗时**: 42s

**命令**:
```bash
node data_source/bigquant/bigquant_data_cli.js --function probe_tables --params {}
```

---

### probe_tables

- **描述**: 探测数据表
- **状态**: ✅ success
- **耗时**: 43s

**命令**:
```bash
node data_source/bigquant/bigquant_data_cli.js --function probe_tables --params {}
```

---

### probe_instruments

- **描述**: 探测instruments表
- **状态**: ❌ parse_error
- **耗时**: 46s

**命令**:
```bash
node data_source/bigquant/bigquant_data_cli.js --function probe_instruments --params {}
```

**原始输出 (前500字符)**:
```
◇ injected env (68) from node_api/common_auth/.env // tip: ⌘ enable debugging { debug: true }
🔌 使用代理: http://127.0.0.1:7897
🔌 使用代理: http://127.0.0.1:7897
🔌 使用代理: http://127.0.0.1:7897
🔍 [bigquant] 正在验证缓存 Session...
✅ [bigquant] 缓存验证成功: yuping322
```

---

### probe_instruments

- **描述**: 探测instruments表
- **状态**: ❌ parse_error
- **耗时**: 43s

**命令**:
```bash
node data_source/bigquant/bigquant_data_cli.js --function probe_instruments --params {}
```

**原始输出 (前500字符)**:
```
◇ injected env (68) from node_api/common_auth/.env // tip: ◈ encrypted .env [www.dotenvx.com]
🔌 使用代理: http://127.0.0.1:7897
🔌 使用代理: http://127.0.0.1:7897
🔌 使用代理: http://127.0.0.1:7897
🔍 [bigquant] 正在验证缓存 Session...
✅ [bigquant] 缓存验证成功: yuping322
```

---

