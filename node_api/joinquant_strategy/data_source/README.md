# JoinQuant 数据获取模块

提供统一的 `AbstractDataSource` 接口实现，支持本地 jqdatasdk 和聚宽平台两种运行模式。

## 目录结构

```
data_source/
├── joinquant_data_executor.py   # 核心执行器（单文件，传参执行）
├── joinquant_data_cli.py        # CLI 脚本
├── test_joinquant_data.py       # 测试脚本
└── README.md                    # 本文档
```

## 使用方式

### 方式一：CLI 工具

```bash
# 列出所有可用函数
python joinquant_data_cli.py --list

# 获取日线数据
python joinquant_data_cli.py -f get_stock_daily -s 000001.SZ -c 30

# 获取估值数据
python joinquant_data_cli.py -f get_valuation -s 600000.SH --start_date 2024-01-01 --end_date 2024-01-31

# 获取指数成分股
python joinquant_data_cli.py -f get_index_components --index_symbol 000300.XSHG --date 2024-01-02

# 获取涨停股池
python joinquant_data_cli.py -f get_limit_up_pool --date 2024-01-02 -o limit_up.json

# 本地模式登录
python joinquant_data_cli.py -f get_stock_daily -s 000001.SZ -c 30 --username xxx --password xxx
```

### 方式二：Python 直接调用

```python
from joinquant_data_executor import get_stock_daily, get_valuation, get_index_components

# 平台模式（在聚宽网站运行）或本地模式（安装了 jqdatasdk）
result = get_stock_daily(symbol="000001.SZ", count=30)
print(result)

result = get_valuation(symbol="600000.SH", start_date="2024-01-01", end_date="2024-01-31")
print(result)

result = get_index_components(index_symbol="000300.XSHG", date="2024-01-02")
print(result)
```

### 方式三：在 analysis_v2 中使用

```python
# 设置环境变量
export ANALYSIS_DEFAULT_DATA_SOURCE=joinquant
export ANALYSIS_JOINQUANT_USERNAME=your_username
export ANALYSIS_JOINQUANT_PASSWORD=your_password

# Python 代码
from analysis_v2.data import get_stock_daily, get_valuation

df = get_stock_daily("000001.SZ", count=100)
df = get_valuation("600000.SH", start_date="2024-01-01")
```

## 环境配置

### 本地模式（需要 jqdatasdk）

```bash
# 安装 jqdatasdk
pip install jqdatasdk

# 设置环境变量
export JOINQUANT_USERNAME=your_username
export JOINQUANT_PASSWORD=your_password

# 或者在代码中指定
python joinquant_data_cli.py -f get_stock_daily -s 000001.SZ --username xxx --password xxx
```

### 平台模式（在聚宽网站运行）

无需额外配置，直接运行即可。

## API 支持情况

| 类别 | 接口 | 支持 | 说明 |
|------|------|------|------|
| **行情数据** | get_stock_daily | ✓ | 日线行情，前复权 |
| | get_stock_daily_batch | ✓ | 批量日线 |
| | get_stock_minute | ✓ | 分钟级行情 |
| | get_call_auction | ✗ | 聚宽不支持 |
| **估值数据** | get_valuation | ✓ | PE/PB/PS/PCF/市值 |
| | get_valuation_batch | ✓ | 批量估值 |
| | get_index_valuation | ✗ | 需用成分股中位数近似 |
| **财务数据** | get_financial | ✓ | 三大报表 |
| | get_finance_indicators | ✓ | ROE/ROA/毛利率等 |
| | get_dividend | ✓ | 分红送转 |
| **指数与行业** | get_index_daily | ✓ | 指数日线 |
| | get_index_components | ✓ | 成分股列表 |
| | get_industry_list | ✓ | 行业分类列表 |
| | get_industry_classification | ✓ | 个股行业 |
| | get_industry_daily | ✗ | 行业指数行情 |
| **宏观与情绪** | get_market_spot | ✓ | 全市场快照 |
| | get_money_flow | ✓ | 资金流向 |
| | get_dragon_tiger_list | ✓ | 龙虎榜 |
| | get_north_money | ✗ | 北向资金 |
| | get_analyst_forecast | ✓ | 分析师预测 |
| **交易事件** | get_limit_up_pool | ✓ | 涨停股池 |
| | get_limit_down_pool | ✓ | 跌停股池 |
| | get_limit_stats | ✓ | 涨跌停统计 |
| | get_block_deal | ✓ | 大宗交易 |
| **公司事件** | get_equity_pledge | ✓ | 股权质押 |
| | get_restricted_release | ✓ | 限售解禁 |
| | get_repurchase_data | ✓ | 股票回购 |
| | get_performance_forecast | ✓ | 业绩预告 |
| | get_goodwill_data | ✓ | 商誉数据 |
| **板块概念** | get_concept_list | ✓ | 概念板块 |
| | get_concept_constituents | ✓ | 概念成分股 |
| | get_st_stocks | ✓ | ST股票列表 |
| **基金可转债** | get_etf_list | ✓ | ETF列表 |
| | get_etf_hist | ✓ | ETF行情 |
| | get_convert_bond_list | ✓ | 可转债列表 |
| | get_lof_list | ✓ | LOF列表 |
| | get_fund_nav | ✓ | 基金净值 |
| **宏观扩展** | get_cpi_data | ✗ | |
| | get_ppi_data | ✗ | |
| | get_m2_supply | ✗ | |
| | get_gdp | ✗ | |
| | get_shibor_rate | ✗ | |
| **股东深度** | get_top_shareholders | ✗ | |
| | get_shareholder_changes | ✓ | 股东增减持 |

## 数据格式

返回 JSON 格式：

```json
{
  "data": [
    {"date": "2024-01-02", "open": 10.5, "close": 11.0, "high": 11.2, "low": 10.3, "volume": 1234567, "amount": 12345678.9}
  ],
  "columns": ["date", "open", "close", "high", "low", "volume", "amount"],
  "shape": [30, 7]
}
```

错误返回：

```json
{
  "error": "JoinQuant 不支持该接口",
  "function": "get_call_auction"
}
```

## 股票代码格式

支持以下格式：

| 输入格式 | 转换后的聚宽格式 |
|----------|------------------|
| `000001` | `000001.XSHE` |
| `000001.SZ` | `000001.XSHE` |
| `600000` | `600000.XSHG` |
| `600000.SH` | `600000.XSHG` |
| `835305` | `835305.BJSE` |
| `835305.BJ` | `835305.BJSE` |
| `000001.XSHE` | `000001.XSHE` (直接返回) |

## 复权类型

| adjust 参数 | 说明 |
|-------------|------|
| `qfq` | 前复权（默认） |
| `hfq` | 后复权 |
| `none` | 不复权（包含涨跌停价） |