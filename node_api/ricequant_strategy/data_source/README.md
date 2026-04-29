# RiceQuant 数据接口

RiceQuant 数据获取的统一接口实现，支持通过 JS CLI 调用 RiceQuant Notebook 执行各种数据获取函数。

## 目录结构

```
data_source/
├── ricequant_data_executor.py  # Python 执行器（在 RiceQuant Notebook 中运行）
├── ricequant_data_cli.js       # CLI 脚本（本地运行，调用 Notebook）
├── test_ricequant_data.py      # 测试脚本
└── README.md                   # 本文件
```

## 使用方法

### 1. Python 执行器模式（直接在 RiceQuant Notebook 中运行）

```python
# 导入执行器
from ricequant_data_executor import main, FUNCTION_MAP

# 调用单个函数
result = main(
    function="get_stock_daily",
    symbol="000001.XSHE",
    count=30
)
print(result)
```

### 2. JS CLI 模式（本地运行，调用远程 Notebook）

```bash
# 设置环境变量
export RICEQUANT_NOTEBOOK_URL="http://your-notebook-server:port"
export RICEQUANT_SESSION_FILE="./session.json"

# 调用接口
node ricequant_data_cli.js get_stock_daily '{"symbol":"000001.XSHE","count":30}'
node ricequant_data_cli.js get_index_components '{"index_symbol":"000300.XSHG"}'
node ricequant_data_cli.js get_trading_calendar '{"count":10}'
```

## 支持的接口列表

### 可用接口

| 函数名 | 说明 | 状态 |
|--------|------|------|
| `get_stock_daily` | 获取单只股票日线行情 | ✓ 可用 |
| `get_stock_daily_batch` | 批量获取股票日线行情 | ✓ 可用 |
| `get_valuation` | 获取估值数据（PE/PB/PS/PCF） | ✓ 可用 |
| `get_valuation_batch` | 批量获取估值数据 | ✓ 可用 |
| `get_index_daily` | 获取指数日线行情 | ✓ 可用 |
| `get_index_components` | 获取指数成分股 | ✓ 可用 |
| `get_index_valuation` | 获取指数估值 | ✓ 可用 |
| `get_trading_calendar` | 获取交易日历 | ✓ 可用 |
| `get_stock_info` | 获取股票基本信息 | ✓ 可用 |
| `get_finance_indicators` | 获取财务指标（ROE/ROA等） | ✓ 可用 |
| `get_financial` | 获取财务报表（利润表/资产负债表/现金流量表） | ✓ 可用 |
| `get_market_spot` | 获取市场快照 | ✓ 可用 |

### 不支持的接口

以下接口 RiceQuant 平台不支持，返回 `{"error": "RiceQuant 不支持..."}`:

- 分钟级数据 (`get_stock_minute`, `get_call_auction`)
- 分红送转 (`get_dividend`)
- 行业数据 (`get_industry_daily`, `get_industry_list`, `get_industry_classification`)
- 宏观数据 (国债收益率、CPI、PPI、PMI、M2、GDP等)
- 资金流向 (`get_money_flow`)
- 北向资金 (`get_north_money`, `get_north_money_holdings`)
- 融资融券 (`get_margin_trading`)
- 龙虎榜、涨跌停池
- 大宗交易
- 股权质押、限售解禁
- 机构调研
- 基金、ETF、可转债数据
- AH股溢价
- 分析师预测
- 股东数据

## 示例

### 获取股票日线数据

```python
result = main(
    function="get_stock_daily",
    symbol="000001.XSHE",
    count=30,
    adjust="qfq"
)
# 返回: {"data": [...], "columns": [...], "shape": [30, 6]}
```

### 获取指数成分股

```python
result = main(
    function="get_index_components",
    index_symbol="000300.XSHG"
)
# 返回: {"data": ["000001.XSHE", "000002.XSHE", ...], "count": 300}
```

### 获取交易日历

```python
result = main(
    function="get_trading_calendar",
    count=30
)
# 返回: {"data": ["2024-01-02", "2024-01-03", ...], "count": 30}
```

### 获取财务指标

```python
result = main(
    function="get_finance_indicators",
    symbol="000001.XSHE",
    end_date="2024-12-31"
)
# 返回: {"data": [...], "columns": ["roe", "roa", ...], "shape": [...]}
```

## 测试

在 RiceQuant Notebook 环境中运行:

```bash
node run-strategy.js --strategy data_source/test_ricequant_data.py --create-new
```

## 架构说明

```
                    ┌─────────────────────────────────┐
                    │      JS CLI (本地)              │
                    │  ricequant_data_cli.js          │
                    └─────────────┬───────────────────┘
                                  │ 调用
                                  ▼
                    ┌─────────────────────────────────┐
                    │   RiceQuant Notebook (远程)     │
                    │                                 │
                    │  ┌─────────────────────────────┐│
                    │  │  ricequant_data_executor.py ││
                    │  │  (在 Notebook 中执行)        ││
                    │  └─────────────────────────────┘│
                    │                                 │
                    │  - get_stock_daily()            │
                    │  - get_valuation()              │
                    │  - get_index_components()       │
                    │  - ...                          │
                    └─────────────────────────────────┘
```

RiceQuant 提供了丰富的财务和价格数据，但不支持 minute 级数据、资金流向、龙虎榜等数据。返回格式统一为 JSON，不做 trim，由调用方统一处理。