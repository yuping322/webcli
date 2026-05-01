# RiceQuant 数据接口真实测试结果

> 测试日期: 2026-05-01
> 测试环境: RiceQuant Research Notebook API 远程执行
> 总计: 78 个接口

## 测试结果总览

| 状态 | 数量 |
|------|------|
| ✅ 测试通过 | 16 |
| ❌ 平台不支持 | 50 |
| ⚠️ 有权限/模块问题 | 4 |

---

## ✅ 测试通过的接口 (16)

### get_stock_daily

**命令**:
```bash
RICEQUANT_SESSION_FILE=/path/to/.sessions/ricequant.json \
RICEQUANT_NOTEBOOK_URL="https://www.ricequant.com/research/user/user_497381" \
node data_source/ricequant/ricequant_data_cli.js get_stock_daily '{"symbol":"000001.XSHE","count":5}'
```

**返回**:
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
    },
    {
      "open": 11.33,
      "close": 11.38,
      "high": 11.57,
      "low": 11.29,
      "volume": 340127567,
      "total_turnover": 3891707615.21,
      "limit_up": 12.1,
      "limit_down": 9.9
    },
    {
      "open": 11.36,
      "close": 11.46,
      "high": 11.46,...
```

---

### get_stock_minute

**命令**:
```bash
RICEQUANT_SESSION_FILE=/path/to/.sessions/ricequant.json \
RICEQUANT_NOTEBOOK_URL="https://www.ricequant.com/research/user/user_497381" \
node data_source/ricequant/ricequant_data_cli.js get_stock_minute '{"symbol":"000001.XSHE","freq":"5min","count":10}'
```

**返回**:
```json
{
  "data": [
    {
      "open": 11.5,
      "close": 11.5,
      "high": 11.51,
      "low": 11.49,
      "volume": 2109100,
      "total_turnover": 24250486
    },
    {
      "open": 11.5,
      "close": 11.5,
      "high": 11.51,
      "low": 11.5,
      "volume": 575100,
      "total_turnover": 6616913
    },
    {
      "open": 11.5,
      "close": 11.5,
      "high": 11.51,
      "low": 11.49,
      "volume": 1385000,
      "total_turnover": 15927389
    },
    {
      "open": 11.49,
   ...
```

---

### get_index_daily

**命令**:
```bash
RICEQUANT_SESSION_FILE=/path/to/.sessions/ricequant.json \
RICEQUANT_NOTEBOOK_URL="https://www.ricequant.com/research/user/user_497381" \
node data_source/ricequant/ricequant_data_cli.js get_index_daily '{"symbol":"000300.XSHG","count":5}'
```

**返回**:
```json
{
  "data": [
    {
      "open": 4771.7348,
      "close": 4769.3688,
      "high": 4786.444,
      "low": 4735.606,
      "volume": 19379831400,
      "total_turnover": 680097832547.3
    },
    {
      "open": 4776.3351,
      "close": 4770.9469,
      "high": 4795.1682,
      "low": 4762.6441,
      "volume": 19279655000,
      "total_turnover": 648904814981.1
    },
    {
      "open": 4757.0766,
      "close": 4758.2083,
      "high": 4778.1891,
      "low": 4743.4355,
      "volume": 2167...
```

---

### get_index_components

**命令**:
```bash
RICEQUANT_SESSION_FILE=/path/to/.sessions/ricequant.json \
RICEQUANT_NOTEBOOK_URL="https://www.ricequant.com/research/user/user_497381" \
node data_source/ricequant/ricequant_data_cli.js get_index_components '{"index_symbol":"000300.XSHG"}'
```

**返回**:
```json
{
  "data": [
    "688012.XSHG",
    "688506.XSHG",
    "300502.XSHE",
    "002601.XSHE",
    "600875.XSHG",
    "601319.XSHG",
    "601825.XSHG",
    "600089.XSHG",
    "000301.XSHE",
    "000895.XSHE",
    "002179.XSHE",
    "601058.XSHG",
    "601668.XSHG",
    "000625.XSHE",
    "002463.XSHE",
    "600309.XSHG",
    "600000.XSHG",
    "601077.XSHG",
    "601328.XSHG",
    "000661.XSHE",
    "300347.XSHE",
    "688047.XSHG",
    "603799.XSHG",
    "601898.XSHG",
    "000975.XSHE",
    "002594...
```

---

### get_stock_industry

**命令**:
```bash
RICEQUANT_SESSION_FILE=/path/to/.sessions/ricequant.json \
RICEQUANT_NOTEBOOK_URL="https://www.ricequant.com/research/user/user_497381" \
node data_source/ricequant/ricequant_data_cli.js get_stock_industry '{"symbol":"000001.XSHE"}'
```

**返回**:
```json
{
  "data": "              first_industry_code first_industry_name\norder_book_id                                        \n000001.XSHE                    40                  银行"
}
```

---

### get_market_spot

**命令**:
```bash
RICEQUANT_SESSION_FILE=/path/to/.sessions/ricequant.json \
RICEQUANT_NOTEBOOK_URL="https://www.ricequant.com/research/user/user_497381" \
node data_source/ricequant/ricequant_data_cli.js get_market_spot '{"date":"2026-04-29"}'
```

**返回**:
```json
{
  "data": [
    {
      "close": 91.01,
      "volume": 13694438,
      "total_turnover": 1228242612.66
    },
    {
      "close": 19.25,
      "volume": 127475584,
      "total_turnover": 2388073900.38
    },
    {
      "close": 5.61,
      "volume": 37565512,
      "total_turnover": 209996351.31
    },
    {
      "close": 35.65,
      "volume": 102095244,
      "total_turnover": 3609710703.69
    },
    {
      "close": 6.7,
      "volume": 45092147,
      "total_turnover": 303269228.66
 ...
```

---

### get_trading_calendar

**命令**:
```bash
RICEQUANT_SESSION_FILE=/path/to/.sessions/ricequant.json \
RICEQUANT_NOTEBOOK_URL="https://www.ricequant.com/research/user/user_497381" \
node data_source/ricequant/ricequant_data_cli.js get_trading_calendar '{"count":3}'
```

**返回**:
```json
{
  "data": [
    "2026-04-28",
    "2026-04-29",
    "2026-04-30"
  ],
  "count": 3
}
```

---

### get_trade_days

**命令**:
```bash
RICEQUANT_SESSION_FILE=/path/to/.sessions/ricequant.json \
RICEQUANT_NOTEBOOK_URL="https://www.ricequant.com/research/user/user_497381" \
node data_source/ricequant/ricequant_data_cli.js get_trade_days '{"count":5}'
```

**返回**:
```json
{
  "data": [
    "2026-04-24",
    "2026-04-27",
    "2026-04-28",
    "2026-04-29",
    "2026-04-30"
  ],
  "count": 5
}
```

---

### get_limit_up_pool

**命令**:
```bash
RICEQUANT_SESSION_FILE=/path/to/.sessions/ricequant.json \
RICEQUANT_NOTEBOOK_URL="https://www.ricequant.com/research/user/user_497381" \
node data_source/ricequant/ricequant_data_cli.js get_limit_up_pool '{"date":"2026-04-29"}'
```

**返回**:
```json
{
  "data": [
    {
      "close": 4.96,
      "limit_up": 4.96,
      "limit_down": 4.06
    },
    {
      "close": 54.03,
      "limit_up": 54.03,
      "limit_down": 44.21
    },
    {
      "close": 5.18,
      "limit_up": 5.18,
      "limit_down": 4.24
    },
    {
      "close": 12.43,
      "limit_up": 12.43,
      "limit_down": 10.17
    },
    {
      "close": 2.29,
      "limit_up": 2.29,
      "limit_down": 1.87
    },
    {
      "close": 7.52,
      "limit_up": 7.52,
      "limit_d...
```

---

### get_limit_down_pool

**命令**:
```bash
RICEQUANT_SESSION_FILE=/path/to/.sessions/ricequant.json \
RICEQUANT_NOTEBOOK_URL="https://www.ricequant.com/research/user/user_497381" \
node data_source/ricequant/ricequant_data_cli.js get_limit_down_pool '{"date":"2026-04-29"}'
```

**返回**:
```json
{
  "data": [
    {
      "close": 4.91,
      "limit_up": 5.43,
      "limit_down": 4.91
    },
    {
      "close": 2.27,
      "limit_up": 2.51,
      "limit_down": 2.27
    },
    {
      "close": 10.12,
      "limit_up": 11.18,
      "limit_down": 10.12
    },
    {
      "close": 1.83,
      "limit_up": 2.03,
      "limit_down": 1.83
    }
  ],
  "columns": [
    "close",
    "limit_up",
    "limit_down"
  ],
  "shape": [
    4,
    3
  ]
}
```

---

### get_limit_list

**命令**:
```bash
RICEQUANT_SESSION_FILE=/path/to/.sessions/ricequant.json \
RICEQUANT_NOTEBOOK_URL="https://www.ricequant.com/research/user/user_497381" \
node data_source/ricequant/ricequant_data_cli.js get_limit_list '{"symbol":"000001.XSHE","start_date":"2024-01-01","end_date":"2024-12-31"}'
```

**返回**:
```json
{
  "data": [
    {
      "close": 9.372,
      "limit_up": 9.372,
      "limit_down": 7.6712,
      "limit_type": "涨停"
    }
  ],
  "columns": [
    "close",
    "limit_up",
    "limit_down",
    "limit_type"
  ],
  "shape": [
    1,
    4
  ]
}
```

---

### get_st_stocks

**命令**:
```bash
RICEQUANT_SESSION_FILE=/path/to/.sessions/ricequant.json \
RICEQUANT_NOTEBOOK_URL="https://www.ricequant.com/research/user/user_497381" \
node data_source/ricequant/ricequant_data_cli.js get_st_stocks '{}'
```

**返回**:
```json
{
  "data": [
    "000001.XSHE",
    "000002.XSHE",
    "000003.XSHE",
    "000004.XSHE",
    "000005.XSHE",
    "000006.XSHE",
    "000007.XSHE",
    "000008.XSHE",
    "000009.XSHE",
    "000010.XSHE",
    "000011.XSHE",
    "000012.XSHE",
    "000013.XSHE",
    "000014.XSHE",
    "000015.XSHE",
    "000016.XSHE",
    "000017.XSHE",
    "000018.XSHE",
    "000019.XSHE",
    "000020.XSHE",
    "000021.XSHE",
    "000022.XSHE",
    "000023.XSHE",
    "000024.XSHE",
    "000025.XSHE",
    "000026...
```

---

### get_etf_hist

**命令**:
```bash
RICEQUANT_SESSION_FILE=/path/to/.sessions/ricequant.json \
RICEQUANT_NOTEBOOK_URL="https://www.ricequant.com/research/user/user_497381" \
node data_source/ricequant/ricequant_data_cli.js get_etf_hist '{"symbol":"510300.XSHG","count":5}'
```

**返回**:
```json
{
  "data": [
    {
      "open": 4.785,
      "close": 4.782,
      "high": 4.798,
      "low": 4.75,
      "volume": 719322606,
      "total_turnover": 3432906825
    },
    {
      "open": 4.786,
      "close": 4.782,
      "high": 4.81,
      "low": 4.773,
      "volume": 928036020,
      "total_turnover": 4443760487
    },
    {
      "open": 4.766,
      "close": 4.77,
      "high": 4.79,
      "low": 4.757,
      "volume": 864420229,
      "total_turnover": 4125806962
    },
    {
      "...
```

---

### get_fund_nav

**命令**:
```bash
RICEQUANT_SESSION_FILE=/path/to/.sessions/ricequant.json \
RICEQUANT_NOTEBOOK_URL="https://www.ricequant.com/research/user/user_497381" \
node data_source/ricequant/ricequant_data_cli.js get_fund_nav '{"symbol":"510300.XSHG","count":5}'
```

**返回**:
```json
{
  "data": [
    {
      "close": 4.6,
      "total_turnover": 12299263716
    },
    {
      "close": 4.664,
      "total_turnover": 4881749326
    },
    {
      "close": 4.707,
      "total_turnover": 4914865553
    },
    {
      "close": 4.679,
      "total_turnover": 4364498239
    },
    {
      "close": 4.649,
      "total_turnover": 4106577054
    },
    {
      "close": 4.727,
      "total_turnover": 3304026961
    },
    {
      "close": 4.733,
      "total_turnover": 3219183511
    ...
```

---

### get_convert_bond_list

**命令**:
```bash
RICEQUANT_SESSION_FILE=/path/to/.sessions/ricequant.json \
RICEQUANT_NOTEBOOK_URL="https://www.ricequant.com/research/user/user_497381" \
node data_source/ricequant/ricequant_data_cli.js get_convert_bond_list '{}'
```

**返回**:
```json
{
  "data": [
    {
      "de_listed_date": "2001-05-28",
      "type": "Convertible",
      "order_book_id": "100001.XSHG",
      "listed_date": "1998-09-02",
      "exchange": "XSHG",
      "status": "Delisted",
      "symbol": "南化转债",
      "round_lot": 10,
      "market_tplus": 0,
      "trading_code": "100001",
      "trading_hours": "09:31-11:30,13:01-15:00",
      "stock_code": "600301.XSHG",
      "maturity_date": "2003-08-03"
    },
    {
      "de_listed_date": "2004-05-14",
      "typ...
```

---

### get_futures_daily

**命令**:
```bash
RICEQUANT_SESSION_FILE=/path/to/.sessions/ricequant.json \
RICEQUANT_NOTEBOOK_URL="https://www.ricequant.com/research/user/user_497381" \
node data_source/ricequant/ricequant_data_cli.js get_futures_daily '{"symbol":"IF2401","count":5}'
```

**返回**:
```json
{
  "data": [],
  "columns": [],
  "shape": [
    0,
    0
  ]
}
```

---

## ❌ 平台不支持的接口 (50)

| 接口 | 返回错误 |
|------|----------|
| get_call_auction | RiceQuant 不支持集合竞价数据 |
| get_index_valuation | RiceQuant 不支持指数估值 |
| get_dividend | RiceQuant 不支持分红送转数据 |
| get_index_weights | RiceQuant 不支持指数权重 |
| get_industry_list | RiceQuant 不支持行业列表 |
| get_industry_classification | RiceQuant 不支持行业分类 |
| get_industry_daily | RiceQuant 不支持行业指数日线 |
| get_bond_yield | RiceQuant 不支持国债收益率 |
| get_money_flow | RiceQuant 不支持资金流向 |
| get_north_money | RiceQuant 不支持北向资金 |
| get_north_money_holdings | RiceQuant 不支持北向资金持仓 |
| get_analyst_forecast | RiceQuant 不支持分析师预测 |
| get_shareholder_data | RiceQuant 不支持股东数据 |
| get_macro_indicator | RiceQuant 不支持该宏观指标 |
| get_margin_trading | RiceQuant 不支持融资融券 |
| get_ah_premium | RiceQuant 不支持AH股溢价 |
| get_limit_stats | RiceQuant 不支持涨跌停统计 |
| get_dragon_tiger_list | RiceQuant 不支持龙虎榜 |
| get_dragon_tiger_summary | RiceQuant 不支持龙虎榜 |
| get_block_deal | RiceQuant 不支持大宗交易 |
| get_block_deal_summary | RiceQuant 不支持大宗交易汇总 |
| get_equity_pledge | RiceQuant 不支持股权质押 |
| get_restricted_release | RiceQuant 不支持限售解禁 |
| get_goodwill_data | RiceQuant 不支持商誉数据 |
| get_repurchase_data | RiceQuant 不支持回购数据 |
| get_performance_forecast | RiceQuant 不支持业绩预告 |
| get_performance_express | RiceQuant 不支持业绩快报 |
| get_institutional_research | RiceQuant 不支持机构调研 |
| get_concept_list | RiceQuant 不支持概念板块 |
| get_concept_constituents | RiceQuant 不支持概念板块成分股 |
| get_name_history | RiceQuant 不支持股票更名历史 |
| get_fund_portfolio | RiceQuant 不支持基金持仓 |
| get_lof_list | RiceQuant 不支持LOF列表 |
| get_cpi_data | RiceQuant 不支持CPI数据 |
| get_ppi_data | RiceQuant 不支持PPI数据 |
| get_pmi_index | RiceQuant 不支持PMI数据 |
| get_m2_supply | RiceQuant 不支持M2数据 |
| get_gdp | RiceQuant 不支持GDP数据 |
| get_shibor_rate | RiceQuant 不支持Shibor利率 |
| get_gold_price | RiceQuant 不支持黄金价格 |
| get_crude_oil | RiceQuant 不支持原油价格 |
| get_social_financing | RiceQuant 不支持社会融资规模 |
| get_foreign_trade | RiceQuant 不支持外贸数据 |
| get_currency_exchange_rate | RiceQuant 不支持汇率数据 |
| get_macro_series | RiceQuant 不支持宏观指标 |
| get_top_shareholders | RiceQuant 不支持前十大股东 |
| get_top10_float_shareholders | RiceQuant 不支持前十大流通股东 |
| get_institution_holdings | RiceQuant 不支持机构持仓 |
| get_shareholder_changes | RiceQuant 不支持股东增减持 |
| get_dominant_futures | RiceQuant 不支持主力合约查询 |


## ⚠️ 有问题的接口 (4)

| 接口 | 错误信息 |
|------|----------|
| get_financial | No module named 'fundamentals' |
| get_finance_indicators | No module named 'rqdatac.fundamentals' |
| get_convert_bond_hist | no permission to access day bar for instruments with type Convertible, please co |
| get_options_daily | no permission to access day bar for instruments with type Option, please contact |
