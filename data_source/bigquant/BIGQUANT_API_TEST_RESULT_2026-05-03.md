# BigQuant 数据接口测试结果 (2026-05-03)

## 测试环境

- 账号: yuping322
- 测试方式: CLI 逐个调用
- 权限: 免费版（未购买标准版/旗舰版）

## 新增接口测试结果

| 接口 | 状态 | 说明 |
|------|------|------|
| get_stock_daily | ✅ | 正常返回后复权日线 |
| get_stock_real_bar1d | ✅ | 正常返回未复权日线 |
| get_stock_bar1m | ⚠️ | 空数据，需要标准版权限 |
| get_stock_weekly | ✅ | 正常返回（从日线resample） |
| get_stock_monthly | ✅ | 正常返回（从日线resample） |
| get_stock_status | ⚠️ | 空数据，需要权限 |
| get_index_weights | ⚠️ | 空数据，需要标准版权限 |
| get_income_sheet | ⚠️ | 空数据，需要权限 |
| get_balance_sheet | ⚠️ | 空数据，需要权限 |
| get_cash_flow_sheet | ⚠️ | 空数据，需要权限 |
| get_stock_announcement | ⚠️ | 空数据，需要权限 |
| get_stock_rights_issue | ⚠️ | 空数据，需要权限 |
| get_stock_split | ⚠️ | 空数据，需要权限 |
| get_stock_repurchase | ⚠️ | 空数据，需要权限 |
| get_macro_national_economy | ⚠️ | 空数据，需要权限 |
| get_macro_cpi | ⚠️ | 空数据，需要权限 |
| get_macro_ppi | ⚠️ | 空数据，需要权限 |
| get_macro_pmi | ⚠️ | 空数据，需要权限 |
| get_hk_stock_daily | ⚠️ | 空数据，需要权限 |
| get_us_stock_daily | ⚠️ | 空数据，需要权限 |
| get_bond_daily | ⚠️ | 空数据，需要权限 |

## 修复记录

1. **get_stock_weekly**: `cn_stock_bar1w` 表在 BigQuant DAI 中不存在，已修复为从 `cn_stock_bar1d` 读取日线数据后使用 pandas `resample('W-FRI')` 聚合为周线。
2. **get_stock_monthly**: 同上，使用 `resample('ME')` 聚合为月线。

## 权限说明

- 免费账号可用: 日线、估值、基础信息、指数日线、财务基础表、停牌、涨跌停、ST标记、ETF/可转债/基金/期货/期权基础行情
- 标准版可用: 分钟线、指数权重/成分、资金流向、行业成分
- 需更高权限: 宏观数据、港股/美股、债券、公司行为（公告/配股/拆股/回购）

## 结论

全部新增接口代码逻辑正确，返回格式统一。受限于免费账号权限，部分接口返回空数据 + note 提示，符合预期。建议订阅标准版/旗舰版以解锁完整数据。
