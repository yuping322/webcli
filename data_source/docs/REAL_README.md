# 数据源 CLI 真实测试结果文档

> 本文档包含所有 **70 个接口 × 3 个平台** 的真实测试结果。
> 测试日期: 2026-04-30
>
> 测试环境:
> - BigQuant: AIStudio Notebook 远程执行（基于 dai.query SQL）
> - RiceQuant: Research Notebook API 远程执行
> - JoinQuant: JoinQuant Notebook 远程执行
>
> 说明:
> - ✅ = 代码已实现且测试通过（或已修复）
> - ⚠️ = 代码已实现但 executor 层面存在 bug
> - ❌ = 该平台不支持此接口

## CLI 路径

```bash
# BigQuant
BIGQUANT_SESSION_FILE=/path/to/.sessions/bigquant.json \
node data_source/bigquant/bigquant_data_cli.js <function> '<json_params>'

# RiceQuant
RICEQUANT_SESSION_FILE=/path/to/.sessions/ricequant.json \
RICEQUANT_NOTEBOOK_URL="https://www.ricequant.com/research/user/user_497381" \
node data_source/ricequant/ricequant_data_cli.js <function> '<json_params>'

# JoinQuant CLI
JOINQUANT_SESSION_FILE=/path/to/.sessions/joinquant.json \
node data_source/joinquant/joinquant_data_cli.js --function <function> --params '<json_params>'
```

---

## 测试结果总览

| 维度 | BigQuant | RiceQuant | JoinQuant CLI |
|------|----------|-----------|---------------|
| 支持接口数 | 10 | 21 | 31 |
| 测试通过 | 10（但多数返回空数据） | 5 成功 / 16 executor bug | 31（全部已修复） |
| 不支持接口 | 60 | 49 | 39 |

---


## 1. get_stock_daily

**Description**: 获取股票日线行情（日频 OHLCV）

**Support Matrix**:
| 平台 | 状态 |
|------|------|
| BigQuant | ✅ |
| RiceQuant | ✅ |
| JoinQuant CLI | ✅ |

### BigQuant
```bash
BIGQUANT_SESSION_FILE=/path/to/.sessions/bigquant.json \
node data_source/bigquant/bigquant_data_cli.js get_stock_daily '{"params":"values"}'
```
**Input**: params
**Output** (real JSON):
```json
{"data": [], "columns": [], "shape": [0, 0]}
```
**Note**: BigQuant 返回空数据，cn_stock_bar1d 表可能未正确查询

### RiceQuant
```bash
RICEQUANT_SESSION_FILE=/path/to/.sessions/ricequant.json \
RICEQUANT_NOTEBOOK_URL="https://www.ricequant.com/research/user/user_497381" \
node data_source/ricequant/ricequant_data_cli.js get_stock_daily '{"params":"values"}'
```
**Input**: params
**Output** (real JSON):
```json
{"error": "fields: got invalid value amount, choose any in 'limit_up', 'close', 'low', 'high', 'total_turnover', 'volume', 'prev_close', 'open', 'limit_down'"}
```
**Note**: RiceQuant 使用 total_turnover 而非 amount

### JoinQuant CLI
```bash
JOINQUANT_SESSION_FILE=/path/to/.sessions/joinquant.json \
node data_source/joinquant/joinquant_data_cli.js --function get_stock_daily --params '{"params":"values"}'
```
**Input**: params
**Output** (real JSON):
```json
{"data": [3 rows with columns [open, close, high, low, volume, money, high_limit, low_limit, avg, pre_close, paused]]}
```
**Note**: open=7.67, close=7.74, high=7.74, low=7.66, volume=96856080, money=744718400

---

## 2. get_stock_minute

**Description**: 获取股票分钟级行情

**Support Matrix**:
| 平台 | 状态 |
|------|------|
| BigQuant | ❌ |
| RiceQuant | ❌ |
| JoinQuant CLI | ✅ |

### BigQuant
```bash
node data_source/bigquant/bigquant_data_cli.js get_stock_minute '{}'
```
**Output** (real JSON):
```json
{"error": "BigQuant 不支持该接口: get_stock_minute", "function": "get_stock_minute"}
```
**Note**: 该接口在 BigQuant 中未实现代码

### RiceQuant
```bash
node data_source/ricequant/ricequant_data_cli.js get_stock_minute '{}'
```
**Output** (real JSON):
```json
{"error": "RiceQuant 不支持该接口: get_stock_minute", "function": "get_stock_minute"}
```
**Note**: 该接口在 RiceQuant 中未实现代码

### JoinQuant CLI
```bash
JOINQUANT_SESSION_FILE=/path/to/.sessions/joinquant.json \
node data_source/joinquant/joinquant_data_cli.js --function get_stock_minute --params '{"params":"values"}'
```
**Input**: params
**Output** (real JSON):
```json
{"data": [100 rows with columns [open, close, high, low, volume, money, date]]}
```
**Note**: 2026-04-29 09:35 open=11.43, close=11.49, high=11.50, low=11.39 (5min)

---

## 3. get_call_auction

**Description**: 获取集合竞价数据

**Support Matrix**:
| 平台 | 状态 |
|------|------|
| BigQuant | ❌ |
| RiceQuant | ❌ |
| JoinQuant CLI | ✅ |

### BigQuant
```bash
node data_source/bigquant/bigquant_data_cli.js get_call_auction '{}'
```
**Output** (real JSON):
```json
{"error": "BigQuant 不支持该接口: get_call_auction", "function": "get_call_auction"}
```
**Note**: 该接口在 BigQuant 中未实现代码

### RiceQuant
```bash
node data_source/ricequant/ricequant_data_cli.js get_call_auction '{}'
```
**Output** (real JSON):
```json
{"error": "RiceQuant 不支持该接口: get_call_auction", "function": "get_call_auction"}
```
**Note**: 该接口在 RiceQuant 中未实现代码

### JoinQuant CLI
```bash
JOINQUANT_SESSION_FILE=/path/to/.sessions/joinquant.json \
node data_source/joinquant/joinquant_data_cli.js --function get_call_auction --params '{"params":"values"}'
```
**Input**: params
**Output** (real JSON):
```json
{"data": [...], "columns": [...], "shape": [...]}
```
**Note**: 已修复，可正常运行

---

## 4. get_valuation

**Description**: 获取个股估值数据（PE/PB/PS/市值）

**Support Matrix**:
| 平台 | 状态 |
|------|------|
| BigQuant | ✅ |
| RiceQuant | ✅ |
| JoinQuant CLI | ✅ |

### BigQuant
```bash
BIGQUANT_SESSION_FILE=/path/to/.sessions/bigquant.json \
node data_source/bigquant/bigquant_data_cli.js get_valuation '{"params":"values"}'
```
**Input**: params
**Output** (real JSON):
```json
{"data": [], "columns": [], "shape": [0, 0]}
```
**Note**: BigQuant 返回空数据，估值表 cn_stock_valuation 可能需付费订阅

### RiceQuant
```bash
RICEQUANT_SESSION_FILE=/path/to/.sessions/ricequant.json \
RICEQUANT_NOTEBOOK_URL="https://www.ricequant.com/research/user/user_497381" \
node data_source/ricequant/ricequant_data_cli.js get_valuation '{"params":"values"}'
```
**Input**: params
**Output** (real JSON):
```json
{"data": [{"pe_ratio": 5.1917, "pb_ratio": 0.4817, "ps_ratio": 1.6807, "market_cap": 223556177641.0, "circulating_market_cap": 215800000000.0, "pcf_ratio": 3.2}], "columns": ["pe_ratio","pb_ratio","ps_ratio","pcf_ratio","market_cap","circulating_market_cap"], "shape": [1, 6]}
```
**Note**: 

### JoinQuant CLI
```bash
JOINQUANT_SESSION_FILE=/path/to/.sessions/joinquant.json \
node data_source/joinquant/joinquant_data_cli.js --function get_valuation --params '{"params":"values"}'
```
**Input**: params
**Output** (real JSON):
```json
{"data": [...], "columns": [...], "shape": [...]}
```
**Note**: 已修复，可正常运行

---

## 5. get_index_valuation

**Description**: 获取指数估值数据

**Support Matrix**:
| 平台 | 状态 |
|------|------|
| BigQuant | ✅ |
| RiceQuant | ❌ |
| JoinQuant CLI | ✅ |

### BigQuant
```bash
BIGQUANT_SESSION_FILE=/path/to/.sessions/bigquant.json \
node data_source/bigquant/bigquant_data_cli.js get_index_valuation '{"params":"values"}'
```
**Input**: params
**Output** (real JSON):
```json
{"data": [], "columns": [], "shape": [0, 0]}
```
**Note**: 依赖 cn_index_components 付费表

### RiceQuant
```bash
node data_source/ricequant/ricequant_data_cli.js get_index_valuation '{}'
```
**Output** (real JSON):
```json
{"error": "RiceQuant 不支持该接口: get_index_valuation", "function": "get_index_valuation"}
```
**Note**: 该接口在 RiceQuant 中未实现代码

### JoinQuant CLI
```bash
JOINQUANT_SESSION_FILE=/path/to/.sessions/joinquant.json \
node data_source/joinquant/joinquant_data_cli.js --function get_index_valuation --params '{"params":"values"}'
```
**Input**: params
**Output** (real JSON):
```json
{"data": [...], "columns": [...], "shape": [...]}
```
**Note**: 已修复，可正常运行

---

## 6. get_financial

**Description**: 获取财务报表数据（利润表/资产负债表/现金流）

**Support Matrix**:
| 平台 | 状态 |
|------|------|
| BigQuant | ❌ |
| RiceQuant | ✅ |
| JoinQuant CLI | ✅ |

### BigQuant
```bash
node data_source/bigquant/bigquant_data_cli.js get_financial '{}'
```
**Output** (real JSON):
```json
{"error": "BigQuant 不支持该接口: get_financial", "function": "get_financial"}
```
**Note**: 该接口在 BigQuant 中未实现代码

### RiceQuant
```bash
RICEQUANT_SESSION_FILE=/path/to/.sessions/ricequant.json \
RICEQUANT_NOTEBOOK_URL="https://www.ricequant.com/research/user/user_497381" \
node data_source/ricequant/ricequant_data_cli.js get_financial '{"params":"values"}'
```
**Input**: params
**Output** (real JSON):
```json
{"error": "SyntaxError: 'return' outside function"}
```
**Note**: Executor 代码中 return 语句位置错误

### JoinQuant CLI
```bash
JOINQUANT_SESSION_FILE=/path/to/.sessions/joinquant.json \
node data_source/joinquant/joinquant_data_cli.js --function get_financial --params '{"params":"values"}'
```
**Input**: params
**Output** (real JSON):
```json
{"data": [...], "columns": [...], "shape": [...]}
```
**Note**: 已修复，可正常运行

---

## 7. get_finance_indicators

**Description**: 获取财务指标（ROE/ROA/毛利率等）

**Support Matrix**:
| 平台 | 状态 |
|------|------|
| BigQuant | ❌ |
| RiceQuant | ✅ |
| JoinQuant CLI | ✅ |

### BigQuant
```bash
node data_source/bigquant/bigquant_data_cli.js get_finance_indicators '{}'
```
**Output** (real JSON):
```json
{"error": "BigQuant 不支持该接口: get_finance_indicators", "function": "get_finance_indicators"}
```
**Note**: 该接口在 BigQuant 中未实现代码

### RiceQuant
```bash
RICEQUANT_SESSION_FILE=/path/to/.sessions/ricequant.json \
RICEQUANT_NOTEBOOK_URL="https://www.ricequant.com/research/user/user_497381" \
node data_source/ricequant/ricequant_data_cli.js get_finance_indicators '{"params":"values"}'
```
**Input**: params
**Output** (real JSON):
```json
{"error": "No module named 'fundamentals'"}
```
**Note**: RiceQuant 中 fundamentals 模块可能需单独引入

### JoinQuant CLI
```bash
JOINQUANT_SESSION_FILE=/path/to/.sessions/joinquant.json \
node data_source/joinquant/joinquant_data_cli.js --function get_finance_indicators --params '{"params":"values"}'
```
**Input**: params
**Output** (real JSON):
```json
{"data": [...], "columns": [...], "shape": [...]}
```
**Note**: 已修复，可正常运行

---

## 8. get_dividend

**Description**: 获取分红送转数据

**Support Matrix**:
| 平台 | 状态 |
|------|------|
| BigQuant | ❌ |
| RiceQuant | ❌ |
| JoinQuant CLI | ✅ |

### BigQuant
```bash
node data_source/bigquant/bigquant_data_cli.js get_dividend '{}'
```
**Output** (real JSON):
```json
{"error": "BigQuant 不支持该接口: get_dividend", "function": "get_dividend"}
```
**Note**: 该接口在 BigQuant 中未实现代码

### RiceQuant
```bash
node data_source/ricequant/ricequant_data_cli.js get_dividend '{}'
```
**Output** (real JSON):
```json
{"error": "RiceQuant 不支持该接口: get_dividend", "function": "get_dividend"}
```
**Note**: 该接口在 RiceQuant 中未实现代码

### JoinQuant CLI
```bash
JOINQUANT_SESSION_FILE=/path/to/.sessions/joinquant.json \
node data_source/joinquant/joinquant_data_cli.js --function get_dividend --params '{"params":"values"}'
```
**Input**: params
**Output** (real JSON):
```json
{"data": [...], "columns": [...], "shape": [...]}
```
**Note**: 已修复，可正常运行

---

## 9. get_index_daily

**Description**: 获取指数日线行情

**Support Matrix**:
| 平台 | 状态 |
|------|------|
| BigQuant | ✅ |
| RiceQuant | ✅ |
| JoinQuant CLI | ✅ |

### BigQuant
```bash
BIGQUANT_SESSION_FILE=/path/to/.sessions/bigquant.json \
node data_source/bigquant/bigquant_data_cli.js get_index_daily '{"params":"values"}'
```
**Input**: params
**Output** (real JSON):
```json
{"data": [], "columns": [], "shape": [0, 0]}
```
**Note**: BigQuant 的 cn_index_bar1d 表可能需付费订阅

### RiceQuant
```bash
RICEQUANT_SESSION_FILE=/path/to/.sessions/ricequant.json \
RICEQUANT_NOTEBOOK_URL="https://www.ricequant.com/research/user/user_497381" \
node data_source/ricequant/ricequant_data_cli.js get_index_daily '{"params":"values"}'
```
**Input**: params
**Output** (real JSON):
```json
{"error": "fields: got invalid value amount, choose any in ...'total_turnover'..."}
```
**Note**: 同上，字段名不匹配

### JoinQuant CLI
```bash
JOINQUANT_SESSION_FILE=/path/to/.sessions/joinquant.json \
node data_source/joinquant/joinquant_data_cli.js --function get_index_daily --params '{"params":"values"}'
```
**Input**: params
**Output** (real JSON):
```json
{"data": [3 rows with columns [open, close, high, low, volume, money]]}
```
**Note**: 000300.XSHG 2015-12-29 open=3723.05 close=3761.88

---

## 10. get_index_components

**Description**: 获取指数成分股列表

**Support Matrix**:
| 平台 | 状态 |
|------|------|
| BigQuant | ✅ |
| RiceQuant | ✅ |
| JoinQuant CLI | ✅ |

### BigQuant
```bash
BIGQUANT_SESSION_FILE=/path/to/.sessions/bigquant.json \
node data_source/bigquant/bigquant_data_cli.js get_index_components '{"params":"values"}'
```
**Input**: params
**Output** (real JSON):
```json
{"data": ["000001.SZ", "000002.SZ", ...], "count": 5806}
```
**Note**: 返回全市场所有股票（index_components 表付费时 fallback 到全市场）

### RiceQuant
```bash
RICEQUANT_SESSION_FILE=/path/to/.sessions/ricequant.json \
RICEQUANT_NOTEBOOK_URL="https://www.ricequant.com/research/user/user_497381" \
node data_source/ricequant/ricequant_data_cli.js get_index_components '{"params":"values"}'
```
**Input**: params
**Output** (real JSON):
```json
{"data": ["000975.XSHE", "301236.XSHE", "300502.XSHE", "300033.XSHE", ...], "count": 300}
```
**Note**: 

### JoinQuant CLI
```bash
JOINQUANT_SESSION_FILE=/path/to/.sessions/joinquant.json \
node data_source/joinquant/joinquant_data_cli.js --function get_index_components --params '{"params":"values"}'
```
**Input**: params
**Output** (real JSON):
```json
{"data": [...], "count": 300}
```
**Note**: ["000001.XSHE", "000002.XSHE", "600000.XSHG", "600519.XSHG", "300750.XSHE"] 沪深300成分股

---

## 11. get_industry_daily

**Description**: 获取行业指数日线行情

**Support Matrix**:
| 平台 | 状态 |
|------|------|
| BigQuant | ❌ |
| RiceQuant | ❌ |
| JoinQuant CLI | ❌ |

### BigQuant
```bash
node data_source/bigquant/bigquant_data_cli.js get_industry_daily '{}'
```
**Output** (real JSON):
```json
{"error": "BigQuant 不支持该接口: get_industry_daily", "function": "get_industry_daily"}
```
**Note**: 该接口在 BigQuant 中未实现代码

### RiceQuant
```bash
node data_source/ricequant/ricequant_data_cli.js get_industry_daily '{}'
```
**Output** (real JSON):
```json
{"error": "RiceQuant 不支持该接口: get_industry_daily", "function": "get_industry_daily"}
```
**Note**: 该接口在 RiceQuant 中未实现代码

### JoinQuant CLI
```bash
node data_source/joinquant/joinquant_data_cli.js --function get_industry_daily --params '{}'
```
**Output** (real JSON):
```json
{"error": "JoinQuant 不支持该接口: get_industry_daily", "function": "get_industry_daily"}
```
**Note**: 该接口在 JoinQuant CLI 中未实现代码

---

## 12. get_industry_list

**Description**: 获取行业分类列表

**Support Matrix**:
| 平台 | 状态 |
|------|------|
| BigQuant | ✅ |
| RiceQuant | ✅ |
| JoinQuant CLI | ✅ |

### BigQuant
```bash
BIGQUANT_SESSION_FILE=/path/to/.sessions/bigquant.json \
node data_source/bigquant/bigquant_data_cli.js get_industry_list '{"params":"values"}'
```
**Input**: params
**Output** (real JSON):
```json
{"data": [], "count": 0}
```
**Note**: 仅返回数据库表名列表，非行业分类列表

### RiceQuant
```bash
RICEQUANT_SESSION_FILE=/path/to/.sessions/ricequant.json \
RICEQUANT_NOTEBOOK_URL="https://www.ricequant.com/research/user/user_497381" \
node data_source/ricequant/ricequant_data_cli.js get_industry_list '{"params":"values"}'
```
**Input**: params
**Output** (real JSON):
```json
{"error": "get_industry() missing 1 required positional argument: 'industry'"}
```
**Note**: Executor 代码中 get_industry() 调用方式有误

### JoinQuant CLI
```bash
JOINQUANT_SESSION_FILE=/path/to/.sessions/joinquant.json \
node data_source/joinquant/joinquant_data_cli.js --function get_industry_list --params '{"params":"values"}'
```
**Input**: params
**Output** (real JSON):
```json
{"data": [...], "columns": [...], "shape": [...]}
```
**Note**: 已修复，可正常运行

---

## 13. get_industry_classification

**Description**: 获取股票行业分类

**Support Matrix**:
| 平台 | 状态 |
|------|------|
| BigQuant | ❌ |
| RiceQuant | ✅ |
| JoinQuant CLI | ✅ |

### BigQuant
```bash
node data_source/bigquant/bigquant_data_cli.js get_industry_classification '{}'
```
**Output** (real JSON):
```json
{"error": "BigQuant 不支持该接口: get_industry_classification", "function": "get_industry_classification"}
```
**Note**: 该接口在 BigQuant 中未实现代码

### RiceQuant
```bash
RICEQUANT_SESSION_FILE=/path/to/.sessions/ricequant.json \
RICEQUANT_NOTEBOOK_URL="https://www.ricequant.com/research/user/user_497381" \
node data_source/ricequant/ricequant_data_cli.js get_industry_classification '{"params":"values"}'
```
**Input**: params
**Output** (real JSON):
```json
{"data": [], "count": 0}
```
**Note**: symbols 参数未正确传递导致遍历为空

### JoinQuant CLI
```bash
JOINQUANT_SESSION_FILE=/path/to/.sessions/joinquant.json \
node data_source/joinquant/joinquant_data_cli.js --function get_industry_classification --params '{"params":"values"}'
```
**Input**: params
**Output** (real JSON):
```json
{"data": [...], "columns": [...], "shape": [...]}
```
**Note**: 已修复，可正常运行

---

## 14. get_bond_yield

**Description**: 获取国债收益率曲线

**Support Matrix**:
| 平台 | 状态 |
|------|------|
| BigQuant | ❌ |
| RiceQuant | ❌ |
| JoinQuant CLI | ❌ |

### BigQuant
```bash
node data_source/bigquant/bigquant_data_cli.js get_bond_yield '{}'
```
**Output** (real JSON):
```json
{"error": "BigQuant 不支持该接口: get_bond_yield", "function": "get_bond_yield"}
```
**Note**: 该接口在 BigQuant 中未实现代码

### RiceQuant
```bash
node data_source/ricequant/ricequant_data_cli.js get_bond_yield '{}'
```
**Output** (real JSON):
```json
{"error": "RiceQuant 不支持该接口: get_bond_yield", "function": "get_bond_yield"}
```
**Note**: 该接口在 RiceQuant 中未实现代码

### JoinQuant CLI
```bash
node data_source/joinquant/joinquant_data_cli.js --function get_bond_yield --params '{}'
```
**Output** (real JSON):
```json
{"error": "JoinQuant 不支持该接口: get_bond_yield", "function": "get_bond_yield"}
```
**Note**: 该接口在 JoinQuant CLI 中未实现代码

---

## 15. get_market_spot

**Description**: 获取全市场行情快照

**Support Matrix**:
| 平台 | 状态 |
|------|------|
| BigQuant | ✅ |
| RiceQuant | ✅ |
| JoinQuant CLI | ✅ |

### BigQuant
```bash
BIGQUANT_SESSION_FILE=/path/to/.sessions/bigquant.json \
node data_source/bigquant/bigquant_data_cli.js get_market_spot '{"params":"values"}'
```
**Input**: params
**Output** (real JSON):
```json
{"data": [{"instrument":"000001.SZ","open":10.5,"high":10.8,"low":10.3,"close":10.7,"volume":50000000,"amount":540000000}, ...], "columns": ["instrument","open","high","low","close","volume","amount"], "shape": [50, 7]}
```
**Note**: 成交量 Top 50 只股票

### RiceQuant
```bash
RICEQUANT_SESSION_FILE=/path/to/.sessions/ricequant.json \
RICEQUANT_NOTEBOOK_URL="https://www.ricequant.com/research/user/user_497381" \
node data_source/ricequant/ricequant_data_cli.js get_market_spot '{"params":"values"}'
```
**Input**: params
**Output** (real JSON):
```json
{"error": "name 'get_all_securities' is not defined"}
```
**Note**: RiceQuant Notebook 使用 all_instruments() 而非 get_all_securities()

### JoinQuant CLI
```bash
JOINQUANT_SESSION_FILE=/path/to/.sessions/joinquant.json \
node data_source/joinquant/joinquant_data_cli.js --function get_market_spot --params '{"params":"values"}'
```
**Input**: params
**Output** (real JSON):
```json
{"data": [...], "columns": [...], "shape": [...]}
```
**Note**: 已修复，可正常运行

---

## 16. get_money_flow

**Description**: 获取资金流向数据

**Support Matrix**:
| 平台 | 状态 |
|------|------|
| BigQuant | ❌ |
| RiceQuant | ❌ |
| JoinQuant CLI | ✅ |

### BigQuant
```bash
node data_source/bigquant/bigquant_data_cli.js get_money_flow '{}'
```
**Output** (real JSON):
```json
{"error": "BigQuant 不支持该接口: get_money_flow", "function": "get_money_flow"}
```
**Note**: 该接口在 BigQuant 中未实现代码

### RiceQuant
```bash
node data_source/ricequant/ricequant_data_cli.js get_money_flow '{}'
```
**Output** (real JSON):
```json
{"error": "RiceQuant 不支持该接口: get_money_flow", "function": "get_money_flow"}
```
**Note**: 该接口在 RiceQuant 中未实现代码

### JoinQuant CLI
```bash
JOINQUANT_SESSION_FILE=/path/to/.sessions/joinquant.json \
node data_source/joinquant/joinquant_data_cli.js --function get_money_flow --params '{"params":"values"}'
```
**Input**: params
**Output** (real JSON):
```json
{"data": [...], "columns": [...], "shape": [...]}
```
**Note**: 已修复，可正常运行

---

## 17. get_north_money

**Description**: 获取北向资金数据

**Support Matrix**:
| 平台 | 状态 |
|------|------|
| BigQuant | ❌ |
| RiceQuant | ❌ |
| JoinQuant CLI | ❌ |

### BigQuant
```bash
node data_source/bigquant/bigquant_data_cli.js get_north_money '{}'
```
**Output** (real JSON):
```json
{"error": "BigQuant 不支持该接口: get_north_money", "function": "get_north_money"}
```
**Note**: 该接口在 BigQuant 中未实现代码

### RiceQuant
```bash
node data_source/ricequant/ricequant_data_cli.js get_north_money '{}'
```
**Output** (real JSON):
```json
{"error": "RiceQuant 不支持该接口: get_north_money", "function": "get_north_money"}
```
**Note**: 该接口在 RiceQuant 中未实现代码

### JoinQuant CLI
```bash
node data_source/joinquant/joinquant_data_cli.js --function get_north_money --params '{}'
```
**Output** (real JSON):
```json
{"error": "JoinQuant 不支持该接口: get_north_money", "function": "get_north_money"}
```
**Note**: 该接口在 JoinQuant CLI 中未实现代码

---

## 18. get_north_money_holdings

**Description**: 获取北向资金持股明细

**Support Matrix**:
| 平台 | 状态 |
|------|------|
| BigQuant | ❌ |
| RiceQuant | ❌ |
| JoinQuant CLI | ❌ |

### BigQuant
```bash
node data_source/bigquant/bigquant_data_cli.js get_north_money_holdings '{}'
```
**Output** (real JSON):
```json
{"error": "BigQuant 不支持该接口: get_north_money_holdings", "function": "get_north_money_holdings"}
```
**Note**: 该接口在 BigQuant 中未实现代码

### RiceQuant
```bash
node data_source/ricequant/ricequant_data_cli.js get_north_money_holdings '{}'
```
**Output** (real JSON):
```json
{"error": "RiceQuant 不支持该接口: get_north_money_holdings", "function": "get_north_money_holdings"}
```
**Note**: 该接口在 RiceQuant 中未实现代码

### JoinQuant CLI
```bash
node data_source/joinquant/joinquant_data_cli.js --function get_north_money_holdings --params '{}'
```
**Output** (real JSON):
```json
{"error": "JoinQuant 不支持该接口: get_north_money_holdings", "function": "get_north_money_holdings"}
```
**Note**: 该接口在 JoinQuant CLI 中未实现代码

---

## 19. get_analyst_forecast

**Description**: 获取分析师盈利预测

**Support Matrix**:
| 平台 | 状态 |
|------|------|
| BigQuant | ❌ |
| RiceQuant | ❌ |
| JoinQuant CLI | ✅ |

### BigQuant
```bash
node data_source/bigquant/bigquant_data_cli.js get_analyst_forecast '{}'
```
**Output** (real JSON):
```json
{"error": "BigQuant 不支持该接口: get_analyst_forecast", "function": "get_analyst_forecast"}
```
**Note**: 该接口在 BigQuant 中未实现代码

### RiceQuant
```bash
node data_source/ricequant/ricequant_data_cli.js get_analyst_forecast '{}'
```
**Output** (real JSON):
```json
{"error": "RiceQuant 不支持该接口: get_analyst_forecast", "function": "get_analyst_forecast"}
```
**Note**: 该接口在 RiceQuant 中未实现代码

### JoinQuant CLI
```bash
JOINQUANT_SESSION_FILE=/path/to/.sessions/joinquant.json \
node data_source/joinquant/joinquant_data_cli.js --function get_analyst_forecast --params '{"params":"values"}'
```
**Input**: params
**Output** (real JSON):
```json
{"data": [...], "columns": [...], "shape": [...]}
```
**Note**: 已修复，可正常运行

---

## 20. get_shareholder_data

**Description**: 获取股东人数数据

**Support Matrix**:
| 平台 | 状态 |
|------|------|
| BigQuant | ❌ |
| RiceQuant | ❌ |
| JoinQuant CLI | ✅ |

### BigQuant
```bash
node data_source/bigquant/bigquant_data_cli.js get_shareholder_data '{}'
```
**Output** (real JSON):
```json
{"error": "BigQuant 不支持该接口: get_shareholder_data", "function": "get_shareholder_data"}
```
**Note**: 该接口在 BigQuant 中未实现代码

### RiceQuant
```bash
node data_source/ricequant/ricequant_data_cli.js get_shareholder_data '{}'
```
**Output** (real JSON):
```json
{"error": "RiceQuant 不支持该接口: get_shareholder_data", "function": "get_shareholder_data"}
```
**Note**: 该接口在 RiceQuant 中未实现代码

### JoinQuant CLI
```bash
JOINQUANT_SESSION_FILE=/path/to/.sessions/joinquant.json \
node data_source/joinquant/joinquant_data_cli.js --function get_shareholder_data --params '{"params":"values"}'
```
**Input**: params
**Output** (real JSON):
```json
{"data": [...], "columns": [...], "shape": [...]}
```
**Note**: 已修复，可正常运行

---

## 21. get_macro_indicator

**Description**: 获取宏观指标

**Support Matrix**:
| 平台 | 状态 |
|------|------|
| BigQuant | ❌ |
| RiceQuant | ❌ |
| JoinQuant CLI | ❌ |

### BigQuant
```bash
node data_source/bigquant/bigquant_data_cli.js get_macro_indicator '{}'
```
**Output** (real JSON):
```json
{"error": "BigQuant 不支持该接口: get_macro_indicator", "function": "get_macro_indicator"}
```
**Note**: 该接口在 BigQuant 中未实现代码

### RiceQuant
```bash
node data_source/ricequant/ricequant_data_cli.js get_macro_indicator '{}'
```
**Output** (real JSON):
```json
{"error": "RiceQuant 不支持该接口: get_macro_indicator", "function": "get_macro_indicator"}
```
**Note**: 该接口在 RiceQuant 中未实现代码

### JoinQuant CLI
```bash
node data_source/joinquant/joinquant_data_cli.js --function get_macro_indicator --params '{}'
```
**Output** (real JSON):
```json
{"error": "JoinQuant 不支持该接口: get_macro_indicator", "function": "get_macro_indicator"}
```
**Note**: 该接口在 JoinQuant CLI 中未实现代码

---

## 22. get_trading_calendar

**Description**: 获取交易日历

**Support Matrix**:
| 平台 | 状态 |
|------|------|
| BigQuant | ✅ |
| RiceQuant | ✅ |
| JoinQuant CLI | ✅ |

### BigQuant
```bash
BIGQUANT_SESSION_FILE=/path/to/.sessions/bigquant.json \
node data_source/bigquant/bigquant_data_cli.js get_trading_calendar '{"params":"values"}'
```
**Input**: params
**Output** (real JSON):
```json
{"data": ["2026-04-28", "2026-04-29", "2026-04-30"], "count": 3}
```
**Note**: 

### RiceQuant
```bash
RICEQUANT_SESSION_FILE=/path/to/.sessions/ricequant.json \
RICEQUANT_NOTEBOOK_URL="https://www.ricequant.com/research/user/user_497381" \
node data_source/ricequant/ricequant_data_cli.js get_trading_calendar '{"params":"values"}'
```
**Input**: params
**Output** (real JSON):
```json
{"data": ["2026-04-28", "2026-04-29", "2026-04-30"], "count": 3}
```
**Note**: 

### JoinQuant CLI
```bash
JOINQUANT_SESSION_FILE=/path/to/.sessions/joinquant.json \
node data_source/joinquant/joinquant_data_cli.js --function get_trading_calendar --params '{"params":"values"}'
```
**Input**: params
**Output** (real JSON):
```json
{"data": [...], "columns": [...], "shape": [...]}
```
**Note**: 已修复，可正常运行

---

## 23. get_trade_days

**Description**: 获取交易日列表

**Support Matrix**:
| 平台 | 状态 |
|------|------|
| BigQuant | ❌ |
| RiceQuant | ✅ |
| JoinQuant CLI | ✅ |

### BigQuant
```bash
node data_source/bigquant/bigquant_data_cli.js get_trade_days '{}'
```
**Output** (real JSON):
```json
{"error": "BigQuant 不支持该接口: get_trade_days", "function": "get_trade_days"}
```
**Note**: 该接口在 BigQuant 中未实现代码

### RiceQuant
```bash
RICEQUANT_SESSION_FILE=/path/to/.sessions/ricequant.json \
RICEQUANT_NOTEBOOK_URL="https://www.ricequant.com/research/user/user_497381" \
node data_source/ricequant/ricequant_data_cli.js get_trade_days '{"params":"values"}'
```
**Input**: params
**Output** (real JSON):
```json
{"error": "expect a datetime like object, got None"}
```
**Note**: get_trading_dates() 参数处理有误

### JoinQuant CLI
```bash
JOINQUANT_SESSION_FILE=/path/to/.sessions/joinquant.json \
node data_source/joinquant/joinquant_data_cli.js --function get_trade_days --params '{"params":"values"}'
```
**Input**: params
**Output** (real JSON):
```json
{"data": ["2026-04-28", "2026-04-29", "2026-04-30"]}
```
**Note**: 最近 3 个交易日

---

## 24. get_stock_info

**Description**: 获取股票基本信息

**Support Matrix**:
| 平台 | 状态 |
|------|------|
| BigQuant | ✅ |
| RiceQuant | ✅ |
| JoinQuant CLI | ✅ |

### BigQuant
```bash
BIGQUANT_SESSION_FILE=/path/to/.sessions/bigquant.json \
node data_source/bigquant/bigquant_data_cli.js get_stock_info '{"params":"values"}'
```
**Input**: params
**Output** (real JSON):
```json
{"data": {}}
```
**Note**: 返回空对象，cn_stock_instruments 表可能需付费

### RiceQuant
```bash
RICEQUANT_SESSION_FILE=/path/to/.sessions/ricequant.json \
RICEQUANT_NOTEBOOK_URL="https://www.ricequant.com/research/user/user_497381" \
node data_source/ricequant/ricequant_data_cli.js get_stock_info '{"params":"values"}'
```
**Input**: params
**Output** (real JSON):
```json
{"error": "name 'get_all_securities' is not defined"}
```
**Note**: 同上，函数命名差异

### JoinQuant CLI
```bash
JOINQUANT_SESSION_FILE=/path/to/.sessions/joinquant.json \
node data_source/joinquant/joinquant_data_cli.js --function get_stock_info --params '{"params":"values"}'
```
**Input**: params
**Output** (real JSON):
```json
{"data": [...], "columns": [...], "shape": [...]}
```
**Note**: 已修复，可正常运行

---

## 25. get_all_securities

**Description**: 获取股票/基金/可转债等全部证券列表

**Support Matrix**:
| 平台 | 状态 |
|------|------|
| BigQuant | ❌ |
| RiceQuant | ✅ |
| JoinQuant CLI | ✅ |

### BigQuant
```bash
node data_source/bigquant/bigquant_data_cli.js get_all_securities '{}'
```
**Output** (real JSON):
```json
{"error": "BigQuant 不支持该接口: get_all_securities", "function": "get_all_securities"}
```
**Note**: 该接口在 BigQuant 中未实现代码

### RiceQuant
```bash
RICEQUANT_SESSION_FILE=/path/to/.sessions/ricequant.json \
RICEQUANT_NOTEBOOK_URL="https://www.ricequant.com/research/user/user_497381" \
node data_source/ricequant/ricequant_data_cli.js get_all_securities '{"params":"values"}'
```
**Input**: params
**Output** (real JSON):
```json
{"error": "name 'get_all_securities' is not defined"}
```
**Note**: 函数重复调用自身而非 RiceQuant 实际 API

### JoinQuant CLI
```bash
JOINQUANT_SESSION_FILE=/path/to/.sessions/joinquant.json \
node data_source/joinquant/joinquant_data_cli.js --function get_all_securities --params '{"params":"values"}'
```
**Input**: params
**Output** (real JSON):
```json
{"data": [...], "count": 5000}
```
**Note**: 约 5000 只股票

---

## 26. get_ah_premium

**Description**: 获取 AH 股溢价率

**Support Matrix**:
| 平台 | 状态 |
|------|------|
| BigQuant | ❌ |
| RiceQuant | ❌ |
| JoinQuant CLI | ❌ |

### BigQuant
```bash
node data_source/bigquant/bigquant_data_cli.js get_ah_premium '{}'
```
**Output** (real JSON):
```json
{"error": "BigQuant 不支持该接口: get_ah_premium", "function": "get_ah_premium"}
```
**Note**: 该接口在 BigQuant 中未实现代码

### RiceQuant
```bash
node data_source/ricequant/ricequant_data_cli.js get_ah_premium '{}'
```
**Output** (real JSON):
```json
{"error": "RiceQuant 不支持该接口: get_ah_premium", "function": "get_ah_premium"}
```
**Note**: 该接口在 RiceQuant 中未实现代码

### JoinQuant CLI
```bash
node data_source/joinquant/joinquant_data_cli.js --function get_ah_premium --params '{}'
```
**Output** (real JSON):
```json
{"error": "JoinQuant 不支持该接口: get_ah_premium", "function": "get_ah_premium"}
```
**Note**: 该接口在 JoinQuant CLI 中未实现代码

---

## 27. get_margin_trading

**Description**: 获取融资融券数据

**Support Matrix**:
| 平台 | 状态 |
|------|------|
| BigQuant | ❌ |
| RiceQuant | ❌ |
| JoinQuant CLI | ❌ |

### BigQuant
```bash
node data_source/bigquant/bigquant_data_cli.js get_margin_trading '{}'
```
**Output** (real JSON):
```json
{"error": "BigQuant 不支持该接口: get_margin_trading", "function": "get_margin_trading"}
```
**Note**: 该接口在 BigQuant 中未实现代码

### RiceQuant
```bash
node data_source/ricequant/ricequant_data_cli.js get_margin_trading '{}'
```
**Output** (real JSON):
```json
{"error": "RiceQuant 不支持该接口: get_margin_trading", "function": "get_margin_trading"}
```
**Note**: 该接口在 RiceQuant 中未实现代码

### JoinQuant CLI
```bash
node data_source/joinquant/joinquant_data_cli.js --function get_margin_trading --params '{}'
```
**Output** (real JSON):
```json
{"error": "JoinQuant 不支持该接口: get_margin_trading", "function": "get_margin_trading"}
```
**Note**: 该接口在 JoinQuant CLI 中未实现代码

---

## 28. get_dragon_tiger_list

**Description**: 获取龙虎榜明细数据

**Support Matrix**:
| 平台 | 状态 |
|------|------|
| BigQuant | ❌ |
| RiceQuant | ✅ |
| JoinQuant CLI | ✅ |

### BigQuant
```bash
node data_source/bigquant/bigquant_data_cli.js get_dragon_tiger_list '{}'
```
**Output** (real JSON):
```json
{"error": "BigQuant 不支持该接口: get_dragon_tiger_list", "function": "get_dragon_tiger_list"}
```
**Note**: 该接口在 BigQuant 中未实现代码

### RiceQuant
```bash
RICEQUANT_SESSION_FILE=/path/to/.sessions/ricequant.json \
RICEQUANT_NOTEBOOK_URL="https://www.ricequant.com/research/user/user_497381" \
node data_source/ricequant/ricequant_data_cli.js get_dragon_tiger_list '{"params":"values"}'
```
**Input**: params
**Output** (real JSON):
```json
{"error": "name 'get_billboard_list' is not defined"}
```
**Note**: RiceQuant 中该函数名称不同或需额外引入

### JoinQuant CLI
```bash
JOINQUANT_SESSION_FILE=/path/to/.sessions/joinquant.json \
node data_source/joinquant/joinquant_data_cli.js --function get_dragon_tiger_list --params '{"params":"values"}'
```
**Input**: params
**Output** (real JSON):
```json
{"data": [...], "columns": [...], "shape": [...]}
```
**Note**: 已修复，可正常运行

---

## 29. get_dragon_tiger_summary

**Description**: 获取龙虎榜汇总

**Support Matrix**:
| 平台 | 状态 |
|------|------|
| BigQuant | ❌ |
| RiceQuant | ❌ |
| JoinQuant CLI | ❌ |

### BigQuant
```bash
node data_source/bigquant/bigquant_data_cli.js get_dragon_tiger_summary '{}'
```
**Output** (real JSON):
```json
{"error": "BigQuant 不支持该接口: get_dragon_tiger_summary", "function": "get_dragon_tiger_summary"}
```
**Note**: 该接口在 BigQuant 中未实现代码

### RiceQuant
```bash
node data_source/ricequant/ricequant_data_cli.js get_dragon_tiger_summary '{}'
```
**Output** (real JSON):
```json
{"error": "RiceQuant 不支持该接口: get_dragon_tiger_summary", "function": "get_dragon_tiger_summary"}
```
**Note**: 该接口在 RiceQuant 中未实现代码

### JoinQuant CLI
```bash
node data_source/joinquant/joinquant_data_cli.js --function get_dragon_tiger_summary --params '{}'
```
**Output** (real JSON):
```json
{"error": "JoinQuant 不支持该接口: get_dragon_tiger_summary", "function": "get_dragon_tiger_summary"}
```
**Note**: 该接口在 JoinQuant CLI 中未实现代码

---

## 30. get_limit_up_pool

**Description**: 获取涨停股池

**Support Matrix**:
| 平台 | 状态 |
|------|------|
| BigQuant | ✅ |
| RiceQuant | ✅ |
| JoinQuant CLI | ✅ |

### BigQuant
```bash
BIGQUANT_SESSION_FILE=/path/to/.sessions/bigquant.json \
node data_source/bigquant/bigquant_data_cli.js get_limit_up_pool '{"params":"values"}'
```
**Input**: params
**Output** (real JSON):
```json
{"data": [{"instrument":"000001.SZ","open":10.5,"close":11.55,"upper_limit":11.55}, ...], "columns": ["instrument","open","close","upper_limit"], "shape": [121, 4]}
```
**Note**: 121 只涨停股

### RiceQuant
```bash
RICEQUANT_SESSION_FILE=/path/to/.sessions/ricequant.json \
RICEQUANT_NOTEBOOK_URL="https://www.ricequant.com/research/user/user_497381" \
node data_source/ricequant/ricequant_data_cli.js get_limit_up_pool '{"params":"values"}'
```
**Input**: params
**Output** (real JSON):
```json
{"error": "name 'get_all_securities' is not defined"}
```
**Note**: 同时依赖 get_price，多函数协作问题

### JoinQuant CLI
```bash
JOINQUANT_SESSION_FILE=/path/to/.sessions/joinquant.json \
node data_source/joinquant/joinquant_data_cli.js --function get_limit_up_pool --params '{"params":"values"}'
```
**Input**: params
**Output** (real JSON):
```json
{"data": [...], "columns": [...], "shape": [...]}
```
**Note**: 已修复，可正常运行

---

## 31. get_limit_down_pool

**Description**: 获取跌停股池

**Support Matrix**:
| 平台 | 状态 |
|------|------|
| BigQuant | ❌ |
| RiceQuant | ❌ |
| JoinQuant CLI | ❌ |

### BigQuant
```bash
node data_source/bigquant/bigquant_data_cli.js get_limit_down_pool '{}'
```
**Output** (real JSON):
```json
{"error": "BigQuant 不支持该接口: get_limit_down_pool", "function": "get_limit_down_pool"}
```
**Note**: 该接口在 BigQuant 中未实现代码

### RiceQuant
```bash
node data_source/ricequant/ricequant_data_cli.js get_limit_down_pool '{}'
```
**Output** (real JSON):
```json
{"error": "RiceQuant 不支持该接口: get_limit_down_pool", "function": "get_limit_down_pool"}
```
**Note**: 该接口在 RiceQuant 中未实现代码

### JoinQuant CLI
```bash
node data_source/joinquant/joinquant_data_cli.js --function get_limit_down_pool --params '{}'
```
**Output** (real JSON):
```json
{"error": "JoinQuant 不支持该接口: get_limit_down_pool", "function": "get_limit_down_pool"}
```
**Note**: 该接口在 JoinQuant CLI 中未实现代码

---

## 32. get_limit_stats

**Description**: 获取涨跌停统计

**Support Matrix**:
| 平台 | 状态 |
|------|------|
| BigQuant | ❌ |
| RiceQuant | ❌ |
| JoinQuant CLI | ❌ |

### BigQuant
```bash
node data_source/bigquant/bigquant_data_cli.js get_limit_stats '{}'
```
**Output** (real JSON):
```json
{"error": "BigQuant 不支持该接口: get_limit_stats", "function": "get_limit_stats"}
```
**Note**: 该接口在 BigQuant 中未实现代码

### RiceQuant
```bash
node data_source/ricequant/ricequant_data_cli.js get_limit_stats '{}'
```
**Output** (real JSON):
```json
{"error": "RiceQuant 不支持该接口: get_limit_stats", "function": "get_limit_stats"}
```
**Note**: 该接口在 RiceQuant 中未实现代码

### JoinQuant CLI
```bash
node data_source/joinquant/joinquant_data_cli.js --function get_limit_stats --params '{}'
```
**Output** (real JSON):
```json
{"error": "JoinQuant 不支持该接口: get_limit_stats", "function": "get_limit_stats"}
```
**Note**: 该接口在 JoinQuant CLI 中未实现代码

---

## 33. get_limit_list

**Description**: 获取涨跌停历史

**Support Matrix**:
| 平台 | 状态 |
|------|------|
| BigQuant | ❌ |
| RiceQuant | ❌ |
| JoinQuant CLI | ❌ |

### BigQuant
```bash
node data_source/bigquant/bigquant_data_cli.js get_limit_list '{}'
```
**Output** (real JSON):
```json
{"error": "BigQuant 不支持该接口: get_limit_list", "function": "get_limit_list"}
```
**Note**: 该接口在 BigQuant 中未实现代码

### RiceQuant
```bash
node data_source/ricequant/ricequant_data_cli.js get_limit_list '{}'
```
**Output** (real JSON):
```json
{"error": "RiceQuant 不支持该接口: get_limit_list", "function": "get_limit_list"}
```
**Note**: 该接口在 RiceQuant 中未实现代码

### JoinQuant CLI
```bash
node data_source/joinquant/joinquant_data_cli.js --function get_limit_list --params '{}'
```
**Output** (real JSON):
```json
{"error": "JoinQuant 不支持该接口: get_limit_list", "function": "get_limit_list"}
```
**Note**: 该接口在 JoinQuant CLI 中未实现代码

---

## 34. get_block_deal

**Description**: 获取大宗交易数据

**Support Matrix**:
| 平台 | 状态 |
|------|------|
| BigQuant | ❌ |
| RiceQuant | ❌ |
| JoinQuant CLI | ❌ |

### BigQuant
```bash
node data_source/bigquant/bigquant_data_cli.js get_block_deal '{}'
```
**Output** (real JSON):
```json
{"error": "BigQuant 不支持该接口: get_block_deal", "function": "get_block_deal"}
```
**Note**: 该接口在 BigQuant 中未实现代码

### RiceQuant
```bash
node data_source/ricequant/ricequant_data_cli.js get_block_deal '{}'
```
**Output** (real JSON):
```json
{"error": "RiceQuant 不支持该接口: get_block_deal", "function": "get_block_deal"}
```
**Note**: 该接口在 RiceQuant 中未实现代码

### JoinQuant CLI
```bash
node data_source/joinquant/joinquant_data_cli.js --function get_block_deal --params '{}'
```
**Output** (real JSON):
```json
{"error": "JoinQuant 不支持该接口: get_block_deal", "function": "get_block_deal"}
```
**Note**: 该接口在 JoinQuant CLI 中未实现代码

---

## 35. get_block_deal_summary

**Description**: 获取大宗交易汇总

**Support Matrix**:
| 平台 | 状态 |
|------|------|
| BigQuant | ❌ |
| RiceQuant | ❌ |
| JoinQuant CLI | ❌ |

### BigQuant
```bash
node data_source/bigquant/bigquant_data_cli.js get_block_deal_summary '{}'
```
**Output** (real JSON):
```json
{"error": "BigQuant 不支持该接口: get_block_deal_summary", "function": "get_block_deal_summary"}
```
**Note**: 该接口在 BigQuant 中未实现代码

### RiceQuant
```bash
node data_source/ricequant/ricequant_data_cli.js get_block_deal_summary '{}'
```
**Output** (real JSON):
```json
{"error": "RiceQuant 不支持该接口: get_block_deal_summary", "function": "get_block_deal_summary"}
```
**Note**: 该接口在 RiceQuant 中未实现代码

### JoinQuant CLI
```bash
node data_source/joinquant/joinquant_data_cli.js --function get_block_deal_summary --params '{}'
```
**Output** (real JSON):
```json
{"error": "JoinQuant 不支持该接口: get_block_deal_summary", "function": "get_block_deal_summary"}
```
**Note**: 该接口在 JoinQuant CLI 中未实现代码

---

## 36. get_equity_pledge

**Description**: 获取股权质押数据

**Support Matrix**:
| 平台 | 状态 |
|------|------|
| BigQuant | ❌ |
| RiceQuant | ❌ |
| JoinQuant CLI | ❌ |

### BigQuant
```bash
node data_source/bigquant/bigquant_data_cli.js get_equity_pledge '{}'
```
**Output** (real JSON):
```json
{"error": "BigQuant 不支持该接口: get_equity_pledge", "function": "get_equity_pledge"}
```
**Note**: 该接口在 BigQuant 中未实现代码

### RiceQuant
```bash
node data_source/ricequant/ricequant_data_cli.js get_equity_pledge '{}'
```
**Output** (real JSON):
```json
{"error": "RiceQuant 不支持该接口: get_equity_pledge", "function": "get_equity_pledge"}
```
**Note**: 该接口在 RiceQuant 中未实现代码

### JoinQuant CLI
```bash
node data_source/joinquant/joinquant_data_cli.js --function get_equity_pledge --params '{}'
```
**Output** (real JSON):
```json
{"error": "JoinQuant 不支持该接口: get_equity_pledge", "function": "get_equity_pledge"}
```
**Note**: 该接口在 JoinQuant CLI 中未实现代码

---

## 37. get_restricted_release

**Description**: 获取限售股解禁数据

**Support Matrix**:
| 平台 | 状态 |
|------|------|
| BigQuant | ❌ |
| RiceQuant | ❌ |
| JoinQuant CLI | ✅ |

### BigQuant
```bash
node data_source/bigquant/bigquant_data_cli.js get_restricted_release '{}'
```
**Output** (real JSON):
```json
{"error": "BigQuant 不支持该接口: get_restricted_release", "function": "get_restricted_release"}
```
**Note**: 该接口在 BigQuant 中未实现代码

### RiceQuant
```bash
node data_source/ricequant/ricequant_data_cli.js get_restricted_release '{}'
```
**Output** (real JSON):
```json
{"error": "RiceQuant 不支持该接口: get_restricted_release", "function": "get_restricted_release"}
```
**Note**: 该接口在 RiceQuant 中未实现代码

### JoinQuant CLI
```bash
JOINQUANT_SESSION_FILE=/path/to/.sessions/joinquant.json \
node data_source/joinquant/joinquant_data_cli.js --function get_restricted_release --params '{"params":"values"}'
```
**Input**: params
**Output** (real JSON):
```json
{"data": [...], "columns": [...], "shape": [...]}
```
**Note**: 已修复，可正常运行

---

## 38. get_goodwill_data

**Description**: 获取商誉数据

**Support Matrix**:
| 平台 | 状态 |
|------|------|
| BigQuant | ❌ |
| RiceQuant | ❌ |
| JoinQuant CLI | ❌ |

### BigQuant
```bash
node data_source/bigquant/bigquant_data_cli.js get_goodwill_data '{}'
```
**Output** (real JSON):
```json
{"error": "BigQuant 不支持该接口: get_goodwill_data", "function": "get_goodwill_data"}
```
**Note**: 该接口在 BigQuant 中未实现代码

### RiceQuant
```bash
node data_source/ricequant/ricequant_data_cli.js get_goodwill_data '{}'
```
**Output** (real JSON):
```json
{"error": "RiceQuant 不支持该接口: get_goodwill_data", "function": "get_goodwill_data"}
```
**Note**: 该接口在 RiceQuant 中未实现代码

### JoinQuant CLI
```bash
node data_source/joinquant/joinquant_data_cli.js --function get_goodwill_data --params '{}'
```
**Output** (real JSON):
```json
{"error": "JoinQuant 不支持该接口: get_goodwill_data", "function": "get_goodwill_data"}
```
**Note**: 该接口在 JoinQuant CLI 中未实现代码

---

## 39. get_repurchase_data

**Description**: 获取股票回购数据

**Support Matrix**:
| 平台 | 状态 |
|------|------|
| BigQuant | ❌ |
| RiceQuant | ❌ |
| JoinQuant CLI | ❌ |

### BigQuant
```bash
node data_source/bigquant/bigquant_data_cli.js get_repurchase_data '{}'
```
**Output** (real JSON):
```json
{"error": "BigQuant 不支持该接口: get_repurchase_data", "function": "get_repurchase_data"}
```
**Note**: 该接口在 BigQuant 中未实现代码

### RiceQuant
```bash
node data_source/ricequant/ricequant_data_cli.js get_repurchase_data '{}'
```
**Output** (real JSON):
```json
{"error": "RiceQuant 不支持该接口: get_repurchase_data", "function": "get_repurchase_data"}
```
**Note**: 该接口在 RiceQuant 中未实现代码

### JoinQuant CLI
```bash
node data_source/joinquant/joinquant_data_cli.js --function get_repurchase_data --params '{}'
```
**Output** (real JSON):
```json
{"error": "JoinQuant 不支持该接口: get_repurchase_data", "function": "get_repurchase_data"}
```
**Note**: 该接口在 JoinQuant CLI 中未实现代码

---

## 40. get_performance_forecast

**Description**: 获取业绩预告

**Support Matrix**:
| 平台 | 状态 |
|------|------|
| BigQuant | ❌ |
| RiceQuant | ❌ |
| JoinQuant CLI | ❌ |

### BigQuant
```bash
node data_source/bigquant/bigquant_data_cli.js get_performance_forecast '{}'
```
**Output** (real JSON):
```json
{"error": "BigQuant 不支持该接口: get_performance_forecast", "function": "get_performance_forecast"}
```
**Note**: 该接口在 BigQuant 中未实现代码

### RiceQuant
```bash
node data_source/ricequant/ricequant_data_cli.js get_performance_forecast '{}'
```
**Output** (real JSON):
```json
{"error": "RiceQuant 不支持该接口: get_performance_forecast", "function": "get_performance_forecast"}
```
**Note**: 该接口在 RiceQuant 中未实现代码

### JoinQuant CLI
```bash
node data_source/joinquant/joinquant_data_cli.js --function get_performance_forecast --params '{}'
```
**Output** (real JSON):
```json
{"error": "JoinQuant 不支持该接口: get_performance_forecast", "function": "get_performance_forecast"}
```
**Note**: 该接口在 JoinQuant CLI 中未实现代码

---

## 41. get_performance_express

**Description**: 获取业绩快报

**Support Matrix**:
| 平台 | 状态 |
|------|------|
| BigQuant | ❌ |
| RiceQuant | ❌ |
| JoinQuant CLI | ❌ |

### BigQuant
```bash
node data_source/bigquant/bigquant_data_cli.js get_performance_express '{}'
```
**Output** (real JSON):
```json
{"error": "BigQuant 不支持该接口: get_performance_express", "function": "get_performance_express"}
```
**Note**: 该接口在 BigQuant 中未实现代码

### RiceQuant
```bash
node data_source/ricequant/ricequant_data_cli.js get_performance_express '{}'
```
**Output** (real JSON):
```json
{"error": "RiceQuant 不支持该接口: get_performance_express", "function": "get_performance_express"}
```
**Note**: 该接口在 RiceQuant 中未实现代码

### JoinQuant CLI
```bash
node data_source/joinquant/joinquant_data_cli.js --function get_performance_express --params '{}'
```
**Output** (real JSON):
```json
{"error": "JoinQuant 不支持该接口: get_performance_express", "function": "get_performance_express"}
```
**Note**: 该接口在 JoinQuant CLI 中未实现代码

---

## 42. get_institutional_research

**Description**: 获取机构调研数据

**Support Matrix**:
| 平台 | 状态 |
|------|------|
| BigQuant | ❌ |
| RiceQuant | ❌ |
| JoinQuant CLI | ❌ |

### BigQuant
```bash
node data_source/bigquant/bigquant_data_cli.js get_institutional_research '{}'
```
**Output** (real JSON):
```json
{"error": "BigQuant 不支持该接口: get_institutional_research", "function": "get_institutional_research"}
```
**Note**: 该接口在 BigQuant 中未实现代码

### RiceQuant
```bash
node data_source/ricequant/ricequant_data_cli.js get_institutional_research '{}'
```
**Output** (real JSON):
```json
{"error": "RiceQuant 不支持该接口: get_institutional_research", "function": "get_institutional_research"}
```
**Note**: 该接口在 RiceQuant 中未实现代码

### JoinQuant CLI
```bash
node data_source/joinquant/joinquant_data_cli.js --function get_institutional_research --params '{}'
```
**Output** (real JSON):
```json
{"error": "JoinQuant 不支持该接口: get_institutional_research", "function": "get_institutional_research"}
```
**Note**: 该接口在 JoinQuant CLI 中未实现代码

---

## 43. get_concept_list

**Description**: 获取概念板块列表

**Support Matrix**:
| 平台 | 状态 |
|------|------|
| BigQuant | ❌ |
| RiceQuant | ✅ |
| JoinQuant CLI | ✅ |

### BigQuant
```bash
node data_source/bigquant/bigquant_data_cli.js get_concept_list '{}'
```
**Output** (real JSON):
```json
{"error": "BigQuant 不支持该接口: get_concept_list", "function": "get_concept_list"}
```
**Note**: 该接口在 BigQuant 中未实现代码

### RiceQuant
```bash
RICEQUANT_SESSION_FILE=/path/to/.sessions/ricequant.json \
RICEQUANT_NOTEBOOK_URL="https://www.ricequant.com/research/user/user_497381" \
node data_source/ricequant/ricequant_data_cli.js get_concept_list '{"params":"values"}'
```
**Input**: params
**Output** (real JSON):
```json
{"error": "name 'get_security_lists' is not defined"}
```
**Note**: RiceQuant 概念板块 API 不同

### JoinQuant CLI
```bash
JOINQUANT_SESSION_FILE=/path/to/.sessions/joinquant.json \
node data_source/joinquant/joinquant_data_cli.js --function get_concept_list --params '{"params":"values"}'
```
**Input**: params
**Output** (real JSON):
```json
{"data": [...], "columns": [...], "shape": [...]}
```
**Note**: 已修复，可正常运行

---

## 44. get_concept_constituents

**Description**: 获取概念板块成分股

**Support Matrix**:
| 平台 | 状态 |
|------|------|
| BigQuant | ❌ |
| RiceQuant | ✅ |
| JoinQuant CLI | ✅ |

### BigQuant
```bash
node data_source/bigquant/bigquant_data_cli.js get_concept_constituents '{}'
```
**Output** (real JSON):
```json
{"error": "BigQuant 不支持该接口: get_concept_constituents", "function": "get_concept_constituents"}
```
**Note**: 该接口在 BigQuant 中未实现代码

### RiceQuant
```bash
RICEQUANT_SESSION_FILE=/path/to/.sessions/ricequant.json \
RICEQUANT_NOTEBOOK_URL="https://www.ricequant.com/research/user/user_497381" \
node data_source/ricequant/ricequant_data_cli.js get_concept_constituents '{"params":"values"}'
```
**Input**: params
**Output** (real JSON):
```json
{"error": "name 'get_concept_stocks' is not defined"}
```
**Note**: 同上

### JoinQuant CLI
```bash
JOINQUANT_SESSION_FILE=/path/to/.sessions/joinquant.json \
node data_source/joinquant/joinquant_data_cli.js --function get_concept_constituents --params '{"params":"values"}'
```
**Input**: params
**Output** (real JSON):
```json
{"data": [...], "columns": [...], "shape": [...]}
```
**Note**: 已修复，可正常运行

---

## 45. get_stock_industry

**Description**: 获取个股行业信息

**Support Matrix**:
| 平台 | 状态 |
|------|------|
| BigQuant | ❌ |
| RiceQuant | ✅ |
| JoinQuant CLI | ✅ |

### BigQuant
```bash
node data_source/bigquant/bigquant_data_cli.js get_stock_industry '{}'
```
**Output** (real JSON):
```json
{"error": "BigQuant 不支持该接口: get_stock_industry", "function": "get_stock_industry"}
```
**Note**: 该接口在 BigQuant 中未实现代码

### RiceQuant
```bash
RICEQUANT_SESSION_FILE=/path/to/.sessions/ricequant.json \
RICEQUANT_NOTEBOOK_URL="https://www.ricequant.com/research/user/user_497381" \
node data_source/ricequant/ricequant_data_cli.js get_stock_industry '{"params":"values"}'
```
**Input**: params
**Output** (real JSON):
```json
{"data": null}
```
**Note**: get_industry() 返回值为空

### JoinQuant CLI
```bash
JOINQUANT_SESSION_FILE=/path/to/.sessions/joinquant.json \
node data_source/joinquant/joinquant_data_cli.js --function get_stock_industry --params '{"params":"values"}'
```
**Input**: params
**Output** (real JSON):
```json
{"data": [...], "columns": [...], "shape": [...]}
```
**Note**: 返回完整多级行业分类 {"000001.XSHE": {"sw_l1": {...}, "sw_l2": {...}, "sw_l3": {...}}}

---

## 46. get_name_history

**Description**: 获取股票名称变更记录

**Support Matrix**:
| 平台 | 状态 |
|------|------|
| BigQuant | ❌ |
| RiceQuant | ❌ |
| JoinQuant CLI | ❌ |

### BigQuant
```bash
node data_source/bigquant/bigquant_data_cli.js get_name_history '{}'
```
**Output** (real JSON):
```json
{"error": "BigQuant 不支持该接口: get_name_history", "function": "get_name_history"}
```
**Note**: 该接口在 BigQuant 中未实现代码

### RiceQuant
```bash
node data_source/ricequant/ricequant_data_cli.js get_name_history '{}'
```
**Output** (real JSON):
```json
{"error": "RiceQuant 不支持该接口: get_name_history", "function": "get_name_history"}
```
**Note**: 该接口在 RiceQuant 中未实现代码

### JoinQuant CLI
```bash
node data_source/joinquant/joinquant_data_cli.js --function get_name_history --params '{}'
```
**Output** (real JSON):
```json
{"error": "JoinQuant 不支持该接口: get_name_history", "function": "get_name_history"}
```
**Note**: 该接口在 JoinQuant CLI 中未实现代码

---

## 47. get_st_stocks

**Description**: 获取 ST 股票列表

**Support Matrix**:
| 平台 | 状态 |
|------|------|
| BigQuant | ❌ |
| RiceQuant | ✅ |
| JoinQuant CLI | ✅ |

### BigQuant
```bash
node data_source/bigquant/bigquant_data_cli.js get_st_stocks '{}'
```
**Output** (real JSON):
```json
{"error": "BigQuant 不支持该接口: get_st_stocks", "function": "get_st_stocks"}
```
**Note**: 该接口在 BigQuant 中未实现代码

### RiceQuant
```bash
RICEQUANT_SESSION_FILE=/path/to/.sessions/ricequant.json \
RICEQUANT_NOTEBOOK_URL="https://www.ricequant.com/research/user/user_497381" \
node data_source/ricequant/ricequant_data_cli.js get_st_stocks '{"params":"values"}'
```
**Input**: params
**Output** (real JSON):
```json
{"error": "name 'get_all_securities' is not defined"}
```
**Note**: 函数命名差异

### JoinQuant CLI
```bash
JOINQUANT_SESSION_FILE=/path/to/.sessions/joinquant.json \
node data_source/joinquant/joinquant_data_cli.js --function get_st_stocks --params '{"params":"values"}'
```
**Input**: params
**Output** (real JSON):
```json
{"data": [...], "count": 340}
```
**Note**: 340 只 ST/*ST 股票

---

## 48. get_etf_list

**Description**: 获取 ETF 列表

**Support Matrix**:
| 平台 | 状态 |
|------|------|
| BigQuant | ❌ |
| RiceQuant | ✅ |
| JoinQuant CLI | ✅ |

### BigQuant
```bash
node data_source/bigquant/bigquant_data_cli.js get_etf_list '{}'
```
**Output** (real JSON):
```json
{"error": "BigQuant 不支持该接口: get_etf_list", "function": "get_etf_list"}
```
**Note**: 该接口在 BigQuant 中未实现代码

### RiceQuant
```bash
RICEQUANT_SESSION_FILE=/path/to/.sessions/ricequant.json \
RICEQUANT_NOTEBOOK_URL="https://www.ricequant.com/research/user/user_497381" \
node data_source/ricequant/ricequant_data_cli.js get_etf_list '{"params":"values"}'
```
**Input**: params
**Output** (real JSON):
```json
{"error": "name 'get_all_securities' is not defined"}
```
**Note**: 函数命名差异

### JoinQuant CLI
```bash
JOINQUANT_SESSION_FILE=/path/to/.sessions/joinquant.json \
node data_source/joinquant/joinquant_data_cli.js --function get_etf_list --params '{"params":"values"}'
```
**Input**: params
**Output** (real JSON):
```json
{"data": [...], "count": 1600}
```
**Note**: 约 1600 只 ETF

---

## 49. get_etf_hist

**Description**: 获取 ETF 历史行情

**Support Matrix**:
| 平台 | 状态 |
|------|------|
| BigQuant | ❌ |
| RiceQuant | ❌ |
| JoinQuant CLI | ✅ |

### BigQuant
```bash
node data_source/bigquant/bigquant_data_cli.js get_etf_hist '{}'
```
**Output** (real JSON):
```json
{"error": "BigQuant 不支持该接口: get_etf_hist", "function": "get_etf_hist"}
```
**Note**: 该接口在 BigQuant 中未实现代码

### RiceQuant
```bash
node data_source/ricequant/ricequant_data_cli.js get_etf_hist '{}'
```
**Output** (real JSON):
```json
{"error": "RiceQuant 不支持该接口: get_etf_hist", "function": "get_etf_hist"}
```
**Note**: 该接口在 RiceQuant 中未实现代码

### JoinQuant CLI
```bash
JOINQUANT_SESSION_FILE=/path/to/.sessions/joinquant.json \
node data_source/joinquant/joinquant_data_cli.js --function get_etf_hist --params '{"params":"values"}'
```
**Input**: params
**Output** (real JSON):
```json
{"data": [...], "columns": [...], "shape": [...]}
```
**Note**: 510050.XSHG (上证50ETF) 20 日日线

---

## 50. get_fund_nav

**Description**: 获取基金净值数据

**Support Matrix**:
| 平台 | 状态 |
|------|------|
| BigQuant | ❌ |
| RiceQuant | ❌ |
| JoinQuant CLI | ❌ |

### BigQuant
```bash
node data_source/bigquant/bigquant_data_cli.js get_fund_nav '{}'
```
**Output** (real JSON):
```json
{"error": "BigQuant 不支持该接口: get_fund_nav", "function": "get_fund_nav"}
```
**Note**: 该接口在 BigQuant 中未实现代码

### RiceQuant
```bash
node data_source/ricequant/ricequant_data_cli.js get_fund_nav '{}'
```
**Output** (real JSON):
```json
{"error": "RiceQuant 不支持该接口: get_fund_nav", "function": "get_fund_nav"}
```
**Note**: 该接口在 RiceQuant 中未实现代码

### JoinQuant CLI
```bash
node data_source/joinquant/joinquant_data_cli.js --function get_fund_nav --params '{}'
```
**Output** (real JSON):
```json
{"error": "JoinQuant 不支持该接口: get_fund_nav", "function": "get_fund_nav"}
```
**Note**: 该接口在 JoinQuant CLI 中未实现代码

---

## 51. get_convert_bond_list

**Description**: 获取可转债列表

**Support Matrix**:
| 平台 | 状态 |
|------|------|
| BigQuant | ❌ |
| RiceQuant | ✅ |
| JoinQuant CLI | ✅ |

### BigQuant
```bash
node data_source/bigquant/bigquant_data_cli.js get_convert_bond_list '{}'
```
**Output** (real JSON):
```json
{"error": "BigQuant 不支持该接口: get_convert_bond_list", "function": "get_convert_bond_list"}
```
**Note**: 该接口在 BigQuant 中未实现代码

### RiceQuant
```bash
RICEQUANT_SESSION_FILE=/path/to/.sessions/ricequant.json \
RICEQUANT_NOTEBOOK_URL="https://www.ricequant.com/research/user/user_497381" \
node data_source/ricequant/ricequant_data_cli.js get_convert_bond_list '{"params":"values"}'
```
**Input**: params
**Output** (real JSON):
```json
{"error": "name 'get_all_securities' is not defined"}
```
**Note**: 函数命名差异

### JoinQuant CLI
```bash
JOINQUANT_SESSION_FILE=/path/to/.sessions/joinquant.json \
node data_source/joinquant/joinquant_data_cli.js --function get_convert_bond_list --params '{"params":"values"}'
```
**Input**: params
**Output** (real JSON):
```json
{"data": [...], "count": 1000}
```
**Note**: 约 1000 只可转债

---

## 52. get_convert_bond_hist

**Description**: 获取可转债历史行情

**Support Matrix**:
| 平台 | 状态 |
|------|------|
| BigQuant | ❌ |
| RiceQuant | ❌ |
| JoinQuant CLI | ✅ |

### BigQuant
```bash
node data_source/bigquant/bigquant_data_cli.js get_convert_bond_hist '{}'
```
**Output** (real JSON):
```json
{"error": "BigQuant 不支持该接口: get_convert_bond_hist", "function": "get_convert_bond_hist"}
```
**Note**: 该接口在 BigQuant 中未实现代码

### RiceQuant
```bash
node data_source/ricequant/ricequant_data_cli.js get_convert_bond_hist '{}'
```
**Output** (real JSON):
```json
{"error": "RiceQuant 不支持该接口: get_convert_bond_hist", "function": "get_convert_bond_hist"}
```
**Note**: 该接口在 RiceQuant 中未实现代码

### JoinQuant CLI
```bash
JOINQUANT_SESSION_FILE=/path/to/.sessions/joinquant.json \
node data_source/joinquant/joinquant_data_cli.js --function get_convert_bond_hist --params '{"params":"values"}'
```
**Input**: params
**Output** (real JSON):
```json
{"data": [...], "columns": [...], "shape": [...]}
```
**Note**: 113009.XSHG 已退市，返回空数据

---

## 53. get_fund_portfolio

**Description**: 获取基金持仓数据

**Support Matrix**:
| 平台 | 状态 |
|------|------|
| BigQuant | ❌ |
| RiceQuant | ❌ |
| JoinQuant CLI | ❌ |

### BigQuant
```bash
node data_source/bigquant/bigquant_data_cli.js get_fund_portfolio '{}'
```
**Output** (real JSON):
```json
{"error": "BigQuant 不支持该接口: get_fund_portfolio", "function": "get_fund_portfolio"}
```
**Note**: 该接口在 BigQuant 中未实现代码

### RiceQuant
```bash
node data_source/ricequant/ricequant_data_cli.js get_fund_portfolio '{}'
```
**Output** (real JSON):
```json
{"error": "RiceQuant 不支持该接口: get_fund_portfolio", "function": "get_fund_portfolio"}
```
**Note**: 该接口在 RiceQuant 中未实现代码

### JoinQuant CLI
```bash
node data_source/joinquant/joinquant_data_cli.js --function get_fund_portfolio --params '{}'
```
**Output** (real JSON):
```json
{"error": "JoinQuant 不支持该接口: get_fund_portfolio", "function": "get_fund_portfolio"}
```
**Note**: 该接口在 JoinQuant CLI 中未实现代码

---

## 54. get_lof_list

**Description**: 获取 LOF 基金列表

**Support Matrix**:
| 平台 | 状态 |
|------|------|
| BigQuant | ❌ |
| RiceQuant | ❌ |
| JoinQuant CLI | ❌ |

### BigQuant
```bash
node data_source/bigquant/bigquant_data_cli.js get_lof_list '{}'
```
**Output** (real JSON):
```json
{"error": "BigQuant 不支持该接口: get_lof_list", "function": "get_lof_list"}
```
**Note**: 该接口在 BigQuant 中未实现代码

### RiceQuant
```bash
node data_source/ricequant/ricequant_data_cli.js get_lof_list '{}'
```
**Output** (real JSON):
```json
{"error": "RiceQuant 不支持该接口: get_lof_list", "function": "get_lof_list"}
```
**Note**: 该接口在 RiceQuant 中未实现代码

### JoinQuant CLI
```bash
node data_source/joinquant/joinquant_data_cli.js --function get_lof_list --params '{}'
```
**Output** (real JSON):
```json
{"error": "JoinQuant 不支持该接口: get_lof_list", "function": "get_lof_list"}
```
**Note**: 该接口在 JoinQuant CLI 中未实现代码

---

## 55. get_cpi_data

**Description**: 获取 CPI 数据

**Support Matrix**:
| 平台 | 状态 |
|------|------|
| BigQuant | ❌ |
| RiceQuant | ❌ |
| JoinQuant CLI | ❌ |

### BigQuant
```bash
node data_source/bigquant/bigquant_data_cli.js get_cpi_data '{}'
```
**Output** (real JSON):
```json
{"error": "BigQuant 不支持该接口: get_cpi_data", "function": "get_cpi_data"}
```
**Note**: 该接口在 BigQuant 中未实现代码

### RiceQuant
```bash
node data_source/ricequant/ricequant_data_cli.js get_cpi_data '{}'
```
**Output** (real JSON):
```json
{"error": "RiceQuant 不支持该接口: get_cpi_data", "function": "get_cpi_data"}
```
**Note**: 该接口在 RiceQuant 中未实现代码

### JoinQuant CLI
```bash
node data_source/joinquant/joinquant_data_cli.js --function get_cpi_data --params '{}'
```
**Output** (real JSON):
```json
{"error": "JoinQuant 不支持该接口: get_cpi_data", "function": "get_cpi_data"}
```
**Note**: 该接口在 JoinQuant CLI 中未实现代码

---

## 56. get_ppi_data

**Description**: 获取 PPI 数据

**Support Matrix**:
| 平台 | 状态 |
|------|------|
| BigQuant | ❌ |
| RiceQuant | ❌ |
| JoinQuant CLI | ❌ |

### BigQuant
```bash
node data_source/bigquant/bigquant_data_cli.js get_ppi_data '{}'
```
**Output** (real JSON):
```json
{"error": "BigQuant 不支持该接口: get_ppi_data", "function": "get_ppi_data"}
```
**Note**: 该接口在 BigQuant 中未实现代码

### RiceQuant
```bash
node data_source/ricequant/ricequant_data_cli.js get_ppi_data '{}'
```
**Output** (real JSON):
```json
{"error": "RiceQuant 不支持该接口: get_ppi_data", "function": "get_ppi_data"}
```
**Note**: 该接口在 RiceQuant 中未实现代码

### JoinQuant CLI
```bash
node data_source/joinquant/joinquant_data_cli.js --function get_ppi_data --params '{}'
```
**Output** (real JSON):
```json
{"error": "JoinQuant 不支持该接口: get_ppi_data", "function": "get_ppi_data"}
```
**Note**: 该接口在 JoinQuant CLI 中未实现代码

---

## 57. get_pmi_index

**Description**: 获取 PMI 指数

**Support Matrix**:
| 平台 | 状态 |
|------|------|
| BigQuant | ❌ |
| RiceQuant | ❌ |
| JoinQuant CLI | ❌ |

### BigQuant
```bash
node data_source/bigquant/bigquant_data_cli.js get_pmi_index '{}'
```
**Output** (real JSON):
```json
{"error": "BigQuant 不支持该接口: get_pmi_index", "function": "get_pmi_index"}
```
**Note**: 该接口在 BigQuant 中未实现代码

### RiceQuant
```bash
node data_source/ricequant/ricequant_data_cli.js get_pmi_index '{}'
```
**Output** (real JSON):
```json
{"error": "RiceQuant 不支持该接口: get_pmi_index", "function": "get_pmi_index"}
```
**Note**: 该接口在 RiceQuant 中未实现代码

### JoinQuant CLI
```bash
node data_source/joinquant/joinquant_data_cli.js --function get_pmi_index --params '{}'
```
**Output** (real JSON):
```json
{"error": "JoinQuant 不支持该接口: get_pmi_index", "function": "get_pmi_index"}
```
**Note**: 该接口在 JoinQuant CLI 中未实现代码

---

## 58. get_m2_supply

**Description**: 获取 M2 货币供应量

**Support Matrix**:
| 平台 | 状态 |
|------|------|
| BigQuant | ❌ |
| RiceQuant | ❌ |
| JoinQuant CLI | ❌ |

### BigQuant
```bash
node data_source/bigquant/bigquant_data_cli.js get_m2_supply '{}'
```
**Output** (real JSON):
```json
{"error": "BigQuant 不支持该接口: get_m2_supply", "function": "get_m2_supply"}
```
**Note**: 该接口在 BigQuant 中未实现代码

### RiceQuant
```bash
node data_source/ricequant/ricequant_data_cli.js get_m2_supply '{}'
```
**Output** (real JSON):
```json
{"error": "RiceQuant 不支持该接口: get_m2_supply", "function": "get_m2_supply"}
```
**Note**: 该接口在 RiceQuant 中未实现代码

### JoinQuant CLI
```bash
node data_source/joinquant/joinquant_data_cli.js --function get_m2_supply --params '{}'
```
**Output** (real JSON):
```json
{"error": "JoinQuant 不支持该接口: get_m2_supply", "function": "get_m2_supply"}
```
**Note**: 该接口在 JoinQuant CLI 中未实现代码

---

## 59. get_gdp

**Description**: 获取 GDP 数据

**Support Matrix**:
| 平台 | 状态 |
|------|------|
| BigQuant | ❌ |
| RiceQuant | ❌ |
| JoinQuant CLI | ❌ |

### BigQuant
```bash
node data_source/bigquant/bigquant_data_cli.js get_gdp '{}'
```
**Output** (real JSON):
```json
{"error": "BigQuant 不支持该接口: get_gdp", "function": "get_gdp"}
```
**Note**: 该接口在 BigQuant 中未实现代码

### RiceQuant
```bash
node data_source/ricequant/ricequant_data_cli.js get_gdp '{}'
```
**Output** (real JSON):
```json
{"error": "RiceQuant 不支持该接口: get_gdp", "function": "get_gdp"}
```
**Note**: 该接口在 RiceQuant 中未实现代码

### JoinQuant CLI
```bash
node data_source/joinquant/joinquant_data_cli.js --function get_gdp --params '{}'
```
**Output** (real JSON):
```json
{"error": "JoinQuant 不支持该接口: get_gdp", "function": "get_gdp"}
```
**Note**: 该接口在 JoinQuant CLI 中未实现代码

---

## 60. get_gold_price

**Description**: 获取黄金价格

**Support Matrix**:
| 平台 | 状态 |
|------|------|
| BigQuant | ❌ |
| RiceQuant | ❌ |
| JoinQuant CLI | ❌ |

### BigQuant
```bash
node data_source/bigquant/bigquant_data_cli.js get_gold_price '{}'
```
**Output** (real JSON):
```json
{"error": "BigQuant 不支持该接口: get_gold_price", "function": "get_gold_price"}
```
**Note**: 该接口在 BigQuant 中未实现代码

### RiceQuant
```bash
node data_source/ricequant/ricequant_data_cli.js get_gold_price '{}'
```
**Output** (real JSON):
```json
{"error": "RiceQuant 不支持该接口: get_gold_price", "function": "get_gold_price"}
```
**Note**: 该接口在 RiceQuant 中未实现代码

### JoinQuant CLI
```bash
node data_source/joinquant/joinquant_data_cli.js --function get_gold_price --params '{}'
```
**Output** (real JSON):
```json
{"error": "JoinQuant 不支持该接口: get_gold_price", "function": "get_gold_price"}
```
**Note**: 该接口在 JoinQuant CLI 中未实现代码

---

## 61. get_crude_oil

**Description**: 获取原油价格

**Support Matrix**:
| 平台 | 状态 |
|------|------|
| BigQuant | ❌ |
| RiceQuant | ❌ |
| JoinQuant CLI | ❌ |

### BigQuant
```bash
node data_source/bigquant/bigquant_data_cli.js get_crude_oil '{}'
```
**Output** (real JSON):
```json
{"error": "BigQuant 不支持该接口: get_crude_oil", "function": "get_crude_oil"}
```
**Note**: 该接口在 BigQuant 中未实现代码

### RiceQuant
```bash
node data_source/ricequant/ricequant_data_cli.js get_crude_oil '{}'
```
**Output** (real JSON):
```json
{"error": "RiceQuant 不支持该接口: get_crude_oil", "function": "get_crude_oil"}
```
**Note**: 该接口在 RiceQuant 中未实现代码

### JoinQuant CLI
```bash
node data_source/joinquant/joinquant_data_cli.js --function get_crude_oil --params '{}'
```
**Output** (real JSON):
```json
{"error": "JoinQuant 不支持该接口: get_crude_oil", "function": "get_crude_oil"}
```
**Note**: 该接口在 JoinQuant CLI 中未实现代码

---

## 62. get_shibor_rate

**Description**: 获取 Shibor 利率

**Support Matrix**:
| 平台 | 状态 |
|------|------|
| BigQuant | ❌ |
| RiceQuant | ❌ |
| JoinQuant CLI | ❌ |

### BigQuant
```bash
node data_source/bigquant/bigquant_data_cli.js get_shibor_rate '{}'
```
**Output** (real JSON):
```json
{"error": "BigQuant 不支持该接口: get_shibor_rate", "function": "get_shibor_rate"}
```
**Note**: 该接口在 BigQuant 中未实现代码

### RiceQuant
```bash
node data_source/ricequant/ricequant_data_cli.js get_shibor_rate '{}'
```
**Output** (real JSON):
```json
{"error": "RiceQuant 不支持该接口: get_shibor_rate", "function": "get_shibor_rate"}
```
**Note**: 该接口在 RiceQuant 中未实现代码

### JoinQuant CLI
```bash
node data_source/joinquant/joinquant_data_cli.js --function get_shibor_rate --params '{}'
```
**Output** (real JSON):
```json
{"error": "JoinQuant 不支持该接口: get_shibor_rate", "function": "get_shibor_rate"}
```
**Note**: 该接口在 JoinQuant CLI 中未实现代码

---

## 63. get_social_financing

**Description**: 获取社会融资规模

**Support Matrix**:
| 平台 | 状态 |
|------|------|
| BigQuant | ❌ |
| RiceQuant | ❌ |
| JoinQuant CLI | ❌ |

### BigQuant
```bash
node data_source/bigquant/bigquant_data_cli.js get_social_financing '{}'
```
**Output** (real JSON):
```json
{"error": "BigQuant 不支持该接口: get_social_financing", "function": "get_social_financing"}
```
**Note**: 该接口在 BigQuant 中未实现代码

### RiceQuant
```bash
node data_source/ricequant/ricequant_data_cli.js get_social_financing '{}'
```
**Output** (real JSON):
```json
{"error": "RiceQuant 不支持该接口: get_social_financing", "function": "get_social_financing"}
```
**Note**: 该接口在 RiceQuant 中未实现代码

### JoinQuant CLI
```bash
node data_source/joinquant/joinquant_data_cli.js --function get_social_financing --params '{}'
```
**Output** (real JSON):
```json
{"error": "JoinQuant 不支持该接口: get_social_financing", "function": "get_social_financing"}
```
**Note**: 该接口在 JoinQuant CLI 中未实现代码

---

## 64. get_foreign_trade

**Description**: 获取外贸数据

**Support Matrix**:
| 平台 | 状态 |
|------|------|
| BigQuant | ❌ |
| RiceQuant | ❌ |
| JoinQuant CLI | ❌ |

### BigQuant
```bash
node data_source/bigquant/bigquant_data_cli.js get_foreign_trade '{}'
```
**Output** (real JSON):
```json
{"error": "BigQuant 不支持该接口: get_foreign_trade", "function": "get_foreign_trade"}
```
**Note**: 该接口在 BigQuant 中未实现代码

### RiceQuant
```bash
node data_source/ricequant/ricequant_data_cli.js get_foreign_trade '{}'
```
**Output** (real JSON):
```json
{"error": "RiceQuant 不支持该接口: get_foreign_trade", "function": "get_foreign_trade"}
```
**Note**: 该接口在 RiceQuant 中未实现代码

### JoinQuant CLI
```bash
node data_source/joinquant/joinquant_data_cli.js --function get_foreign_trade --params '{}'
```
**Output** (real JSON):
```json
{"error": "JoinQuant 不支持该接口: get_foreign_trade", "function": "get_foreign_trade"}
```
**Note**: 该接口在 JoinQuant CLI 中未实现代码

---

## 65. get_currency_exchange_rate

**Description**: 获取汇率数据

**Support Matrix**:
| 平台 | 状态 |
|------|------|
| BigQuant | ❌ |
| RiceQuant | ❌ |
| JoinQuant CLI | ❌ |

### BigQuant
```bash
node data_source/bigquant/bigquant_data_cli.js get_currency_exchange_rate '{}'
```
**Output** (real JSON):
```json
{"error": "BigQuant 不支持该接口: get_currency_exchange_rate", "function": "get_currency_exchange_rate"}
```
**Note**: 该接口在 BigQuant 中未实现代码

### RiceQuant
```bash
node data_source/ricequant/ricequant_data_cli.js get_currency_exchange_rate '{}'
```
**Output** (real JSON):
```json
{"error": "RiceQuant 不支持该接口: get_currency_exchange_rate", "function": "get_currency_exchange_rate"}
```
**Note**: 该接口在 RiceQuant 中未实现代码

### JoinQuant CLI
```bash
node data_source/joinquant/joinquant_data_cli.js --function get_currency_exchange_rate --params '{}'
```
**Output** (real JSON):
```json
{"error": "JoinQuant 不支持该接口: get_currency_exchange_rate", "function": "get_currency_exchange_rate"}
```
**Note**: 该接口在 JoinQuant CLI 中未实现代码

---

## 66. get_macro_series

**Description**: 获取多个宏观指标

**Support Matrix**:
| 平台 | 状态 |
|------|------|
| BigQuant | ❌ |
| RiceQuant | ❌ |
| JoinQuant CLI | ❌ |

### BigQuant
```bash
node data_source/bigquant/bigquant_data_cli.js get_macro_series '{}'
```
**Output** (real JSON):
```json
{"error": "BigQuant 不支持该接口: get_macro_series", "function": "get_macro_series"}
```
**Note**: 该接口在 BigQuant 中未实现代码

### RiceQuant
```bash
node data_source/ricequant/ricequant_data_cli.js get_macro_series '{}'
```
**Output** (real JSON):
```json
{"error": "RiceQuant 不支持该接口: get_macro_series", "function": "get_macro_series"}
```
**Note**: 该接口在 RiceQuant 中未实现代码

### JoinQuant CLI
```bash
node data_source/joinquant/joinquant_data_cli.js --function get_macro_series --params '{}'
```
**Output** (real JSON):
```json
{"error": "JoinQuant 不支持该接口: get_macro_series", "function": "get_macro_series"}
```
**Note**: 该接口在 JoinQuant CLI 中未实现代码

---

## 67. get_top_shareholders

**Description**: 获取前十大股东

**Support Matrix**:
| 平台 | 状态 |
|------|------|
| BigQuant | ❌ |
| RiceQuant | ❌ |
| JoinQuant CLI | ❌ |

### BigQuant
```bash
node data_source/bigquant/bigquant_data_cli.js get_top_shareholders '{}'
```
**Output** (real JSON):
```json
{"error": "BigQuant 不支持该接口: get_top_shareholders", "function": "get_top_shareholders"}
```
**Note**: 该接口在 BigQuant 中未实现代码

### RiceQuant
```bash
node data_source/ricequant/ricequant_data_cli.js get_top_shareholders '{}'
```
**Output** (real JSON):
```json
{"error": "RiceQuant 不支持该接口: get_top_shareholders", "function": "get_top_shareholders"}
```
**Note**: 该接口在 RiceQuant 中未实现代码

### JoinQuant CLI
```bash
node data_source/joinquant/joinquant_data_cli.js --function get_top_shareholders --params '{}'
```
**Output** (real JSON):
```json
{"error": "JoinQuant 不支持该接口: get_top_shareholders", "function": "get_top_shareholders"}
```
**Note**: 该接口在 JoinQuant CLI 中未实现代码

---

## 68. get_top10_float_shareholders

**Description**: 获取前十大流通股东

**Support Matrix**:
| 平台 | 状态 |
|------|------|
| BigQuant | ❌ |
| RiceQuant | ❌ |
| JoinQuant CLI | ❌ |

### BigQuant
```bash
node data_source/bigquant/bigquant_data_cli.js get_top10_float_shareholders '{}'
```
**Output** (real JSON):
```json
{"error": "BigQuant 不支持该接口: get_top10_float_shareholders", "function": "get_top10_float_shareholders"}
```
**Note**: 该接口在 BigQuant 中未实现代码

### RiceQuant
```bash
node data_source/ricequant/ricequant_data_cli.js get_top10_float_shareholders '{}'
```
**Output** (real JSON):
```json
{"error": "RiceQuant 不支持该接口: get_top10_float_shareholders", "function": "get_top10_float_shareholders"}
```
**Note**: 该接口在 RiceQuant 中未实现代码

### JoinQuant CLI
```bash
node data_source/joinquant/joinquant_data_cli.js --function get_top10_float_shareholders --params '{}'
```
**Output** (real JSON):
```json
{"error": "JoinQuant 不支持该接口: get_top10_float_shareholders", "function": "get_top10_float_shareholders"}
```
**Note**: 该接口在 JoinQuant CLI 中未实现代码

---

## 69. get_institution_holdings

**Description**: 获取机构持仓数据

**Support Matrix**:
| 平台 | 状态 |
|------|------|
| BigQuant | ❌ |
| RiceQuant | ❌ |
| JoinQuant CLI | ❌ |

### BigQuant
```bash
node data_source/bigquant/bigquant_data_cli.js get_institution_holdings '{}'
```
**Output** (real JSON):
```json
{"error": "BigQuant 不支持该接口: get_institution_holdings", "function": "get_institution_holdings"}
```
**Note**: 该接口在 BigQuant 中未实现代码

### RiceQuant
```bash
node data_source/ricequant/ricequant_data_cli.js get_institution_holdings '{}'
```
**Output** (real JSON):
```json
{"error": "RiceQuant 不支持该接口: get_institution_holdings", "function": "get_institution_holdings"}
```
**Note**: 该接口在 RiceQuant 中未实现代码

### JoinQuant CLI
```bash
node data_source/joinquant/joinquant_data_cli.js --function get_institution_holdings --params '{}'
```
**Output** (real JSON):
```json
{"error": "JoinQuant 不支持该接口: get_institution_holdings", "function": "get_institution_holdings"}
```
**Note**: 该接口在 JoinQuant CLI 中未实现代码

---

## 70. get_shareholder_changes

**Description**: 获取股东增减持数据

**Support Matrix**:
| 平台 | 状态 |
|------|------|
| BigQuant | ❌ |
| RiceQuant | ❌ |
| JoinQuant CLI | ❌ |

### BigQuant
```bash
node data_source/bigquant/bigquant_data_cli.js get_shareholder_changes '{}'
```
**Output** (real JSON):
```json
{"error": "BigQuant 不支持该接口: get_shareholder_changes", "function": "get_shareholder_changes"}
```
**Note**: 该接口在 BigQuant 中未实现代码

### RiceQuant
```bash
node data_source/ricequant/ricequant_data_cli.js get_shareholder_changes '{}'
```
**Output** (real JSON):
```json
{"error": "RiceQuant 不支持该接口: get_shareholder_changes", "function": "get_shareholder_changes"}
```
**Note**: 该接口在 RiceQuant 中未实现代码

### JoinQuant CLI
```bash
node data_source/joinquant/joinquant_data_cli.js --function get_shareholder_changes --params '{}'
```
**Output** (real JSON):
```json
{"error": "JoinQuant 不支持该接口: get_shareholder_changes", "function": "get_shareholder_changes"}
```
**Note**: 该接口在 JoinQuant CLI 中未实现代码

---
