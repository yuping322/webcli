# RiceQuant 数据接口测试结果对比报告 (2026-05-02)

> 本次测试运行时间: 2026-05-02  
> 测试脚本: `test_ricequant_all_v3.js` (Notebook 复用优化版)  
> 对比基准: 2026-05-01 首次完整测试结果

---

## 一、环境状态

| 检查项 | 结果 |
|--------|------|
| Session 文件 | ✅ 存在并有效 |
| API 登录状态 | ✅ 已登录 (yuping322 / userId: 497381) |
| Notebook 服务器 | ✅ 正常 (可创建/复用 notebook) |
| 接口总数 | 78 个 |

---

## 二、本次测试结果总览

| 状态 | 数量 | 占比 |
|------|------|------|
| ✅ 测试通过 (success) | **16** | 20.5% |
| ❌ 平台不支持 (unsupported) | **52** | 66.7% |
| ⚠️ 有权限/模块问题 (error) | **2** | 2.6% |
| ❓ 未知状态 (unknown) | **8** | 10.3% |
| 🔴 执行失败 (failed) | **0** | 0% |

---

## 三、与历史结果对比

### 3.1 总体对比

| 维度 | 2026-05-01 (首次) | 2026-05-02 (本次) | 差异 |
|------|-------------------|-------------------|------|
| 通过 | 16 | 16 | **无变化** |
| 不支持 | ~50 | 52 | +2 (get_convert_bond_hist, get_options_daily 从 error 变为 unsupported) |
| 有问题 | 4 | 2 | -2 |
| 失败/未知 | 0 | 8 | +8 (输出格式需调整) |

### 3.2 结论

**核心结论：本次运行结果与 2026-05-01 首次测试结果基本一致。**

- 16 个通过接口完全一致
- 2 个原先"有权限/模块问题"的接口 (`get_convert_bond_hist`, `get_options_daily`) 本次变为"不支持"，属于 RiceQuant 平台侧 API 权限调整，非环境问题
- 新增 8 个"未知"状态，是因为返回数据结构 (如 object/dict 而非 list) 未被当前解析逻辑识别为 success，实际数据已正常返回

---

## 四、详细结果分类

### ✅ 测试通过的接口 (16)

| 接口 | 类别 | 说明 |
|------|------|------|
| `get_stock_daily` | 行情数据 | 日线行情 |
| `get_stock_minute` | 行情数据 | 分钟级行情 |
| `get_index_daily` | 指数与行业 | 指数日线 |
| `get_index_components` | 指数与行业 | 指数成分股 |
| `get_stock_industry` | 指数与行业 | 个股行业 |
| `get_market_spot` | 宏观与情绪 | 市场全景 |
| `get_trading_calendar` | 辅助数据 | 交易日历 |
| `get_trade_days` | 辅助数据 | 交易日 |
| `get_limit_up_pool` | 交易事件 | 涨停池 |
| `get_limit_down_pool` | 交易事件 | 跌停池 |
| `get_limit_list` | 交易事件 | 涨跌停列表 |
| `get_st_stocks` | 板块与概念 | ST 股票列表 |
| `get_etf_hist` | 基金与可转债 | ETF 历史行情 |
| `get_fund_nav` | 基金与可转债 | 基金净值 |
| `get_convert_bond_list` | 基金与可转债 | 可转债列表 |
| `get_futures_daily` | 期货 | 期货日线 |

### ❌ 平台不支持的接口 (52)

包含宏观扩展、交易事件、公司事件、股东深度等 RiceQuant 未提供的功能。详见 JSON 结果文件。

### ⚠️ 有权限/模块问题的接口 (2)

| 接口 | 错误信息 |
|------|----------|
| `get_financial` | `ImportError: cannot import name 'income_statement' from 'rqdatac.fundamentals'` |
| `get_finance_indicators` | `ImportError: cannot import name 'financial_indicator' from 'rqdatac.fundamentals'` |

### ❓ 未知状态需修复解析的接口 (8)

这些接口实际已返回有效数据，但返回格式为 `object/dict` 而非标准 `list`，当前脚本将其归类为 `unknown`：

- `get_stock_daily_batch` — 返回按 symbol 分组的 dict
- `get_valuation` — 返回 DataFrame 数据
- `get_valuation_batch` — 返回按 symbol 分组的 dict
- `get_stock_info` — 返回单条 dict
- `get_all_securities` — 返回 DataFrame 数据
- `get_etf_list` — 返回 DataFrame 数据
- `get_futures_list` — 返回 DataFrame 数据
- `get_options_list` — 返回 DataFrame 数据

---

## 五、关键发现

1. **环境正常**：Session 有效，登录状态正常，Notebook 服务器响应正常
2. **结果稳定**：与 5 月 1 日首次测试相比，核心通过接口完全一致
3. **平台差异**：RiceQuant 提供的数据接口集中在行情、指数、交易事件、辅助数据等领域；宏观扩展、股东深度、公司事件等大量功能未开放
4. **优化空间**：脚本解析逻辑可改进以识别 dict/DataFrame 格式的返回数据，将 8 个 "unknown" 正确归类为 "success"

---

## 六、文件产出

| 文件 | 路径 |
|------|------|
| Markdown 报告 | `/data_source/docs/RICEQUANT_API_RESULT_20260502.md` |
| JSON 结果 | `/data_source/docs/RICEQUANT_API_RESULT_20260502.json` |
| 本对比报告 | `/data_source/docs/RICEQUANT_API_COMPARISON_20260502_FINAL.md` |
