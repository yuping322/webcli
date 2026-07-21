# BigQuant 数据源

BigQuant 数据源，通过 Notebook 远程执行获取各类金融数据。支持 **60+ 个数据接口**，覆盖行情、估值、财务、指数、行业、资金流向、涨跌停、融资融券、概念板块、公司行为、ETF、可转债、基金、期货、期权、债券、宏观、港股、美股等。

## 目录结构

```
node_api/data_source/bigquant/
├── run-skill.js                   # 统一入口（自动登录）
├── bigquant_data_cli.js           # CLI 脚本（薄 CLI）
├── bigquant_data_executor.py      # 执行器（Notebook 端运行，包含全部 API）
├── test_bigquant_data.py          # 测试脚本
├── API_REFERENCE.md               # 完整 API 参考（官方风格）
└── README.md                      # 本文件
```

## 快速开始

### 自动登录 + 数据获取（推荐）

```bash
# 列出所有方法
node node_api/data_source/bigquant/run-skill.js list-methods

# 获取数据（自动登录）
node node_api/data_source/bigquant/run-skill.js fetch-data --function get_stock_daily --params '{"symbol":"000001.SZ","count":5}'

# 测试连接
node node_api/data_source/bigquant/run-skill.js test
```

### 通过 CLI 直接调用

```bash
# 列出方法
BIGQUANT_SESSION_FILE=/path/to/session.json \
node node_api/data_source/bigquant/bigquant_data_cli.js --list

# 获取数据
BIGQUANT_SESSION_FILE=/path/to/session.json \
node node_api/data_source/bigquant/bigquant_data_cli.js --function get_stock_daily --params '{"symbol":"000001.SZ","count":5}'
```

### 运行测试

```bash
# 在 BigQuant Notebook 中运行测试
python node_api/data_source/bigquant/test_bigquant_data.py

# 运行特定测试
python node_api/data_source/bigquant/test_bigquant_data.py test_stock_daily
```

## 方法列表（40+）

### 行情数据
| 方法 | 说明 |
|------|------|
| get_stock_daily | 获取股票日线行情 |
| get_stock_daily_batch | 批量获取股票日线 |
| get_stock_minute | 获取分钟行情 |

### 估值数据
| 方法 | 说明 |
|------|------|
| get_valuation | 获取股票估值 |
| get_index_valuation | 获取指数估值 |
| get_valuation_batch | 批量获取估值数据 |

### 指数数据
| 方法 | 说明 |
|------|------|
| get_index_daily | 获取指数日线 |
| get_index_components | 获取指数成分股 |
| get_index_list | 获取指数列表 |

### 财务数据
| 方法 | 说明 |
|------|------|
| get_financial | 获取财务报表 |
| get_finance_indicators | 获取财务指标 |
| get_dividend | 获取分红送转 |

### 市场数据
| 方法 | 说明 |
|------|------|
| get_market_spot | 获取全市场行情快照 |
| get_money_flow | 获取资金流向 |
| get_shareholder_data | 获取股东数据 |
| get_suspend_data | 获取停牌数据 |

### 涨跌停数据
| 方法 | 说明 |
|------|------|
| get_limit_up_pool | 获取涨停股池 |
| get_limit_down_pool | 获取跌停股池 |
| get_limit_up_stats | 获取涨停统计 |
| get_limit_down_stats | 获取跌停统计 |
| get_daily_market_summary | 获取每日市场汇总 |

### 排名数据
| 方法 | 说明 |
|------|------|
| get_market_cap_ranking | 获取市值排名 |
| get_pe_ranking | 获取PE排名 |
| get_pb_ranking | 获取PB排名 |
| get_turnover_ranking | 获取换手率排名 |

### 其他
| 方法 | 说明 |
|------|------|
| get_trading_calendar | 获取交易日历 |
| get_stock_info | 获取股票基本信息 |
| get_all_securities | 获取证券列表 |
| get_stock_list | 分页获取股票列表 |
| get_industry_list | 获取行业分类列表 |
| get_margin_trading | 获取融资融券数据 |
| get_concept_list | 获取概念板块列表 |
| get_concept_constituents | 获取概念板块成分股 |
| get_st_stocks | 获取ST股票列表 |
| get_etf_list | 获取ETF列表 |
| get_etf_hist | 获取ETF历史行情 |
| get_convert_bond_list | 获取可转债列表 |
| get_convert_bond_hist | 获取可转债历史行情 |
| get_macro_data | 获取宏观数据 |
| get_fund_list | 获取基金列表 |
| get_fund_daily | 获取基金日线行情 |
| get_future_list | 获取期货列表 |
| get_future_daily | 获取期货日线行情 |
| get_option_daily | 获取期权日线行情 |
| probe_tables | 探测数据表 |
| probe_instruments | 探测instruments表 |

## 环境变量

- `BIGQUANT_SESSION_FILE` - Session 文件路径（默认：`node_api/bigquant_strategy/data/session.json`）

## 数据格式

所有接口返回统一的 JSON 格式：

```json
{
  "data": [...],
  "columns": [...],
  "shape": [rows, cols]
}
```

对于列表数据：
```json
{
  "data": [...],
  "count": N
}
```

错误情况：
```json
{
  "error": "错误信息",
  "function": "方法名"
}
```
