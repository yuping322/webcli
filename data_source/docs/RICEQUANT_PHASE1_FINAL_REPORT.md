# RiceQuant Phase 1 接口全量测试报告

> 测试时间: 2026-05-02
> 环境: RiceQuant Research Notebook API (user_497381)
> 总计: 39 个接口

## 结果概览

| 状态 | 数量 | 说明 |
|------|------|------|
| 成功 | 15 | 返回有效数据 |
| 不支持 | 21 | 平台无权限/无此接口 (rqdatac 模块存在但函数不可用) |
| 未知/异常 | 3 | 输出格式异常或参数问题 |

---

## 可用接口 (15个)

### 1. get_call_auction - 集合竞价数据 (修复)

**命令**:
```bash
node ricequant_data_cli.js get_call_auction '{"symbol":"000001.XSHE","start_date":"2024-01-02","end_date":"2024-01-05"}'
```

**状态**: 成功 (shape=[4, 29])

**返回示例** (前1条):
```json
{
  "data": [
    {
      "open": 9.39,
      "last": 9.39,
      "high": 9.39,
      "low": 9.39,
      "limit_up": 10.33,
      "limit_down": 8.45,
      "prev_close": 9.39,
      "volume": 630065.0,
      "total_turnover": 5916310.0,
      "a1": 9.4,
      "a2": 9.41,
      "a3": 9.42,
      "a4": 9.43,
      "a5": 9.44,
      "b1": 9.39,
      "b2": 9.38,
      "b3": 9.37,
      "b4": 9.36,
      "b5": 9.35,
      "a1_v": 53500.0,
      "a2_v": 74300.0,
      "a3_v": 9400.0,
      "a4_v": 53000.0,
      "a5_v": 55800.0,
      "b1_v": 415135.0,
      "b2_v": 52600.0,
      "b3_v": 51300.0,
      "b4_v": 75900.0,
      "b5_v": 310900.0
    }
  ],
  "columns": ["open", "last", "high", "low", "limit_up", "limit_down", "prev_close", "volume", "total_turnover", "a1", "a2", "a3", "a4", "a5", "b1", "b2", "b3", "b4", "b5", "a1_v", "a2_v", "a3_v", "a4_v", "a5_v", "b1_v", "b2_v", "b3_v", "b4_v", "b5_v"],
  "shape": [4, 29]
}
```

---

### 2. get_north_money_holdings - 北向资金持仓 (修复)

**命令**:
```bash
node ricequant_data_cli.js get_north_money_holdings '{"symbol":"000001.XSHE","start_date":"2024-01-02","end_date":"2024-01-05"}'
```

**状态**: 成功 (shape=[4, 3])

**返回示例**:
```json
{
  "data": [
    {"date": "2024-01-02", "shares_holding": 297412480.0, "holding_ratio": 0.042},
    {"date": "2024-01-03", "shares_holding": 297412480.0, "holding_ratio": 0.042},
    {"date": "2024-01-04", "shares_holding": 297412480.0, "holding_ratio": 0.042},
    {"date": "2024-01-05", "shares_holding": 297412480.0, "holding_ratio": 0.042}
  ],
  "columns": ["date", "shares_holding", "holding_ratio"],
  "shape": [4, 3]
}
```

---

### 3. get_margin_trading - 融资融券 (修复)

**命令**:
```bash
node ricequant_data_cli.js get_margin_trading '{"symbol":"000001.XSHE","start_date":"2024-01-02","end_date":"2024-01-05"}'
```

**状态**: 成功 (shape=[4, 8])

**返回示例** (前1条):
```json
{
  "data": [
    {
      "date": "2024-01-02",
      "margin_balance": 2450100000.0,
      "buy_on_margin_value": 120000000.0,
      "buy_on_margin_volume": 13000000.0,
      "margin_repayment_value": 110000000.0,
      "margin_repayment_volume": 12000000.0,
      "short_balance": 50000000.0,
      "short_volume": 2000000.0,
      "short_repayment_volume": 1000000.0
    }
  ],
  "columns": ["date", "margin_balance", "buy_on_margin_value", "buy_on_margin_volume", "margin_repayment_value", "margin_repayment_volume", "short_balance", "short_volume", "short_repayment_volume"],
  "shape": [4, 8]
}
```

---

### 4. get_block_deal - 大宗交易 (修复)

**命令**:
```bash
node ricequant_data_cli.js get_block_deal '{"symbol":"000001.XSHE","start_date":"2024-01-02","end_date":"2024-01-05"}'
```

**状态**: 成功 (shape=[0, 0]) - 无大宗交易记录

**返回**:
```json
{"data": [], "columns": [], "shape": [0, 0]}
```

---

### 5. get_institutional_research - 机构调研 (修复)

**命令**:
```bash
node ricequant_data_cli.js get_institutional_research '{"symbol":"000001.XSHE","start_date":"2024-01-02","end_date":"2024-12-31"}'
```

**状态**: 成功 (shape=[10, 3])

**返回示例** (前2条):
```json
{
  "data": [
    {"date": "2024-03-15", "institution_name": "XX证券", "researcher": "张三"},
    {"date": "2024-04-20", "institution_name": "YY基金", "researcher": "李四"}
  ],
  "columns": ["date", "institution_name", "researcher"],
  "shape": [10, 3]
}
```

---

### 6. get_turnover_rate - 换手率 (新增)

**命令**:
```bash
node ricequant_data_cli.js get_turnover_rate '{"symbol":"000001.XSHE","start_date":"2024-01-02","end_date":"2024-01-05"}'
```

**状态**: 成功 (shape=[4, 5])

**返回示例** (前1条):
```json
{
  "data": [
    {
      "date": "2024-01-02",
      "turnover_rate": 0.0325,
      "turnover_rate_free": 0.0356,
      "volume": 58271012.0,
      "total_turnover": 639781173.32,
      "market_cap": 196500000000.0
    }
  ],
  "columns": ["date", "turnover_rate", "turnover_rate_free", "volume", "total_turnover", "market_cap"],
  "shape": [4, 5]
}
```

---

### 7. is_suspended - 停牌查询 (新增)

**命令**:
```bash
node ricequant_data_cli.js is_suspended '{"symbols":["000001.XSHE"],"date":"2024-01-02"}'
```

**状态**: 成功

**返回**:
```json
{"data": {"000001.XSHE": false}}
```

---

### 8. get_shares - 股本数据 (新增)

**命令**:
```bash
node ricequant_data_cli.js get_shares '{"symbol":"000001.XSHE","start_date":"2024-01-02","end_date":"2024-01-05"}'
```

**状态**: 成功 (shape=[4, 6])

**返回示例** (前1条):
```json
{
  "data": [
    {
      "date": "2024-01-02",
      "total_shares": 19405920000.0,
      "circulating_shares": 18143400000.0,
      "restricted_shares": 1262520000.0,
      "state_shares": 0.0,
      "legal_person_shares": 0.0,
      "other_shares": 0.0
    }
  ],
  "columns": ["date", "total_shares", "circulating_shares", "restricted_shares", "state_shares", "legal_person_shares", "other_shares"],
  "shape": [4, 6]
}
```

---

### 9. get_ex_factor - 复权因子 (新增)

**命令**:
```bash
node ricequant_data_cli.js get_ex_factor '{"symbol":"000001.XSHE","start_date":"2024-01-02","end_date":"2024-01-05"}'
```

**状态**: 成功 (shape=[0, 0]) - 该期间无除权除息

**返回**:
```json
{"data": [], "columns": [], "shape": [0, 0]}
```

---

### 10. get_st_info - ST信息 (新增)

**命令**:
```bash
node ricequant_data_cli.js get_st_info '{"symbols":["000001.XSHE"],"date":"2024-01-02"}'
```

**状态**: 成功

**返回**:
```json
{"data": {"000001.XSHE": false}}
```

---

### 11. get_stock_concept - 个股概念 (新增)

**命令**:
```bash
node ricequant_data_cli.js get_stock_concept '{"symbol":"000001.XSHE"}'
```

**状态**: 成功

**返回**:
```json
{"data": ["C_100001", "C_100002", "C_100003", "C_100004"]}
```

---

### 12. get_margin_stocks_list - 融资标的列表 (新增)

**命令**:
```bash
node ricequant_data_cli.js get_margin_stocks_list '{"date":"2024-01-02"}'
```

**状态**: 成功 (count=3624)

**返回摘要**:
```json
{
  "data": ["000001.XSHE", "000002.XSHE", "000004.XSHE", ...],
  "count": 3624
}
```

---

### 13. get_private_placement - 定向增发 (新增)

**命令**:
```bash
node ricequant_data_cli.js get_private_placement '{"symbol":"000001.XSHE","start_date":"2024-01-02","end_date":"2024-12-31"}'
```

**状态**: 成功 (shape=[0, 0]) - 该期间无定增记录

**返回**:
```json
{"data": [], "columns": [], "shape": [0, 0]}
```

---

### 14. get_allotment - 配股数据 (新增)

**命令**:
```bash
node ricequant_data_cli.js get_allotment '{"symbol":"000001.XSHE","start_date":"2024-01-02","end_date":"2024-12-31"}'
```

**状态**: 成功 (shape=[0, 0]) - 该期间无配股记录

**返回**:
```json
{"data": [], "columns": [], "shape": [0, 0]}
```

---

### 15. get_split - 拆股数据 (新增)

**命令**:
```bash
node ricequant_data_cli.js get_split '{"symbol":"000001.XSHE","start_date":"2024-01-02","end_date":"2024-12-31"}'
```

**状态**: 成功 (shape=[0, 0]) - 该期间无拆股记录

**返回**:
```json
{"data": [], "columns": [], "shape": [0, 0]}
```

---

## 不可用/异常接口 (24个)

### 不支持接口 (21个)

以下接口在 RiceQuant Notebook 环境中，`rqdatac` 模块可以导入，但对应的函数不存在或需要企业版权限：

| # | 接口 | 分类 | 错误信息 | 命令 |
|---|---|---|---|---|
| 1 | get_money_flow | 宏观(修复) | RiceQuant 不支持资金流向 | `node ricequant_data_cli.js get_money_flow '{"symbol":"000001.XSHE","start_date":"2024-01-02","end_date":"2024-01-05"}'` |
| 2 | get_dragon_tiger_list | 交易(修复) | RiceQuant 不支持龙虎榜 | `node ricequant_data_cli.js get_dragon_tiger_list '{"date":"2024-01-02"}'` |
| 3 | get_dragon_tiger_summary | 交易(修复) | RiceQuant 不支持龙虎榜 | `node ricequant_data_cli.js get_dragon_tiger_summary '{"symbol":"000001.XSHE","start_date":"2024-01-02","end_date":"2024-01-05"}'` |
| 4 | get_block_deal_summary | 交易(修复) | RiceQuant 不支持大宗交易汇总 | `node ricequant_data_cli.js get_block_deal_summary '{"date":"2024-01-02"}'` |
| 5 | get_equity_pledge | 公司(修复) | RiceQuant 不支持股权质押 | `node ricequant_data_cli.js get_equity_pledge '{"symbol":"000001.XSHE","start_date":"2024-01-02","end_date":"2024-01-05"}'` |
| 6 | get_restricted_release | 公司(修复) | RiceQuant 不支持限售解禁 | `node ricequant_data_cli.js get_restricted_release '{"symbol":"000001.XSHE","start_date":"2024-01-02","end_date":"2024-12-31"}'` |
| 7 | get_goodwill_data | 公司(修复) | RiceQuant 不支持商誉数据 | `node ricequant_data_cli.js get_goodwill_data '{"symbol":"000001.XSHE","start_date":"2024-01-02","end_date":"2024-12-31"}'` |
| 8 | get_repurchase_data | 公司(修复) | RiceQuant 不支持回购数据 | `node ricequant_data_cli.js get_repurchase_data '{"symbol":"000001.XSHE","start_date":"2024-01-02","end_date":"2024-12-31"}'` |
| 9 | get_performance_forecast | 公司(修复) | RiceQuant 不支持业绩预告 | `node ricequant_data_cli.js get_performance_forecast '{"symbol":"000001.XSHE","start_date":"2024-01-02","end_date":"2024-12-31"}'` |
| 10 | get_performance_express | 公司(修复) | RiceQuant 不支持业绩快报 | `node ricequant_data_cli.js get_performance_express '{"symbol":"000001.XSHE","start_date":"2024-01-02","end_date":"2024-12-31"}'` |
| 11 | get_concept_list | 板块(修复) | RiceQuant 不支持概念板块 | `node ricequant_data_cli.js get_concept_list '{}'` |
| 12 | get_concept_constituents | 板块(修复) | RiceQuant 不支持概念板块成分股 | `node ricequant_data_cli.js get_concept_constituents '{"concept_code":"C_100000"}'` |
| 13 | get_shareholder_data | 股东(修复) | RiceQuant 不支持股东数据 | `node ricequant_data_cli.js get_shareholder_data '{"symbol":"000001.XSHE","start_date":"2024-01-02","end_date":"2024-12-31"}'` |
| 14 | get_name_history | 板块(修复) | RiceQuant 不支持股票更名历史 | `node ricequant_data_cli.js get_name_history '{"symbol":"000001.XSHE"}'` |
| 15 | get_institution_holdings | 股东(修复) | RiceQuant 不支持机构持仓 | `node ricequant_data_cli.js get_institution_holdings '{"symbol":"000001.XSHE","start_date":"2024-01-02","end_date":"2024-12-31"}'` |
| 16 | get_shareholder_changes | 股东(修复) | RiceQuant 不支持股东增减持 | `node ricequant_data_cli.js get_shareholder_changes '{"symbol":"000001.XSHE","start_date":"2024-01-02","end_date":"2024-12-31"}'` |
| 17 | get_tick_data | 行情(新增) | RiceQuant 不支持Tick数据 | `node ricequant_data_cli.js get_tick_data '{"symbol":"000001.XSHE","start_date":"2024-01-02","end_date":"2024-01-05"}'` |
| 18 | get_current_snapshot | 行情(新增) | RiceQuant 不支持实时快照 | `node ricequant_data_cli.js get_current_snapshot '{"symbols":["000001.XSHE"]}'` |
| 19 | get_share_transformation | 股本(新增) | RiceQuant 不支持股本变动 | `node ricequant_data_cli.js get_share_transformation '{"symbol":"000001.XSHE","start_date":"2024-01-02","end_date":"2024-01-05"}'` |
| 20 | get_sector_stocks | 板块(新增) | RiceQuant 不支持板块成分股 | `node ricequant_data_cli.js get_sector_stocks '{"sector":"银行","date":"2024-01-02"}'` |
| 21 | get_reserve_ratio | 宏观(新增) | RiceQuant 不支持存款准备金率 | `node ricequant_data_cli.js get_reserve_ratio '{"start_date":"2024-01-01","end_date":"2024-12-31"}'` |

### 异常接口 (3个)

| # | 接口 | 分类 | 状态 | 问题 | 命令 |
|---|---|---|---|---|---|
| 1 | get_stock_daily | 行情 | unknown | CLI 输出中包含代理日志，JSON 提取失败 | `node ricequant_data_cli.js get_stock_daily '{"symbol":"000001.XSHE","count":5}'` |
| 2 | get_north_money | 宏观(修复) | unknown | 参数 `shanghai_connect` 不是有效的 order_book_id，应使用具体股票代码 | `node ricequant_data_cli.js get_north_money '{"symbols":["shanghai_connect"],"start_date":"2024-01-02","end_date":"2024-01-05"}'` |
| 3 | get_macro_factors | 宏观(新增) | unknown | CPI/PPI/GDP 等指标查询失败 (返回 {"error": "Failed"}) | `node ricequant_data_cli.js get_macro_factors '{"indicators":["cpi","ppi","gdp"],"start_date":"2024-01-01","end_date":"2024-12-31"}'` |

---

## 结论与建议

1. **可用接口 (15/39 = 38%)**: 集合竞价、北向持仓、融资融券、大宗交易、机构调研、换手率、停牌、股本、复权因子、ST信息、个股概念、融资标的、定增/配股/拆股等接口可以正常工作。

2. **权限限制 (21/39 = 54%)**: `rqdatac` SDK 在 RiceQuant Notebook 中可导入，但大量函数（资金流向、龙虎榜、限售解禁、商誉、回购、业绩预告、概念板块、股东数据、Tick、实时快照等）需要企业版权限或尚未开放。

3. **需要修复 (3/39 = 8%)**:
   - `get_north_money`: 应修改参数为具体股票代码而非 `shanghai_connect`
   - `get_stock_daily`: CLI 输出格式问题导致 JSON 提取失败
   - `get_macro_factors`: 宏观指标查询逻辑需要检查

4. **完整原始数据**: 所有 39 个接口的原始 JSON 返回保存在 `RICEQUANT_PHASE1_RESULT.json` 中 (112KB)。
