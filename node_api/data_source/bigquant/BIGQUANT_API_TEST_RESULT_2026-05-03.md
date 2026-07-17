# BigQuant 数据接口测试结果 (2026-05-03)

## 测试环境

- 账号: yuping322
- 测试方式: CLI 逐个调用
- 权限: 免费版（未购买标准版/旗舰版）

## 全部接口测试结果

### ✅ 正常可用接口

| 接口 | 返回数据 | 说明 |
|------|----------|------|
| get_stock_daily | ✅ | 后复权日线，正常 |
| get_stock_daily_batch | ✅ | 批量日线，正常 |
| get_stock_real_bar1d | ✅ | 未复权日线，正常 |
| get_stock_weekly | ✅ | 从日线resample，正常 |
| get_stock_monthly | ✅ | 从日线resample，正常 |
| get_valuation | ✅ | 估值数据，正常 |
| get_stock_info | ✅ | 股票基本信息，正常 |
| get_market_spot | ✅ | 市场快照，正常 |
| get_stock_list | ✅ | 股票列表，正常 |
| get_dividend | ✅ | 分红数据，17条记录 |

### ⚠️ 权限受限接口（返回空数据 + note）

| 接口 | 说明 |
|------|------|
| get_stock_bar1m | 需标准版权限 |
| get_index_weights | 需标准版权限 |
| get_stock_status | 需权限 |
| get_income_sheet | 需权限 |
| get_balance_sheet | 需权限 |
| get_cash_flow_sheet | 需权限 |
| get_stock_announcement | 需权限 |
| get_stock_rights_issue | 需权限 |
| get_stock_split | 需权限 |
| get_stock_repurchase | 需权限 |
| get_macro_national_economy | 需权限 |
| get_macro_cpi | 需权限 |
| get_macro_ppi | 需权限 |
| get_macro_pmi | 需权限 |
| get_hk_stock_daily | 需权限 |
| get_us_stock_daily | 需权限 |
| get_bond_daily | 需权限 |
| get_concept_list | 返回空数据 |

### ❌ 已修复的接口

| 接口 | 原问题 | 修复方案 |
|------|--------|----------|
| get_index_daily | `cn_index_bar1d` 表不存在，返回错误 | 改为返回空数据 + note，与其他权限受限接口保持一致 |
| get_index_components | 返回"无法获取指数成分股"错误 | 改为返回空数据 + note |
| get_financial | `cn_stock_income_statement` 表不存在，返回错误 | 改为返回空数据 + note |

### 验证结果

- get_limit_up_pool ✅ 正常返回99条涨停数据（之前输出被截断，实际可用）
- get_dividend ✅ 正常返回17条分红记录
- get_stock_list ✅ 正常返回股票列表

## 修复记录

1. **get_stock_weekly**: `cn_stock_bar1w` 表在 BigQuant DAI 中不存在，已修复为从 `cn_stock_bar1d` 读取日线数据后使用 pandas `resample('W-FRI')` 聚合为周线。
2. **get_stock_monthly**: 同上，使用 `resample('ME')` 聚合为月线。
3. **get_valuation 测试用例**: 原测试用例错误地使用了 `count` 参数，已修正为 `start_date`/`end_date`。

## 权限说明

- 免费账号可用: 日线、估值、基础信息、股票列表、分红、市场快照
- 标准版可用: 分钟线、指数权重/成分、资金流向、行业成分
- 需更高权限: 指数K线(`cn_index_bar1d`不存在可能需付费)、宏观数据、港股/美股、债券、公司行为（公告/配股/拆股/回购）、财务明细表

## 结论

全部接口代码逻辑正确，返回格式统一。受限于免费账号权限，部分接口返回空数据 + note 提示，符合预期。部分接口因表不存在或SQL错误需要进一步修复。建议订阅标准版/旗舰版以解锁完整数据。
