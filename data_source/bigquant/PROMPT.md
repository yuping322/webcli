# BigQuant 数据接口全面提示词

## 数据表速查

| 数据类别 | 表名 | 接口方法 |
|----------|------|----------|
| A股后复权日线 | cn_stock_bar1d | get_stock_daily |
| A股未复权日线 | cn_stock_real_bar1d | get_stock_real_bar1d |
| A股1分钟线 | cn_stock_bar1m | get_stock_bar1m |
| A股5分钟线 | cn_stock_bar5m | get_stock_minute (回退) |
| A股周线 | cn_stock_bar1d (resample W-FRI) | get_stock_weekly |
| A股月线 | cn_stock_bar1d (resample ME) | get_stock_monthly |
| 股票估值 | cn_stock_valuation | get_valuation |
| 指数日线 | cn_index_bar1d | get_index_daily |
| 指数成分股 | cn_index_components | get_index_components |
| 指数权重 | cn_index_weights | get_index_weights |
| 利润表 | cn_stock_income_statement | get_income_sheet |
| 资产负债表 | cn_stock_balance_sheet | get_balance_sheet |
| 现金流量表 | cn_stock_cash_flow | get_cash_flow_sheet |
| 财务指标 | cn_stock_financial_indicator | get_finance_indicators |
| 分红送转 | cn_stock_dividend | get_dividend |
| 股票状态 | cn_stock_status | get_stock_status |
| 公告 | cn_stock_announcement | get_stock_announcement |
| 配股 | cn_stock_rights_issue | get_stock_rights_issue |
| 拆股 | cn_stock_split | get_stock_split |
| 回购 | cn_stock_repurchase | get_stock_repurchase |
| 停牌 | cn_stock_suspend | get_suspend_data |
| ST标记 | cn_stock_st | get_stock_st_mark |
| 概念板块 | cn_stock_concept | get_concept_list |
| 行业分类 | cn_stock_industry | get_industry_list |
| 资金流向 | cn_stock_moneyflow | get_money_flow |
| 融资融券 | cn_stock_margin | get_margin_trading |
| 基金日线 | cn_fund_bar1d | get_fund_daily |
| 期货日线 | cn_future_bar1d | get_future_daily |
| 期权日线 | cn_option_bar1d | get_option_daily |
| 债券日线 | cn_bond_bar1d | get_bond_daily |
| 港股日线 | hk_stock_bar1d | get_hk_stock_daily |
| 美股日线 | us_stock_bar1d | get_us_stock_daily |
| GDP | cn_macro_national_economy | get_macro_national_economy |
| CPI | cn_macro_cpi | get_macro_cpi |
| PPI | cn_macro_ppi | get_macro_ppi |
| PMI | cn_macro_pmi | get_macro_pmi |

## 接口选择决策树

1. 需要日线行情？→ get_stock_daily / get_stock_real_bar1d
2. 需要分钟线？→ get_stock_bar1m（需权限）
3. 需要估值/排名？→ get_valuation / get_pe_ranking / get_pb_ranking
4. 需要财务数据？→ get_income_sheet / get_balance_sheet / get_cash_flow_sheet
5. 需要指数相关？→ get_index_daily / get_index_components / get_index_weights
6. 需要跨境数据？→ get_hk_stock_daily / get_us_stock_daily
7. 不确定表名？→ probe_tables

## 代码生成模板

```python
import dai
# 日线
df = dai.query("SELECT * FROM cn_stock_bar1d WHERE instrument='000001.SZ' AND date>='2024-01-01' ORDER BY date DESC LIMIT 10").df()
# 估值
df = dai.query("SELECT * FROM cn_stock_valuation WHERE instrument='000001.SZ' ORDER BY date DESC LIMIT 10").df()
```

## 常见错误处理

- `表不存在` → 该表需付费权限，接口会返回 note 说明
- `filters required` → 大表查询必须加 filters={"date":[...]}
- `超时` → 减少 count 或缩小日期范围
- `无数据` → 检查日期是否为交易日

## 跨平台迁移对照

| 功能 | JoinQuant | BigQuant |
|------|-----------|----------|
| 日线 | get_price | get_stock_daily |
| 分钟线 | get_price(1m) | get_stock_bar1m |
| 估值 | get_valuation | get_valuation |
| 财务 | get_fundamentals | get_income_sheet / get_balance_sheet |
| 指数成分 | get_index_stocks | get_index_components |
| 宏观 | macro | get_macro_cpi / get_macro_gdp |
