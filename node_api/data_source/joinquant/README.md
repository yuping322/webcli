# JoinQuant Data Source

JoinQuant 数据源，通过 Notebook 远程执行获取各类金融数据。支持 **70+ 个数据接口**，覆盖行情、估值、财务、指数、行业、资金流向、龙虎榜、融资融券、沪深港通、概念板块、基金、可转债、因子、公司事件等。

## 目录结构

```
node_api/data_source/joinquant/
├── run-skill.js                   # run_skills 入口（自动登陆）
├── joinquant_data_cli.js           # CLI 脚本
├── joinquant_data_executor.py      # 执行器（Notebook 端运行，包含全部 API）
├── test_joinquant_data.py          # 综合测试脚本
├── test_quick_api.py               # 快速测试
├── test_mini.py                    # 极简测试
└── README.md
```

## 快速开始

### 自动登陆 + 数据获取（推荐）

```bash
# 列出所有方法
node node_api/data_source/joinquant/run-skill.js list-methods

# 获取数据（自动登陆）
node node_api/data_source/joinquant/run-skill.js fetch-data --function get_stock_daily --params '{"symbol":"000001.XSHE","count":5}'

# 测试连接
node node_api/data_source/joinquant/run-skill.js test
```

### 通过 CLI 直接调用

```bash
# 列出方法
JOINQUANT_SESSION_FILE=/path/to/session.json \
node node_api/data_source/joinquant/joinquant_data_cli.js --list

# 获取数据
JOINQUANT_SESSION_FILE=/path/to/session.json \
node node_api/data_source/joinquant/joinquant_data_cli.js --function get_stock_daily --params '{"symbol":"000001.XSHE","count":5}'
```

### 运行测试

```bash
node run-strategy.js --strategy node_api/data_source/joinquant/test_joinquant_data.py --timeout-ms 300000
```

## 方法列表（70+）

### 行情数据
| 方法 | 说明 |
|------|------|
| get_stock_daily | 获取股票日线行情 |
| get_stock_daily_batch | 批量获取股票日线 |
| get_stock_minute | 获取分钟行情 |
| get_call_auction | 获取集合竞价 |
| get_ticks | 获取Tick数据 |

### 估值数据
| 方法 | 说明 |
|------|------|
| get_valuation | 获取股票估值(PE/PB/PS等) |
| get_index_valuation | 获取指数估值 |

### 财务数据
| 方法 | 说明 |
|------|------|
| get_financial | 获取财务报表 |
| get_finance_indicators | 获取财务指标 |
| get_dividend | 获取分红送转 |

### 指数与行业
| 方法 | 说明 |
|------|------|
| get_index_daily | 获取指数日线 |
| get_index_components | 获取指数成分股 |
| get_index_list | 获取指数列表 |
| get_industry_daily | 获取行业指数行情 |
| get_industry_list | 获取行业分类列表 |
| get_industry_classification | 获取股票行业分类 |
| get_industry_stocks | 获取行业成分股 |

### 宏观与情绪
| 方法 | 说明 |
|------|------|
| get_market_spot | 全市场行情快照 |
| get_money_flow | 资金流向 |
| get_money_flow_pro | 资金流向(新版) |
| get_shareholder_data | 股东人数 |

### 辅助数据
| 方法 | 说明 |
|------|------|
| get_trading_calendar | 交易日历 |
| get_stock_info | 股票基本信息 |
| get_security_info | 证券详细信息 |
| get_extras | ST信息等 |
| get_all_trade_days | 所有交易日 |

### 交易事件
| 方法 | 说明 |
|------|------|
| get_dragon_tiger_list | 龙虎榜明细 |
| get_dragon_tiger_summary | 龙虎榜汇总 |
| get_limit_up_pool | 涨停股池 |
| get_limit_down_pool | 跌停股池 |
| get_limit_stats | 涨跌停统计 |
| get_restricted_release | 限售解禁 |
| get_restricted_release_detail | 限售解禁明细 |

### 融资融券
| 方法 | 说明 |
|------|------|
| get_margin_trading | 融资融券汇总 |
| get_mtss | 个股融资融券 |
| get_margincash_stocks | 融资标的列表 |
| get_marginsec_stocks | 融券标的列表 |

### AH股与沪深港通
| 方法 | 说明 |
|------|------|
| get_ah_premium | AH股溢价率 |
| get_north_money | 北向资金数据 |
| get_north_money_holdings | 北向资金持股 |
| get_north_top_active | 北向活跃股 |
| get_hk_hold_calendar | 港股通日历 |

### 板块与概念
| 方法 | 说明 |
|------|------|
| get_concept_list | 概念板块列表 |
| get_concept_constituents | 概念板块成分股 |
| get_concept | 股票所属概念 |
| get_stock_industry | 个股行业信息 |
| get_st_stocks | ST股票列表 |
| get_status_change | 上市公司状态变动 |

### 基金与可转债
| 方法 | 说明 |
|------|------|
| get_etf_list | ETF列表 |
| get_etf_hist | ETF历史行情 |
| get_lof_list | LOF列表 |
| get_fund_list | 基金列表 |
| get_fund_nav | 基金净值 |
| get_fund_portfolio | 基金资产组合 |
| get_fund_portfolio_stock | 基金持仓股票 |
| get_convert_bond_list | 可转债列表 |
| get_convert_bond_hist | 可转债历史行情 |

### 因子数据
| 方法 | 说明 |
|------|------|
| get_all_factors | 所有因子 |
| get_factor_kanban_values | 因子看板 |

### 公司事件
| 方法 | 说明 |
|------|------|
| get_performance_forecast | 业绩预告 |
| get_performance_express | 业绩快报 |
| get_equity_pledge | 股权质押 |
| get_name_history | 名称变更 |
| get_top_shareholders | 前十大股东 |
| get_top10_float_shareholders | 前十大流通股东 |
| get_shareholder_changes | 股东增减持 |
| get_block_deal | 大宗交易 |
| get_capital_change | 股本变动 |
| get_employee_info | 员工信息 |

### 其他
| 方法 | 说明 |
|------|------|
| get_all_securities | 证券列表 |
| get_trade_days | 交易日列表 |
| get_current_data | 当前行情 |

## 返回格式

- **DataFrame**: 自动识别 shape 和数据
- **List/Dict**: JSON 序列化后返回
- **标记格式**: `__RESULT_TYPE__`, `__RESULT_SHAPE__`, `__RESULT_DATA__` 用于 CLI 解析

## 注意事项

1. 首次使用通过 `ensureJoinQuantSession` 自动登陆或 `capture-joinquant-session.js` 抓取 session
2. Session 有效期约 1 天，过期后自动重新登陆
3. 融资融券、沪深港通、大宗交易等 API 需要聚宽机构账号权限
4. 部分公司事件数据（业绩预告、股权质押等）通过 `finance.run_query()` 查询
5. 宏观数据接口为占位实现，后续可扩展
