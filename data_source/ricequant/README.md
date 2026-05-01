# RiceQuant 数据接口

RiceQuant 数据获取的统一接口实现，支持通过 JS CLI 调用 RiceQuant Notebook 执行各种数据获取函数。

## 目录结构

```
data_source/
├── ricequant_data_executor.py  # Python 执行器（在 RiceQuant Notebook 中运行）
├── ricequant_data_cli.js       # CLI 脚本（本地运行，调用 Notebook）
├── test_ricequant_data.py      # 测试脚本
└── README.md                   # 本文件
```

## 使用方法

### 自动登录

系统会自动管理 RiceQuant 登录会话:
1. 读取 `RICEQUANT_SESSION_FILE`（默认 `data/session.json`）
2. 如果 Session 有效（7天内），直接复用
3. 如果 Session 过期，自动调用 Playwright 登录并获取 cookies
4. 然后调用 `run_skills`（通过 Notebook API 执行 Python 代码）

```bash
# 设置环境变量
export RICEQUANT_NOTEBOOK_URL="https://www.ricequant.com/research/user/user_497381"
export RICEQUANT_SESSION_FILE="./session.json"

# 调用接口（自动登录）
node ricequant_data_cli.js get_stock_daily '{"symbol":"000001.XSHE","count":30}'
```

### Python 执行器模式（直接在 RiceQuant Notebook 中运行）

```python
from ricequant_data_executor import main, FUNCTION_MAP

result = main(
    function="get_stock_daily",
    symbol="000001.XSHE",
    count=30
)
print(result)
```

### JS CLI 模式（本地运行，调用远程 Notebook）

```bash
node ricequant_data_cli.js get_stock_daily '{"symbol":"000001.XSHE","count":30}'
node ricequant_data_cli.js get_index_components '{"index_symbol":"000300.XSHG"}'
node ricequant_data_cli.js get_trading_calendar '{"count":10}'
```

## 支持的接口列表

### 已实现（使用 RiceQuant 内置 API + rqdatac SDK）

| 类别 | 函数名 | 说明 | 状态 |
|------|--------|------|------|
| 行情 | `get_stock_daily` | 单只股票日线 (OHLCV) | ✓ 已修复(使用 total_turnover) |
| 行情 | `get_stock_daily_batch` | 批量股票日线 | ✓ |
| 行情 | `get_stock_minute` | 分钟级行情 (1m/5m/15m/30m/60m) | ✓ |
| 行情 | `get_call_auction` | 集合竞价 | ✗ 不支持 |
| 估值 | `get_valuation` | PE/PB/PS/PCF/市值 | ✓ |
| 估值 | `get_valuation_batch` | 批量估值 | ✓ |
| 估值 | `get_index_valuation` | 指数估值 (PE/PB) | ⚠ rqdatac |
| 财务 | `get_financial` | 财务报表 | ✓ (使用 rqdatac) |
| 财务 | `get_finance_indicators` | 财务指标 | ✓ (使用 rqdatac) |
| 财务 | `get_dividend` | 分红送转 | ⚠ rqdatac |
| 指数 | `get_index_daily` | 指数日线 | ✓ 已修复(使用 total_turnover) |
| 指数 | `get_index_components` | 指数成分股 | ✓ |
| 指数 | `get_index_weights` | 指数权重 | ⚠ rqdatac |
| 指数 | `get_industry_list` | 行业列表 | ⚠ rqdatac |
| 指数 | `get_industry_classification` | 行业分类 | ⚠ rqdatac |
| 指数 | `get_stock_industry` | 个股行业 | ⚠ rqdatac |
| 宏观 | `get_bond_yield` | 国债收益率曲线 | ✓ (内置 get_yield_curve) |
| 宏观 | `get_market_spot` | 市场快照 | ✓ 已修复 |
| 宏观 | `get_cpi_data` | CPI | ⚠ rqdatac |
| 宏观 | `get_ppi_data` | PPI | ⚠ rqdatac |
| 宏观 | `get_pmi_index` | PMI | ⚠ rqdatac |
| 宏观 | `get_m2_supply` | M2供应量 | ⚠ rqdatac |
| 宏观 | `get_gdp` | GDP | ⚠ rqdatac |
| 宏观 | `get_shibor_rate` | Shibor利率 | ⚠ rqdatac |
| 宏观 | `get_macro_indicator` | 通用宏观查询 | ⚠ rqdatac |
| 辅助 | `get_trading_calendar` | 交易日历 | ✓ |
| 辅助 | `get_trade_days` | 交易日列表 | ✓ |
| 辅助 | `get_all_securities` | 证券列表 | ✓ 已修复 |
| 辅助 | `get_stock_info` | 股票基本信息 | ✓ 已修复 |
| 事件 | `get_limit_up_pool` | 涨停股池 | ✓ (通过价格计算) |
| 事件 | `get_limit_down_pool` | 跌停股池 | ✓ (通过价格计算) |
| 事件 | `get_limit_list` | 个股涨跌停历史 | ✓ (通过价格计算) |
| 板块 | `get_st_stocks` | ST股票列表 | ✓ (rqdatac + 名称过滤) |
| 基金 | `get_etf_list` | ETF列表 | ✓ |
| 基金 | `get_etf_hist` | ETF历史行情 | ✓ |
| 基金 | `get_fund_nav` | 基金净值 | ✓ |
| 基金 | `get_convert_bond_list` | 可转债列表 | ✓ |
| 基金 | `get_convert_bond_hist` | 可转债历史行情 | ✓ |
| 期货 | `get_futures_list` | 期货合约列表 | ✓ |
| 期货 | `get_futures_daily` | 期货日线 | ✓ |
| 期货 | `get_dominant_futures` | 主力合约 | ⚠ rqdatac |
| 期权 | `get_options_list` | 期权合约列表 | ✓ |
| 期权 | `get_options_daily` | 期权日线 | ✓ |

> ✓ = 使用内置API可用; ⚠ = 需要 rqdatac SDK 支持; ✗ = RiceQuant 不支持

### 不支持的接口

RiceQuant 平台不支持以下接口:
- 龙虎榜 (`get_dragon_tiger_list`, `get_dragon_tiger_summary`)
- 资金流向 (`get_money_flow`)
- 北向资金 (`get_north_money`, `get_north_money_holdings`)
- 融资融券 (`get_margin_trading`)
- 大宗交易 (`get_block_deal`, `get_block_deal_summary`)
- 股权质押 (`get_equity_pledge`)
- 限售解禁 (`get_restricted_release`)
- 商誉数据 (`get_goodwill_data`)
- 回购数据 (`get_repurchase_data`)
- 机构调研 (`get_institutional_research`)
- 概念板块 (`get_concept_list`, `get_concept_constituents`)
- 股票更名 (`get_name_history`)
- 基金持仓 (`get_fund_portfolio`)
- LOF列表 (`get_lof_list`)
- AH股溢价 (`get_ah_premium`)
- 分析师预测 (`get_analyst_forecast`)
- 股东数据 (`get_shareholder_data`, `get_top_shareholders`, `get_top10_float_shareholders`, `get_institution_holdings`, `get_shareholder_changes`)
- 黄金/原油 (`get_gold_price`, `get_crude_oil`)
- 社会融资/外贸/汇率
- 涨跌停统计 (`get_limit_stats`)
- 业绩预告/快报 (`get_performance_forecast`, `get_performance_express`)

## 架构说明

```
                    ┌─────────────────────────────────┐
                    │      JS CLI (本地)              │
                    │  ricequant_data_cli.js          │
                    │  (自动登录 → run_skills)        │
                    └─────────────┬───────────────────┘
                                  │ 调用 Notebook API
                                  ▼
                    ┌─────────────────────────────────┐
                    │   RiceQuant Notebook (远程)     │
                    │                                 │
                    │  ┌─────────────────────────────┐│
                    │  │ ricequant_data_executor.py  ││
                    │  │ (在 Notebook cell 中执行)   ││
                    │  │                             ││
                    │  │  - 内置API: get_price,      ││
                    │  │    history_bars,            ││
                    │  │    all_instruments,         ││
                    │  │    get_factor,              ││
                    │  │    get_fundamentals,        ││
                    │  │    index_components,        ││
                    │  │    get_yield_curve          ││
                    │  │                             ││
                    │  │  - rqdatac SDK:             ││
                    │  │    get_cpi, get_ppi,        ││
                    │  │    get_gdp, get_pmi,        ││
                    │  │    get_industry, etc.       ││
                    │  └─────────────────────────────┘│
                    └─────────────────────────────────┘
```

## 数据差异说明

RiceQuant 与 JoinQuant 的 API 存在以下关键差异:

| 差异项 | RiceQuant | JoinQuant |
|--------|-----------|-----------|
| 成交额字段 | `total_turnover` | `amount` / `money` |
| 证券列表 | `all_instruments(type=...)` | `get_all_securities([...])` |
| 估值因子 | `get_factor()` | `get_fundamentals()` + `valuation` 表 |
| 财务数据 | `get_fundamentals(query(...))` | `get_fundamentals(query(...))` |
| 分钟数据 | 支持 1m/5m/15m/30m/60m | 支持所有频率 |
| 复权参数 | `fq="pre"/"post"/"none"` | `fq="pre"/"post"/None` |

## 测试

在 RiceQuant Notebook 环境中运行:

```bash
node run-strategy.js --strategy data_source/test_ricequant_data.py --create-new
```
