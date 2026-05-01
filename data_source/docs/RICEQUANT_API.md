# RiceQuant 数据接口文档

> 测试日期: 2026-05-01
> 测试环境: RiceQuant Research Notebook API 远程执行
> CLI 路径: `data_source/ricequant/ricequant_data_cli.js`

## 环境变量

```bash
RICEQUANT_SESSION_FILE=/path/to/.sessions/ricequant.json
RICEQUANT_NOTEBOOK_URL="https://www.ricequant.com/research/user/user_497381"
```

## 使用方式

```bash
RICEQUANT_SESSION_FILE=/path/to/.sessions/ricequant.json \
RICEQUANT_NOTEBOOK_URL="https://www.ricequant.com/research/user/user_497381" \
node data_source/ricequant/ricequant_data_cli.js <function> '<json_params>'
```

---

## 接口总览

| 分类 | 接口数 | 状态 |
|------|--------|------|
| 行情数据 | 4 | ✅ 可用 |
| 估值数据 | 3 | ✅ 可用 |
| 财务数据 | 2 | ✅ 可用 |
| 指数与行业 | 7 | ✅ 可用 |
| 宏观与情绪 | 3 | ✅/⚠️ 可用 |
| 辅助数据 | 5 | ✅ 可用 |
| 交易事件 | 4 | ✅ 可用 |
| 基金与可转债 | 5 | ✅ 可用 |
| 宏观扩展 | 6 | ⚠️ 需 SDK |
| 期货 | 3 | ✅ 可用 |
| 期权 | 2 | ✅ 可用 |
| **总计** | **46+** | |

---

## 1. 行情数据

### 1.1 get_stock_daily - 获取股票日线行情

**描述**: 获取股票日频 OHLCV 数据

**命令**:
```bash
RICEQUANT_SESSION_FILE=/path/to/.sessions/ricequant.json \
RICEQUANT_NOTEBOOK_URL="https://www.ricequant.com/research/user/user_497381" \
node data_source/ricequant/ricequant_data_cli.js get_stock_daily '{"symbol":"000001.XSHE","count":30}'
```

**参数**:
| 参数 | 类型 | 必填 | 默认值 | 说明 |
|------|------|------|--------|------|
| symbol | string | 否 | 000001.XSHE | 股票代码 |
| count | number | 否 | - | 返回天数 |
| start_date | string | 否 | - | 开始日期 YYYY-MM-DD |
| end_date | string | 否 | - | 结束日期 YYYY-MM-DD |
| adjust | string | 否 | qfq | 复权类型: qfq/hfq/none |

**返回**:
```json
{
  "data": [
    {"open": 7.67, "close": 7.74, "high": 7.74, "low": 7.66, "volume": 96856080, "total_turnover": 744718400, "date": "2026-04-29"},
    ...
  ],
  "columns": ["open", "close", "high", "low", "volume", "total_turnover", "date"],
  "shape": [30, 7]
}
```

**说明**: ✅ 已修复 — 使用 `total_turnover` 替代 `amount`，适配 RiceQuant 字段命名

---

### 1.2 get_stock_daily_batch - 批量获取股票日线

**描述**: 批量获取多只股票日线行情

**命令**:
```bash
node data_source/ricequant/ricequant_data_cli.js get_stock_daily_batch '{"symbols":["000001.XSHE","000002.XSHE"],"count":5}'
```

**参数**:
| 参数 | 类型 | 必填 | 默认值 | 说明 |
|------|------|------|--------|------|
| symbols | array | 否 | ["000001.XSHE","000002.XSHE"] | 股票代码列表 |
| count | number | 否 | - | 返回天数 |
| start_date | string | 否 | - | 开始日期 |
| end_date | string | 否 | - | 结束日期 |
| adjust | string | 否 | qfq | 复权类型 |

**返回**:
```json
{
  "000001.XSHE": {"data": [...], "columns": [...], "shape": [5, 7]},
  "000002.XSHE": {"data": [...], "columns": [...], "shape": [5, 7]}
}
```

---

### 1.3 get_stock_minute - 获取股票分钟级行情

**描述**: 获取股票分钟级行情数据

**命令**:
```bash
node data_source/ricequant/ricequant_data_cli.js get_stock_minute '{"symbol":"000001.XSHE","freq":"5min","count":100}'
```

**参数**:
| 参数 | 类型 | 必填 | 默认值 | 说明 |
|------|------|------|--------|------|
| symbol | string | 否 | 000001.XSHE | 股票代码 |
| freq | string | 否 | 5min | 频率: 1min/5min/15min/30min/60min |
| count | number | 否 | - | 返回条数 |
| start_date | string | 否 | - | 开始日期 |
| end_date | string | 否 | - | 结束日期 |

**返回**:
```json
{
  "data": [...],
  "columns": ["open", "close", "high", "low", "volume", "total_turnover", "date"],
  "shape": [100, 7]
}
```

**说明**: ✅ 已实现 — 使用 `get_price(..., "1m"/"5m"/"15m"/"30m"/"60m")` 获取分钟数据

---

### 1.4 get_call_auction - 获取集合竞价数据

**命令**:
```bash
node data_source/ricequant/ricequant_data_cli.js get_call_auction '{}'
```

**返回**:
```json
{
  "error": "RiceQuant 不支持集合竞价数据",
  "function": "get_call_auction"
}
```

**说明**: ❌ RiceQuant 平台不支持此接口

---

## 2. 估值数据

### 2.1 get_valuation - 获取股票估值

**描述**: 获取个股估值指标（PE/PB/PS/PCF/市值）

**命令**:
```bash
node data_source/ricequant/ricequant_data_cli.js get_valuation '{"symbol":"000001.XSHE","start_date":"2024-01-01","end_date":"2024-01-10"}'
```

**参数**:
| 参数 | 类型 | 必填 | 默认值 | 说明 |
|------|------|------|--------|------|
| symbol | string | 否 | 000001.XSHE | 股票代码 |
| start_date | string | 是 | - | 开始日期 |
| end_date | string | 否 | - | 结束日期 |

**返回**:
```json
{
  "data": [
    {"pe_ratio": 3.68, "pb_ratio": 0.38, "ps_ratio": 1.2, "pcf_ratio": 2.5, "market_cap": 178728506603, "circulating_market_cap": 150000000000, "date": "2024-01-02"},
    ...
  ],
  "columns": ["pe_ratio", "pb_ratio", "ps_ratio", "pcf_ratio", "market_cap", "circulating_market_cap", "date"],
  "shape": [10, 7]
}
```

---

### 2.2 get_valuation_batch - 批量获取估值

**描述**: 批量获取多只股票估值

**命令**:
```bash
node data_source/ricequant/ricequant_data_cli.js get_valuation_batch '{"symbols":["000001.XSHE","000002.XSHE"],"start_date":"2024-01-01","end_date":"2024-01-05"}'
```

**返回**:
```json
{
  "000001.XSHE": {"data": [...], "columns": [...], "shape": [...]},
  "000002.XSHE": {"data": [...], "columns": [...], "shape": [...]}
}
```

---

### 2.3 get_index_valuation - 获取指数估值

**描述**: 获取指数估值数据

**命令**:
```bash
node data_source/ricequant/ricequant_data_cli.js get_index_valuation '{"index_symbol":"000300.XSHG","start_date":"2024-01-01"}'
```

**参数**:
| 参数 | 类型 | 必填 | 默认值 | 说明 |
|------|------|------|--------|------|
| index_symbol | string | 否 | 000300.XSHG | 指数代码 |
| start_date | string | 是 | - | 开始日期 |
| end_date | string | 否 | - | 结束日期 |

**返回**:
```json
{
  "data": [...],
  "columns": ["pe_ratio", "pb_ratio", "date"],
  "shape": [...]
}
```

**说明**: ⚠️ 依赖 `rqdatac.fundamentals.eod_derivative_indicator`

---

## 3. 财务数据

### 3.1 get_financial - 获取财务报表

**描述**: 获取财务报表数据（利润表/资产负债表/现金流量表）

**命令**:
```bash
node data_source/ricequant/ricequant_data_cli.js get_financial '{"symbol":"000001.XSHE","table":"income","period":"quarterly"}'
```

**参数**:
| 参数 | 类型 | 必填 | 默认值 | 说明 |
|------|------|------|--------|------|
| symbol | string | 否 | 000001.XSHE | 股票代码 |
| table | string | 否 | income | 表类型: income/balance/cashflow |
| period | string | 否 | quarterly | 周期: quarterly/annual |

**返回**:
```json
{
  "data": [
    {"fs_quarter_index": 4, "report_date": "2024-10-19", ...},
    ...
  ],
  "columns": [...],
  "shape": [...]
}
```

---

### 3.2 get_finance_indicators - 获取财务指标

**描述**: 获取财务指标（ROE/ROA/毛利率等）

**命令**:
```bash
node data_source/ricequant/ricequant_data_cli.js get_finance_indicators '{"symbol":"000001.XSHE","start_date":"2024-01-01"}'
```

**参数**:
| 参数 | 类型 | 必填 | 默认值 | 说明 |
|------|------|------|--------|------|
| symbol | string | 否 | 000001.XSHE | 股票代码 |
| start_date | string | 是 | - | 开始日期 |
| end_date | string | 否 | - | 结束日期 |

**返回**:
```json
{
  "data": [
    {"roe": 0.12, "roa": 0.01, "gross_profit_margin": 0.35, "net_profit_margin": 0.25, "debt_to_asset": 0.85, "current_ratio": 1.2, "quick_ratio": 0.8, "asset_turnover": 0.05, "inventory_turnover": 10.5, "receivables_turnover": 8.2, "date": "2024-01-01"},
    ...
  ],
  "columns": ["roe", "roa", "gross_profit_margin", "net_profit_margin", "debt_to_asset", "current_ratio", "quick_ratio", "asset_turnover", "inventory_turnover", "receivables_turnover", "date"],
  "shape": [...]
}
```

---

### 3.3 get_dividend - 获取分红送转

**命令**:
```bash
node data_source/ricequant/ricequant_data_cli.js get_dividend '{"symbol":"000001.XSHE"}'
```

**返回**:
```json
{
  "error": "RiceQuant 不支持分红送转数据",
  "function": "get_dividend"
}
```

**说明**: ❌ RiceQuant 平台不支持此接口

---

## 4. 指数与行业

### 4.1 get_index_daily - 获取指数日线

**描述**: 获取指数日线行情

**命令**:
```bash
node data_source/ricequant/ricequant_data_cli.js get_index_daily '{"symbol":"000300.XSHG","count":30}'
```

**参数**:
| 参数 | 类型 | 必填 | 默认值 | 说明 |
|------|------|------|--------|------|
| symbol | string | 否 | 000300.XSHG | 指数代码 |
| count | number | 否 | - | 返回天数 |
| start_date | string | 否 | - | 开始日期 |
| end_date | string | 否 | - | 结束日期 |

**返回**:
```json
{
  "data": [
    {"open": 3850.5, "close": 3865.2, "high": 3870.1, "low": 3845.3, "volume": 12000000000, "total_turnover": 150000000000, "date": "2026-04-29"},
    ...
  ],
  "columns": ["open", "close", "high", "low", "volume", "total_turnover", "date"],
  "shape": [30, 7]
}
```

---

### 4.2 get_index_components - 获取指数成分股

**描述**: 获取指数成分股列表

**命令**:
```bash
node data_source/ricequant/ricequant_data_cli.js get_index_components '{"index_symbol":"000300.XSHG"}'
```

**参数**:
| 参数 | 类型 | 必填 | 默认值 | 说明 |
|------|------|------|--------|------|
| index_symbol | string | 否 | 000300.XSHG | 指数代码 |
| date | string | 否 | - | 日期 |

**返回**:
```json
{
  "data": ["000001.XSHE", "000002.XSHE", ...],
  "count": 300
}
```

---

### 4.3 get_index_weights - 获取指数权重

**描述**: 获取指数成分股权重

**命令**:
```bash
node data_source/ricequant/ricequant_data_cli.js get_index_weights '{"index_symbol":"000300.XSHG","date":"2024-01-01"}'
```

**参数**:
| 参数 | 类型 | 必填 | 默认值 | 说明 |
|------|------|------|--------|------|
| index_symbol | string | 否 | 000300.XSHG | 指数代码 |
| date | string | 否 | - | 日期 |

**返回**:
```json
{
  "data": [...],
  "columns": [...],
  "shape": [...]
}
```

**说明**: ⚠️ 依赖 `rqdatac.index_weights`

---

### 4.4 get_industry_list - 获取行业列表

**描述**: 获取行业分类体系列表

**命令**:
```bash
node data_source/ricequant/ricequant_data_cli.js get_industry_list '{"level":"sw_l1"}'
```

**参数**:
| 参数 | 类型 | 必填 | 默认值 | 说明 |
|------|------|------|--------|------|
| level | string | 否 | sw_l1 | 行业分类级别 |

**返回**:
```json
{
  "data": ["sw_l1", "sw_l2", "sw_l3", ...],
  "count": 5
}
```

**说明**: ⚠️ 依赖 `rqdatac.get_industry`

---

### 4.5 get_industry_classification - 获取行业分类

**描述**: 获取股票行业分类信息

**命令**:
```bash
node data_source/ricequant/ricequant_data_cli.js get_industry_classification '{"symbols":["000001.XSHE"],"level":"sw_l1"}'
```

**返回**:
```json
{
  "data": [
    {"symbol": "000001.XSHE", "industry": "Bank", "industry_code": "sw_l1"}
  ],
  "count": 1
}
```

---

### 4.6 get_stock_industry - 获取个股行业信息

**描述**: 获取个股行业分类

**命令**:
```bash
node data_source/ricequant/ricequant_data_cli.js get_stock_industry '{"symbol":"000001.XSHE"}'
```

**返回**:
```json
{
  "data": {
    "sw_l1": {"000001.XSHE": "Bank"},
    "sw_l2": {"000001.XSHE": "Bank II"}
  }
}
```

**说明**: ⚠️ 依赖 `rqdatac.get_instrument_industry`

---

### 4.7 get_industry_daily - 获取行业指数日线

**命令**:
```bash
node data_source/ricequant/ricequant_data_cli.js get_industry_daily '{}'
```

**返回**:
```json
{
  "error": "RiceQuant 不支持行业指数日线",
  "function": "get_industry_daily"
}
```

**说明**: ❌ RiceQuant 平台不支持此接口

---

## 5. 宏观与情绪

### 5.1 get_bond_yield - 获取国债收益率曲线

**描述**: 获取国债收益率曲线数据

**命令**:
```bash
node data_source/ricequant/ricequant_data_cli.js get_bond_yield '{"date":"2024-01-01"}'
```

**参数**:
| 参数 | 类型 | 必填 | 默认值 | 说明 |
|------|------|------|--------|------|
| date | string | 否 | - | 日期 |

**返回**:
```json
{
  "data": [
    {"m1": 1.5, "m2": 1.8, "m3": 2.0, "m5": 2.3, "m7": 2.5, "m10": 2.7, "m30": 3.0, "date": "2024-01-01"},
    ...
  ],
  "columns": ["m1", "m2", "m3", "m5", "m7", "m10", "m30", "date"],
  "shape": [...]
}
```

**说明**: ✅ 已实现 — 使用 RiceQuant 内置 `get_yield_curve()` 获取国债收益率曲线

---

### 5.2 get_market_spot - 获取全市场行情快照

**描述**: 获取全市场行情快照数据

**命令**:
```bash
node data_source/ricequant/ricequant_data_cli.js get_market_spot '{"date":"2026-04-29"}'
```

**参数**:
| 参数 | 类型 | 必填 | 默认值 | 说明 |
|------|------|------|--------|------|
| date | string | 否 | - | 日期 |

**返回**:
```json
{
  "data": [
    {"symbol": "000001.XSHE", "close": 7.74, "volume": 96856080, "total_turnover": 744718400, "turnover_rate": 0.05},
    ...
  ],
  "columns": ["symbol", "close", "volume", "total_turnover", "turnover_rate"],
  "shape": [100, 5]
}
```

**说明**: ✅ 已修复 — 使用 `all_instruments(type='Stock')` 获取股票列表

---

### 5.3 get_macro_indicator - 获取宏观指标

**描述**: 获取宏观经济指标（CPI/PPI/GDP/PMI/M2等）

**命令**:
```bash
node data_source/ricequant/ricequant_data_cli.js get_macro_indicator '{"indicator_type":"cpi","start_date":"2024-01-01","end_date":"2024-12-31"}'
```

**参数**:
| 参数 | 类型 | 必填 | 默认值 | 说明 |
|------|------|------|--------|------|
| indicator_type | string | 否 | cpi | 指标类型: cpi/ppi/gdp/pmi/m2/shibor/reserve |
| start_date | string | 否 | - | 开始日期 |
| end_date | string | 否 | - | 结束日期 |

**返回** (CPI 示例):
```json
{
  "data": [
    {"date": "2024-01-01", "value": -0.8},
    ...
  ],
  "columns": ["date", "value"],
  "shape": [12, 2]
}
```

**说明**: ⚠️ 依赖 `rqdatac` SDK，支持 `get_cpi`/`get_ppi`/`get_gdp`/`get_pmi`/`get_money_supply`/`get_interest_rate`/`get_reserve_rate`

---

### 不支持的宏观与情绪接口

| 接口 | 返回 |
|------|------|
| get_money_flow | `{"error": "RiceQuant 不支持资金流向"}` |
| get_north_money | `{"error": "RiceQuant 不支持北向资金"}` |
| get_north_money_holdings | `{"error": "RiceQuant 不支持北向资金持仓"}` |
| get_analyst_forecast | `{"error": "RiceQuant 不支持分析师预测"}` |
| get_shareholder_data | `{"error": "RiceQuant 不支持股东数据"}` |
| get_margin_trading | `{"error": "RiceQuant 不支持融资融券"}` |

---

## 6. 辅助数据

### 6.1 get_trading_calendar - 获取交易日历

**描述**: 获取交易日历

**命令**:
```bash
node data_source/ricequant/ricequant_data_cli.js get_trading_calendar '{"count":3}'
```

**参数**:
| 参数 | 类型 | 必填 | 默认值 | 说明 |
|------|------|------|--------|------|
| count | number | 否 | - | 返回天数 |
| start_date | string | 否 | - | 开始日期 |
| end_date | string | 否 | - | 结束日期 |

**返回**:
```json
{
  "data": ["2026-04-28", "2026-04-29", "2026-04-30"],
  "count": 3
}
```

---

### 6.2 get_trade_days - 获取交易日列表

**描述**: 获取交易日列表

**命令**:
```bash
node data_source/ricequant/ricequant_data_cli.js get_trade_days '{"count":30}'
```

**参数**:
| 参数 | 类型 | 必填 | 默认值 | 说明 |
|------|------|------|--------|------|
| count | number | 否 | - | 返回天数 |
| start_date | string | 否 | - | 开始日期 |
| end_date | string | 否 | - | 结束日期 |

**返回**:
```json
{
  "data": ["2026-04-28", "2026-04-29", "2026-04-30"],
  "count": 30
}
```

**说明**: ✅ 已修复 — 正确处理默认日期参数

---

### 6.3 get_stock_info - 获取股票基本信息

**描述**: 获取股票基本信息

**命令**:
```bash
node data_source/ricequant/ricequant_data_cli.js get_stock_info '{"symbol":"000001.XSHE"}'
```

**参数**:
| 参数 | 类型 | 必填 | 默认值 | 说明 |
|------|------|------|--------|------|
| symbol | string | 否 | 000001.XSHE | 股票代码 |

**返回**:
```json
{
  "data": {
    "order_book_id": "000001.XSHE",
    "symbol": "平安银行",
    "listed_date": "1991-04-03",
    "de_listed_date": null,
    "type": "CS"
  }
}
```

**说明**: ✅ 已修复 — 使用 `all_instruments(type='Stock')` 替代 `get_all_securities()`

---

### 6.4 get_all_securities - 获取证券列表

**描述**: 获取股票/基金/可转债等全部证券列表

**命令**:
```bash
node data_source/ricequant/ricequant_data_cli.js get_all_securities '{"types":["stock"]}'
```

**参数**:
| 参数 | 类型 | 必填 | 默认值 | 说明 |
|------|------|------|--------|------|
| types | array | 否 | - | 类型列表: stock/etf/index/convertible_bond/fund/future/option |
| date | string | 否 | - | 日期 |

**返回**:
```json
{
  "data": [
    {"order_book_id": "000001.XSHE", "symbol": "平安银行", ...},
    ...
  ],
  "columns": [...],
  "shape": [5000, 7]
}
```

**说明**: ✅ 已修复 — 使用 `all_instruments(type='Stock')`

---

### 6.5 get_ah_premium - 获取AH股溢价率

**命令**:
```bash
node data_source/ricequant/ricequant_data_cli.js get_ah_premium '{}'
```

**返回**:
```json
{
  "error": "RiceQuant 不支持AH股溢价",
  "function": "get_ah_premium"
}
```

**说明**: ❌ RiceQuant 平台不支持此接口

---

## 7. 交易事件

### 7.1 get_limit_up_pool - 获取涨停股池

**描述**: 获取涨停股池数据

**命令**:
```bash
node data_source/ricequant/ricequant_data_cli.js get_limit_up_pool '{"date":"2026-04-29"}'
```

**参数**:
| 参数 | 类型 | 必填 | 默认值 | 说明 |
|------|------|------|--------|------|
| date | string | 否 | - | 日期 |

**返回**:
```json
{
  "data": [
    {"close": 11.55, "high_limit": 11.55, "low_limit": 9.45, "date": "2026-04-29"},
    ...
  ],
  "columns": ["close", "high_limit", "low_limit", "date"],
  "shape": [121, 4]
}
```

**说明**: ✅ 已修复 — 通过 `get_price` 筛选涨停股（close >= high_limit * 0.999）

---

### 7.2 get_limit_down_pool - 获取跌停股池

**描述**: 获取跌停股池数据

**命令**:
```bash
node data_source/ricequant/ricequant_data_cli.js get_limit_down_pool '{"date":"2026-04-29"}'
```

**参数**:
| 参数 | 类型 | 必填 | 默认值 | 说明 |
|------|------|------|--------|------|
| date | string | 否 | - | 日期 |

**返回**:
```json
{
  "data": [
    {"close": 5.55, "low_limit": 5.55, "high_limit": 6.75, "date": "2026-04-29"},
    ...
  ],
  "columns": ["close", "high_limit", "low_limit", "date"],
  "shape": [45, 4]
}
```

**说明**: ✅ 已实现 — 筛选跌停股（close <= low_limit * 1.001）

---

### 7.3 get_limit_list - 获取涨跌停历史

**描述**: 获取个股涨跌停历史

**命令**:
```bash
node data_source/ricequant/ricequant_data_cli.js get_limit_list '{"symbol":"000001.XSHE","start_date":"2024-01-01","end_date":"2024-12-31"}'
```

**参数**:
| 参数 | 类型 | 必填 | 默认值 | 说明 |
|------|------|------|--------|------|
| symbol | string | 否 | 000001.XSHE | 股票代码 |
| start_date | string | 否 | - | 开始日期 |
| end_date | string | 否 | - | 结束日期 |

**返回**:
```json
{
  "data": [
    {"close": 11.55, "high_limit": 11.55, "limit_type": "涨停", "date": "2024-01-01"},
    ...
  ],
  "columns": [...],
  "shape": [...]
}
```

**说明**: ✅ 已实现 — 添加 `limit_type` 字段标识涨停/跌停

---

### 7.4 get_limit_stats - 获取涨跌停统计

**命令**:
```bash
node data_source/ricequant/ricequant_data_cli.js get_limit_stats '{}'
```

**返回**:
```json
{
  "error": "RiceQuant 不支持涨跌停统计",
  "function": "get_limit_stats"
}
```

**说明**: ❌ RiceQuant 平台不支持此接口

---

### 不支持的交易事件接口

| 接口 | 返回 |
|------|------|
| get_dragon_tiger_list | `{"error": "RiceQuant 不支持龙虎榜"}` |
| get_dragon_tiger_summary | `{"error": "RiceQuant 不支持龙虎榜"}` |
| get_block_deal | `{"error": "RiceQuant 不支持大宗交易"}` |
| get_block_deal_summary | `{"error": "RiceQuant 不支持大宗交易汇总"}` |

---

## 8. 基金与可转债

### 8.1 get_etf_list - 获取ETF列表

**描述**: 获取ETF基金列表

**命令**:
```bash
node data_source/ricequant/ricequant_data_cli.js get_etf_list '{}'
```

**返回**:
```json
{
  "data": [
    {"order_book_id": "510300.XSHG", "symbol": "华泰柏瑞沪深300ETF", ...},
    ...
  ],
  "columns": [...],
  "shape": [800, 7]
}
```

**说明**: ✅ 已修复 — 使用 `all_instruments(type='ETF')`

---

### 8.2 get_etf_hist - 获取ETF历史行情

**描述**: 获取ETF历史行情数据

**命令**:
```bash
node data_source/ricequant/ricequant_data_cli.js get_etf_hist '{"symbol":"510300.XSHG","count":30}'
```

**参数**:
| 参数 | 类型 | 必填 | 默认值 | 说明 |
|------|------|------|--------|------|
| symbol | string | 否 | 510300.XSHG | ETF代码 |
| count | number | 否 | - | 返回天数 |
| start_date | string | 否 | - | 开始日期 |
| end_date | string | 否 | - | 结束日期 |

**返回**:
```json
{
  "data": [
    {"open": 3.5, "close": 3.55, "high": 3.58, "low": 3.48, "volume": 1000000, "total_turnover": 3500000, "date": "2024-01-01"},
    ...
  ],
  "columns": [...],
  "shape": [30, 7]
}
```

---

### 8.3 get_fund_nav - 获取基金净值

**描述**: 获取基金净值数据

**命令**:
```bash
node data_source/ricequant/ricequant_data_cli.js get_fund_nav '{"symbol":"510300.XSHG","count":30}'
```

**参数**:
| 参数 | 类型 | 必填 | 默认值 | 说明 |
|------|------|------|--------|------|
| symbol | string | 否 | 510300.XSHG | 基金代码 |
| count | number | 否 | - | 返回天数 |
| start_date | string | 否 | - | 开始日期 |
| end_date | string | 否 | - | 结束日期 |

**返回**:
```json
{
  "data": [
    {"close": 3.55, "total_turnover": 3500000, "date": "2024-01-01"},
    ...
  ],
  "columns": [...],
  "shape": [30, 3]
}
```

---

### 8.4 get_convert_bond_list - 获取可转债列表

**描述**: 获取可转债列表

**命令**:
```bash
node data_source/ricequant/ricequant_data_cli.js get_convert_bond_list '{}'
```

**返回**:
```json
{
  "data": [
    {"order_book_id": "113009.XSHG", "symbol": "广汽转债", ...},
    ...
  ],
  "columns": [...],
  "shape": [500, 7]
}
```

**说明**: ✅ 已修复 — 使用 `all_instruments(type='ConvertibleBond')`

---

### 8.5 get_convert_bond_hist - 获取可转债历史行情

**描述**: 获取可转债历史行情

**命令**:
```bash
node data_source/ricequant/ricequant_data_cli.js get_convert_bond_hist '{"symbol":"113009.XSHG","count":30}'
```

**参数**:
| 参数 | 类型 | 必填 | 默认值 | 说明 |
|------|------|------|--------|------|
| symbol | string | 否 | 113009.XSHG | 可转债代码 |
| count | number | 否 | - | 返回天数 |
| start_date | string | 否 | - | 开始日期 |
| end_date | string | 否 | - | 结束日期 |

**返回**:
```json
{
  "data": [
    {"open": 100.5, "close": 101.0, "high": 101.5, "low": 100.0, "volume": 50000, "total_turnover": 5050000, "date": "2024-01-01"},
    ...
  ],
  "columns": [...],
  "shape": [30, 7]
}
```

---

### 不支持的基金接口

| 接口 | 返回 |
|------|------|
| get_fund_portfolio | `{"error": "RiceQuant 不支持基金持仓"}` |
| get_lof_list | `{"error": "RiceQuant 不支持LOF列表"}` |

---

## 9. 宏观扩展 (需 rqdatac SDK)

### 9.1 get_cpi_data - 获取CPI数据

**命令**:
```bash
node data_source/ricequant/ricequant_data_cli.js get_cpi_data '{"start_date":"2024-01-01","end_date":"2024-12-31"}'
```

**返回**:
```json
{
  "data": [
    {"date": "2024-01-01", "value": -0.8},
    ...
  ],
  "columns": ["date", "value"],
  "shape": [12, 2]
}
```

**说明**: ⚠️ 依赖 `rqdatac.get_cpi()`

---

### 9.2 get_ppi_data - 获取PPI数据

**命令**:
```bash
node data_source/ricequant/ricequant_data_cli.js get_ppi_data '{"start_date":"2024-01-01","end_date":"2024-12-31"}'
```

**返回**:
```json
{
  "data": [
    {"date": "2024-01-01", "value": -2.5},
    ...
  ],
  "columns": ["date", "value"],
  "shape": [12, 2]
}
```

**说明**: ⚠️ 依赖 `rqdatac.get_ppi()`

---

### 9.3 get_pmi_index - 获取PMI指数

**命令**:
```bash
node data_source/ricequant/ricequant_data_cli.js get_pmi_index '{"start_date":"2024-01-01","end_date":"2024-12-31"}'
```

**返回**:
```json
{
  "data": [
    {"date": "2024-01-01", "value": 49.2},
    ...
  ],
  "columns": ["date", "value"],
  "shape": [12, 2]
}
```

**说明**: ⚠️ 依赖 `rqdatac.get_pmi()`

---

### 9.4 get_m2_supply - 获取M2货币供应量

**命令**:
```bash
node data_source/ricequant/ricequant_data_cli.js get_m2_supply '{"start_date":"2024-01-01","end_date":"2024-12-31"}'
```

**返回**:
```json
{
  "data": [
    {"date": "2024-01-01", "m0": 10.5, "m1": 60.2, "m2": 280.5},
    ...
  ],
  "columns": ["date", "m0", "m1", "m2"],
  "shape": [12, 4]
}
```

**说明**: ⚠️ 依赖 `rqdatac.get_money_supply()`

---

### 9.5 get_gdp - 获取GDP数据

**命令**:
```bash
node data_source/ricequant/ricequant_data_cli.js get_gdp '{"start_date":"2024-01-01","end_date":"2024-12-31"}'
```

**返回**:
```json
{
  "data": [
    {"date": "2024Q1", "value": 296299.0},
    ...
  ],
  "columns": ["date", "value"],
  "shape": [4, 2]
}
```

**说明**: ⚠️ 依赖 `rqdatac.get_gdp()`

---

### 9.6 get_shibor_rate - 获取Shibor利率

**命令**:
```bash
node data_source/ricequant/ricequant_data_cli.js get_shibor_rate '{"start_date":"2024-01-01","end_date":"2024-12-31"}'
```

**返回**:
```json
{
  "data": [
    {"date": "2024-01-01", "shibor_1m": 2.5, "shibor_3m": 2.8},
    ...
  ],
  "columns": ["date", "shibor_1m", "shibor_3m"],
  "shape": [12, 3]
}
```

**说明**: ⚠️ 依赖 `rqdatac.get_interest_rate()`

---

### 不支持的宏观扩展接口

| 接口 | 返回 |
|------|------|
| get_gold_price | `{"error": "RiceQuant 不支持黄金价格"}` |
| get_crude_oil | `{"error": "RiceQuant 不支持原油价格"}` |
| get_social_financing | `{"error": "RiceQuant 不支持社会融资规模"}` |
| get_foreign_trade | `{"error": "RiceQuant 不支持外贸数据"}` |
| get_currency_exchange_rate | `{"error": "RiceQuant 不支持汇率数据"}` |
| get_macro_series | `{"error": "RiceQuant 不支持宏观指标"}` |

---

## 10. 期货

### 10.1 get_futures_list - 获取期货列表

**描述**: 获取期货合约列表

**命令**:
```bash
node data_source/ricequant/ricequant_data_cli.js get_futures_list '{}'
```

**返回**:
```json
{
  "data": [...],
  "columns": [...],
  "shape": [...]
}
```

---

### 10.2 get_futures_daily - 获取期货日线

**描述**: 获取期货日线行情

**命令**:
```bash
node data_source/ricequant/ricequant_data_cli.js get_futures_daily '{"symbol":"IF2401","count":30}'
```

**参数**:
| 参数 | 类型 | 必填 | 默认值 | 说明 |
|------|------|------|--------|------|
| symbol | string | 是 | - | 期货合约代码 |
| count | number | 否 | - | 返回天数 |
| start_date | string | 否 | - | 开始日期 |
| end_date | string | 否 | - | 结束日期 |

**返回**:
```json
{
  "data": [
    {"open": 3850.5, "close": 3865.2, "high": 3870.1, "low": 3845.3, "volume": 120000, "total_turnover": 1500000000, "open_interest": 50000, "settlement": 3860.0, "prev_settlement": 3855.0, "date": "2024-01-01"},
    ...
  ],
  "columns": ["open", "close", "high", "low", "volume", "total_turnover", "open_interest", "settlement", "prev_settlement", "date"],
  "shape": [30, 10]
}
```

---

### 10.3 get_dominant_futures - 获取主力合约

**描述**: 获取主力合约列表

**命令**:
```bash
node data_source/ricequant/ricequant_data_cli.js get_dominant_futures '{"underlying":"IF"}'
```

**参数**:
| 参数 | 类型 | 必填 | 默认值 | 说明 |
|------|------|------|--------|------|
| underlying | string | 否 | IF | 品种代码 |

**返回**:
```json
{
  "data": [...]
}
```

**说明**: ⚠️ 依赖 `rqdatac.dominant_futures`

---

## 11. 期权

### 11.1 get_options_list - 获取期权列表

**描述**: 获取期权合约列表

**命令**:
```bash
node data_source/ricequant/ricequant_data_cli.js get_options_list '{}'
```

**返回**:
```json
{
  "data": [...],
  "columns": [...],
  "shape": [...]
}
```

---

### 11.2 get_options_daily - 获取期权日线

**描述**: 获取期权日线行情

**命令**:
```bash
node data_source/ricequant/ricequant_data_cli.js get_options_daily '{"symbol":"10001234","start_date":"2024-01-01","end_date":"2024-01-10"}'
```

**参数**:
| 参数 | 类型 | 必填 | 默认值 | 说明 |
|------|------|------|--------|------|
| symbol | string | 是 | - | 期权合约代码 |
| start_date | string | 否 | - | 开始日期 |
| end_date | string | 否 | - | 结束日期 |

**返回**:
```json
{
  "data": [
    {"open": 0.05, "close": 0.06, "high": 0.07, "low": 0.04, "volume": 10000, "total_turnover": 500000, "open_interest": 5000, "settlement": 0.055, "prev_settlement": 0.052, "date": "2024-01-01"},
    ...
  ],
  "columns": ["open", "close", "high", "low", "volume", "total_turnover", "open_interest", "settlement", "prev_settlement", "date"],
  "shape": [10, 10]
}
```

---

## 12. 公司事件 (不支持)

| 接口 | 返回 |
|------|------|
| get_equity_pledge | `{"error": "RiceQuant 不支持股权质押"}` |
| get_restricted_release | `{"error": "RiceQuant 不支持限售解禁"}` |
| get_goodwill_data | `{"error": "RiceQuant 不支持商誉数据"}` |
| get_repurchase_data | `{"error": "RiceQuant 不支持回购数据"}` |
| get_performance_forecast | `{"error": "RiceQuant 不支持业绩预告"}` |
| get_performance_express | `{"error": "RiceQuant 不支持业绩快报"}` |
| get_institutional_research | `{"error": "RiceQuant 不支持机构调研"}` |

---

## 13. 板块与概念

### 13.1 get_st_stocks - 获取ST股票列表

**描述**: 获取ST股票列表

**命令**:
```bash
node data_source/ricequant/ricequant_data_cli.js get_st_stocks '{}'
```

**返回**:
```json
{
  "data": ["000001.XSHE", "000002.XSHE", ...],
  "count": 150
}
```

**说明**: ✅ 已修复 — 使用 `all_instruments(type='Stock')` + `rqdatac.is_st_stock()` 或名称正则匹配

---

### 不支持的板块与概念接口

| 接口 | 返回 |
|------|------|
| get_concept_list | `{"error": "RiceQuant 不支持概念板块"}` |
| get_concept_constituents | `{"error": "RiceQuant 不支持概念板块成分股"}` |
| get_name_history | `{"error": "RiceQuant 不支持股票更名历史"}` |

---

## 14. 股东深度 (不支持)

| 接口 | 返回 |
|------|------|
| get_top_shareholders | `{"error": "RiceQuant 不支持前十大股东"}` |
| get_top10_float_shareholders | `{"error": "RiceQuant 不支持前十大流通股东"}` |
| get_institution_holdings | `{"error": "RiceQuant 不支持机构持仓"}` |
| get_shareholder_changes | `{"error": "RiceQuant 不支持股东增减持"}` |

---

## 附录: 股票代码规则

RiceQuant 使用以下股票代码格式:
- 上海证券交易所: `6xxxxx.XSHG`
- 深圳证券交易所: `0xxxxx.XSHE` 或 `3xxxxx.XSHE`

CLI 会自动转换不带后缀的代码:
- 以 `6` 开头 → `.XSHG`
- 以 `0` 或 `3` 开头 → `.XSHE`

---

## 附录: 字段说明

### 行情数据字段
| 字段 | 说明 |
|------|------|
| open | 开盘价 |
| close | 收盘价 |
| high | 最高价 |
| low | 最低价 |
| volume | 成交量 |
| total_turnover | 成交额 |
| date | 日期 |

### 估值数据字段
| 字段 | 说明 |
|------|------|
| pe_ratio | 市盈率 |
| pb_ratio | 市净率 |
| ps_ratio | 市销率 |
| pcf_ratio | 市现率 |
| market_cap | 总市值 |
| circulating_market_cap | 流通市值 |

### 财务指标字段
| 字段 | 说明 |
|------|------|
| roe | 净资产收益率 |
| roa | 总资产收益率 |
| gross_profit_margin | 毛利率 |
| net_profit_margin | 净利率 |
| debt_to_asset | 资产负债率 |
| current_ratio | 流动比率 |
| quick_ratio | 速动比率 |
| asset_turnover | 总资产周转率 |
| inventory_turnover | 存货周转率 |
| receivables_turnover | 应收账款周转率 |
