# BigQuant DAI 数据接口完整参考

> 对应 BigQuant 官方数据平台 `https://bigquant.com/data`

## 快速开始

```bash
node bigquant_data_cli.js --function get_stock_daily --params '{"symbol":"000001.SZ","count":5}'
```

统一返回格式：`{data:[],columns:[],shape:[n,m]}`

## 股票行情

| 方法 | 表名 | 权限 |
|------|------|------|
| get_stock_daily | cn_stock_bar1d | 免费 |
| get_stock_daily_batch | cn_stock_bar1d | 免费 |
| get_stock_real_bar1d | cn_stock_real_bar1d | 免费 |
| get_stock_minute | cn_stock_bar1m/5m | 标准版 |
| get_stock_bar1m | cn_stock_bar1m | 标准版 |
| get_stock_weekly | cn_stock_bar1d (resample W-FRI) | 免费 |
| get_stock_monthly | cn_stock_bar1d (resample ME) | 免费 |

## 股票估值

| 方法 | 表名 | 权限 |
|------|------|------|
| get_valuation | cn_stock_valuation | 免费 |
| get_index_valuation | cn_stock_valuation | 免费 |
| get_valuation_batch | cn_stock_valuation | 免费 |
| get_market_cap_ranking | cn_stock_valuation | 免费 |
| get_pe_ranking | cn_stock_valuation | 免费 |
| get_pb_ranking | cn_stock_valuation | 免费 |
| get_turnover_ranking | cn_stock_bar1d | 免费 |

## 指数数据

| 方法 | 表名 | 权限 |
|------|------|------|
| get_index_daily | cn_index_bar1d | 免费 |
| get_index_components | cn_index_components | 免费 |
| get_index_weights | cn_index_weights | 标准版 |
| get_index_list | cn_index_instruments | 免费 |

## 财务数据

| 方法 | 表名 | 权限 |
|------|------|------|
| get_financial | 多表路由 | 免费 |
| get_income_sheet | cn_stock_income_statement | 免费 |
| get_balance_sheet | cn_stock_balance_sheet | 免费 |
| get_cash_flow_sheet | cn_stock_cash_flow | 免费 |
| get_finance_indicators | cn_stock_financial_indicator | 需权限 |
| get_dividend | cn_stock_dividend | 免费 |

## 市场与排名

| 方法 | 表名 | 权限 |
|------|------|------|
| get_market_spot | cn_stock_bar1d | 免费 |
| get_money_flow | cn_stock_moneyflow | 标准版 |
| get_limit_up_pool | cn_stock_bar1d | 免费 |
| get_limit_down_pool | cn_stock_bar1d | 免费 |
| get_limit_up_stats | cn_stock_bar1d | 免费 |
| get_limit_down_stats | cn_stock_bar1d | 免费 |
| get_daily_market_summary | cn_stock_bar1d | 免费 |
| get_margin_trading | cn_stock_margin | 需权限 |

## 概念与行业

| 方法 | 表名 | 权限 |
|------|------|------|
| get_concept_list | cn_stock_concept | 免费 |
| get_concept_constituents | cn_stock_concept | 需权限 |
| get_industry_list | cn_stock_industry | 免费 |
| get_industry_classification | cn_stock_industry | 免费 |
| get_industry_components | cn_stock_industry | 标准版 |
| get_stock_industry | cn_stock_industry | 免费 |

## 公司行为 (NEW)

| 方法 | 表名 | 权限 |
|------|------|------|
| get_stock_status | cn_stock_status | 需权限 |
| get_stock_announcement | cn_stock_announcement | 需权限 |
| get_stock_rights_issue | cn_stock_rights_issue | 需权限 |
| get_stock_split | cn_stock_split | 需权限 |
| get_stock_repurchase | cn_stock_repurchase | 需权限 |
| get_suspend_data | cn_stock_suspend | 免费 |
| get_st_stocks | cn_stock_instruments | 免费 |
| get_stock_st_mark | cn_stock_st | 免费 |
| get_shareholder_data | cn_stock_holder | 需权限 |

## ETF / 可转债

| 方法 | 表名 | 权限 |
|------|------|------|
| get_etf_list | cn_stock_instruments | 免费 |
| get_etf_hist | cn_stock_bar1d | 免费 |
| get_convert_bond_list | cn_stock_instruments | 免费 |
| get_convert_bond_hist | cn_stock_bar1d | 免费 |

## 基金数据

| 方法 | 表名 | 权限 |
|------|------|------|
| get_fund_list | cn_fund_instruments | 免费 |
| get_fund_daily | cn_fund_bar1d | 免费 |

## 期货数据

| 方法 | 表名 | 权限 |
|------|------|------|
| get_future_list | cn_future_instruments | 免费 |
| get_future_daily | cn_future_bar1d | 免费 |

## 期权数据

| 方法 | 表名 | 权限 |
|------|------|------|
| get_option_daily | cn_option_bar1d | 免费 |

## 债券数据 (NEW)

| 方法 | 表名 | 权限 |
|------|------|------|
| get_bond_daily | cn_bond_bar1d | 需权限 |

## 宏观数据 (NEW)

| 方法 | 表名 | 权限 |
|------|------|------|
| get_macro_data | 多表路由 | 需旗舰版 |
| get_macro_national_economy | cn_macro_national_economy | 需旗舰版 |
| get_macro_cpi | cn_macro_cpi | 需旗舰版 |
| get_macro_ppi | cn_macro_ppi | 需旗舰版 |
| get_macro_pmi | cn_macro_pmi | 需旗舰版 |

## 跨境数据 (NEW)

| 方法 | 表名 | 权限 |
|------|------|------|
| get_hk_stock_daily | hk_stock_bar1d | 需权限 |
| get_us_stock_daily | us_stock_bar1d | 需权限 |

## 探测接口

| 方法 | 说明 |
|------|------|
| probe_tables | 探测所有已知表的可访问性和字段 |
| probe_instruments | 探测各类 instruments 表结构 |

## 通用参数说明

- 日期格式：`YYYY-MM-DD`
- 股票代码后缀：`.SZ`（深圳）、`.SH`（上海）
- 默认返回条数：日线 30 条，分钟 100 条，排名 20 条
- 大表（instruments / financial）查询必须带 `filters={"date":[...]}`
- 市值单位：元

## 权限说明

| 权限级别 | 说明 | 典型数据 |
|----------|------|----------|
| 免费 | 注册即可使用 | 日线、估值、基础信息、财务、停牌、涨跌停 |
| 标准版 | 需订阅 | 分钟线、指数成分/权重、资金流向、行业成分 |
| 旗舰版 | 需高级订阅 | 宏观数据、另类数据、期权、债券 |
