# BigQuant Strategy - 使用文档

## 目录

- [概述](#概述)
- [环境配置](#环境配置)
- [命令列表](#命令列表)
- [详细命令说明](#详细命令说明)
- [API 接口](#api-接口)
- [策略代码格式](#策略代码格式)
- [数据查询](#数据查询)
- [注意事项](#注意事项)
- [文件结构](#文件结构)

---

## 概述

BigQuant AIStudio 是基于 **VS Code Web + Jupyter** 的云端量化开发环境，与 JoinQuant/RiceQuant 的 Jupyter Notebook 架构不同。

### 核心差异

| 特性 | JoinQuant/RiceQuant | BigQuant |
|------|---------------------|----------|
| 前端界面 | Jupyter Notebook | VS Code Web (code-server) |
| 执行引擎 | Jupyter Kernel | VS Code Extension + BigQuant Backend |
| 通信协议 | Jupyter WebSocket (简单 JSON) | VS Code WebSocket (复杂二进制帧) |
| 运行触发 | HTTP API 或 WebSocket 消息 | **仅 Web UI 按钮** |
| 输出获取 | WebSocket stream 实时推送 | Notebook outputs 字段 (需手动刷新) |

### 重要限制

**BigQuant 没有暴露任务触发 API**。创建 taskrun 后，任务停留在 `pending` 状态，不会自动执行。需要用户在 Web 界面手动点击运行按钮。

这意味着：
- 可以通过 API 创建任务
- 可以获取 Web URL 供用户在浏览器中运行
- 但无法通过纯 API 完成"创建任务 -> 自动执行 -> 获取结果"的完整流程

---

## 环境配置

### 1. 安装依赖

```bash
cd /Users/fengzhi/Downloads/git/webcli/node_api/bigquant_strategy
npm install
```

### 2. 配置环境变量

创建或编辑 `.env` 文件：

```bash
# BigQuant 账号
BIGQUANT_USERNAME=your_username
BIGQUANT_PASSWORD=your_password

# 可选配置
BIGQUANT_STUDIO_ID=your_studio_id      # 默认使用用户默认 Studio
BIGQUANT_RESOURCE_SPEC_ID=resource_id  # 资源规格 ID
```

### 3. 捕获 Session

```bash
# 自动登录捕获 Session (无头模式)
npm run capture

# 或可视化模式 (可以看到浏览器操作)
npm run manual-capture
```

Session 文件保存在 `data/session.json`，有效期约 7 天。

---

## 命令列表

### 核心命令

| 命令 | 说明 |
|------|------|
| `npm run capture` | 捕获/刷新 Session |
| `npm run run` 或 `node run-skill.js` | 运行策略 (推荐) |
| `npm run strategy` 或 `node run-strategy.js` | 运行策略 (备选) |
| `npm run list` 或 `node list-strategies.js` | 列出策略 |
| `node fetch-backtest-results.js` | 查询回测结果 |

### 辅助命令

| 命令 | 说明 |
|------|------|
| `node test-api.js` | 测试 API 连接 |
| `node test-session.js` | 测试 Session 有效性 |
| `node check-task.js` | 检查任务状态 |
| `node check-all-tasks.js` | 检查所有任务 |
| `node node_api/data_source/cli.js --source=bigquant` | 数据查询 CLI |

### 浏览器自动化命令 (实验性)

| 命令 | 说明 |
|------|------|
| `node run-vscode.js <file.py>` | VS Code 界面自动化 |
| `node run-vscode-v2.js <file.py>` | VS Code 自动化 v2 |
| `node run-vscode-v3.js <file.py>` | VS Code 自动化 v3 |
| `node run-backtest.js <file.py>` | 浏览器回测自动化 |
| `node run-backtest-v2.js <file.py>` | 浏览器回测自动化 v2 |

---

## 详细命令说明

### run-skill.js (推荐)

主入口命令，用于运行策略回测。

```bash
node run-skill.js --strategy <file.py> [options]
node run-skill.js --cell-source "<code>" [options]
```

**参数：**

| 参数 | 说明 | 默认值 |
|------|------|--------|
| `--strategy <path>` | 策略文件路径 (.py) | - |
| `--cell-source <code>` | 内联代码字符串 | - |
| `--name <name>` | 任务名称 (有业务含义) | 文件名+时间戳 |
| `--start-date <date>` | 回测开始日期 | 2023-01-01 |
| `--end-date <date>` | 回测结束日期 | 2023-12-31 |
| `--capital <num>` | 初始资金 | 100000 |
| `--benchmark <id>` | 基准指数 | 000300.XSHG |
| `--frequency <str>` | day/minute | day |
| `--timeout-ms <ms>` | 超时毫秒 | 300000 |
| `--studio-id <id>` | Studio ID | 自动检测 |
| `--resource-spec-id <id>` | 资源规格 ID | 自动检测 |

**示例：**

```bash
# 基本用法
node run-skill.js --strategy examples/my_strategy.py

# 指定名称和日期范围
node run-skill.js --strategy examples/my_strategy.py \
  --name 小市值选股_2023H1 \
  --start-date 2023-01-01 \
  --end-date 2023-06-30

# 自定义资金和基准
node run-skill.js --strategy examples/my_strategy.py \
  --capital 1000000 \
  --benchmark 000300.XSHG

# 使用内联代码
node run-skill.js --cell-source "print('hello from bigquant')"
```

**输出：**

```
[BigQuant] 策略: my_strategy_2026-04-29_1030
[BigQuant] 回测: 2023-01-01 ~ 2023-12-31, 资金: 100000
[BigQuant] Task ID: xxx-xxx-xxx
[BigQuant] Run ID: xxx-xxx-xxx
[BigQuant] 等待执行...
[3] 状态: pending...
[BigQuant] 结果已保存: data/bigquant-result-xxx.json
```

---

### fetch-backtest-results.js

查询 BigQuant 回测结果。

```bash
# 列出所有 Task
node fetch-backtest-results.js --list

# 按名称前缀过滤
node fetch-backtest-results.js --name-prefix my_strategy --list

# 查询最近一条
node fetch-backtest-results.js --latest
node fetch-backtest-results.js --name-prefix my_strategy --latest

# 指定 taskId 查询
node fetch-backtest-results.js --task-id <id>

# 保存结果到文件
node fetch-backtest-results.js --name-prefix my_strategy --latest --save
```

**参数：**

| 参数 | 说明 |
|------|------|
| `--list` | 列出所有 Task |
| `--latest` | 查询最近一条 Task |
| `--name-prefix <prefix>` | 按名称前缀过滤 |
| `--task-id <id>` | 指定 Task ID |
| `--save` | 保存结果到文件 |

---

### run-and-monitor.js

创建任务并监控状态。

```bash
node run-and-monitor.js --strategy <file.py> [options]
```

**参数：**

| 参数 | 说明 | 默认值 |
|------|------|--------|
| `--strategy <path>` | 策略文件路径 | - |
| `--name <name>` | 任务名称 | 文件名 |
| `--start-date <date>` | 回测开始日期 | 2023-01-01 |
| `--end-date <date>` | 回测结束日期 | 2023-12-31 |
| `--capital <num>` | 初始资金 | 100000 |
| `--timeout <ms>` | 监控超时 | 300000 |

**示例：**

```bash
node run-and-monitor.js --strategy examples/my_strategy.py \
  --start-date 2023-01-01 \
  --end-date 2023-12-31
```

---

### run-strategy.js

备选策略运行器，使用 BigQuantTaskClient。

```bash
node run-strategy.js --strategy <file.py> [options]
node run-strategy.js --cell-source "<code>" [options]
```

**参数：**

| 参数 | 说明 | 默认值 |
|------|------|--------|
| `--strategy <path>` | 策略文件路径 | - |
| `--cell-source <code>` | 内联代码 | - |
| `--name <name>` | 任务名称 | 文件名 |
| `--start-date <date>` | 回测开始日期 | 2023-01-01 |
| `--end-date <date>` | 回测结束日期 | 2023-12-31 |
| `--capital <num>` | 初始资金 | 100000 |
| `--benchmark <id>` | 基准指数 | 000300.XSHG |
| `--task-type <type>` | 任务类型 | run_once |

**示例：**

```bash
node run-strategy.js --strategy examples/simple_backtest.py
node run-strategy.js --strategy examples/ma_strategy.py \
  --start-date 2023-01-01 \
  --end-date 2023-12-31
```

---

### capture-session.js

捕获 BigQuant Session。

```bash
node browser/capture-session.js [--headed]
```

**参数：**

| 参数 | 说明 |
|------|------|
| `--headed` | 可视化浏览器模式 |
| `--help` | 显示帮助 |

**示例：**

```bash
# 无头模式 (默认)
npm run capture

# 可视化模式
npm run manual-capture
node browser/capture-session.js --headed
```

---

### check-task.js

检查最新任务状态。

```bash
node check-task.js
```

输出最近任务的详细信息：ID、名称、状态、类型、最后运行信息。

---

### check-all-tasks.js

检查所有任务详细信息。

```bash
node check-all-tasks.js
```

列出最近 20 个任务的状态和可能的输出。

---

### test-api.js

测试 BigQuant API 连接。

```bash
node test-api.js
```

测试内容：
1. 获取当前用户信息
2. 获取默认 Studio
3. 列出任务
4. 列出策略
5. 获取模块列表

---

### test-session.js

测试 Session 有效性。

```bash
node test-session.js
```

---

### bigquant_data_cli.js

数据查询 CLI 已迁入 `node_api/data_source/` 统一接入面 (`cli.js --source=bigquant`)。

```bash
node node_api/data_source/cli.js --source=bigquant <function> [json_args]
```

**可用函数：**

| 函数 | 说明 | 参数示例 |
|------|------|----------|
| `get_stock_daily` | 获取股票日线数据 | `{"symbol":"000001.XSHE","count":30}` |
| `get_valuation` | 获取估值数据 | `{"symbol":"000001.XSHE","end_date":"2024-01-02"}` |
| `get_index_daily` | 获取指数日线数据 | `{"symbol":"000300.SH","count":30}` |
| `get_trading_calendar` | 获取交易日历 | `{"count":10}` |
| `get_index_components` | 获取指数成分股 | `{"index_symbol":"000300.SH"}` |
| `get_stock_info` | 获取股票信息 | `{"symbol":"000001.XSHE"}` |
| `get_industry_list` | 获取行业列表 | `{}` |
| `get_limit_up_pool` | 获取涨停股池 | `{"date":"2024-01-02"}` |
| `get_market_spot` | 获取市场行情 | `{"date":"2024-01-02"}` |
| `get_index_valuation` | 获取指数估值 | `{"index_symbol":"000300.SH","end_date":"2024-01-02"}` |

**示例：**

```bash
# 获取股票日线
node node_api/data_source/cli.js --source=bigquant get_stock_daily '{"symbol":"000001.XSHE","count":30}'

# 获取交易日历
node node_api/data_source/cli.js --source=bigquant get_trading_calendar '{"count":10}'

# 获取涨停股池
node node_api/data_source/cli.js --source=bigquant get_limit_up_pool '{"date":"2024-01-02"}'
```

---

## API 接口

### 核心 API 端点

| API | 方法 | 状态 | 说明 |
|-----|------|------|------|
| `/bigapis/auth/v1/users/me` | GET | 可用 | 获取当前用户信息 |
| `/bigapis/aistudio/v1/studios/@default` | GET | 可用 | 获取默认 Studio |
| `/bigapis/aistudio/v1/studios/{id}/instances` | POST | 可用 | 激活 Studio |
| `/bigapis/aiflow/v1/tasks` | GET | 可用 | 列出任务 |
| `/bigapis/aiflow/v1/tasks` | POST | 可用 | 创建任务 |
| `/bigapis/aiflow/v1/tasks/{id}` | GET | 可用 | 获取任务详情 |
| `/bigapis/aiflow/v1/tasks/{id}` | PATCH | 可用 | 更新任务 |
| `/bigapis/aiflow/v1/taskruns` | POST | 可用 | 创建运行记录 |
| `/bigapis/aiflow/v1/taskruns` | GET | 可用 | 获取运行列表 |
| `/bigapis/aiflow/v1/resourcespecs` | GET | 可用 | 获取资源规格 |
| `/bigapis/trading/v1/portfolio/strategies` | GET | 可用 | 获取策略列表 |

### 不可用 API

| API | 方法 | 状态 | 原因 |
|-----|------|------|------|
| `/bigapis/aiflow/v1/tasks/{id}` | PUT | 405 | BigQuant 使用 PATCH |
| `/bigapis/aiflow/v1/tasks/{id}/run` | POST | 404 | 无触发 API |
| `/bigapis/aiflow/v1/tasks/{id}/result` | GET | 404 | 无结果 API |
| `/bigapis/aiflow/v1/taskruns/{id}` | GET | 404 | 无单个运行详情 API |

---

## 策略代码格式

BigQuant 使用 DAI (Data Access Interface) 通过 SQL 查询数据，**没有内置回测框架**，需要手动实现输出解析。

### 基本格式

```python
"""
策略名称 - BigQuant DAI 版本
"""
import dai
import pandas as pd
import numpy as np

DATE = "2024-01-02"

# 查询数据
df = dai.query("""
    SELECT instrument, close, upper_limit, float_market_cap
    FROM cn_stock_bar1d
    WHERE date = '{date}'
""".format(date=DATE)).df()

# 处理逻辑
result = df[df["float_market_cap"] < 30e8]

# 输出结果（系统自动解析指标）
print("选出股票数: " + str(len(result)))
print("总收益: 12.5%")
print("年化收益: 25.0%")
print("最大回撤: -8.3%")
```

### 可用数据表

| 表名 | 说明 | 关键字段 |
|------|------|---------|
| `cn_stock_bar1d` | 日K线 | open/high/low/close/volume/upper_limit/lower_limit |
| `cn_stock_valuation` | 估值 | pe_ttm/pb/total_market_cap/float_market_cap |
| `cn_stock_instruments` | 股票列表 | instrument/name/type（需 filters） |
| `cn_stock_industry` | 行业分类 | industry_level1/2/3/4_name |
| `cn_stock_balance_sheet` | 资产负债表 | 完整财务字段（需 filters） |
| `cn_stock_dividend` | 分红 | bonus_rate/cash_before_tax/ex_date |
| `cn_stock_suspend` | 停牌 | suspend_period/suspend_reason |

### 指标解析

系统支持从输出中自动解析以下指标：

| 指标 | 正则表达式 |
|------|-----------|
| 总收益 | `总收益[率:]?\s*([-\d.]+)\s*%` |
| 年化收益 | `年化收益[率:]?\s*([-\d.]+)\s*%` |
| 最大回撤 | `最大回撤[率:]?\s*([-\d.]+)\s*%` |
| 夏普比率 | `夏普[比率:]?\s*([-\d.]+)` |
| 胜率 | `胜率[:]?\s*([-\d.]+)\s*%` |
| 交易次数 | `(?:总)?交易[次数日]?[数:]?\s*(\d+)` |
| 选出股票数 | `选出?股票[数:]?\s*(\d+)` |

---

## 数据查询

### 使用 bigquant_data_cli.js

```bash
# 获取股票日线
node node_api/data_source/cli.js --source=bigquant get_stock_daily '{"symbol":"000001.XSHE","count":30}'

# 获取交易日历
node node_api/data_source/cli.js --source=bigquant get_trading_calendar '{"count":10}'

# 获取涨停股池
node node_api/data_source/cli.js --source=bigquant get_limit_up_pool '{"date":"2024-01-02"}'
```

### 在策略代码中查询

```python
import dai

# SQL 风格查询
df = dai.query("""
    SELECT instrument, close, float_market_cap
    FROM cn_stock_bar1d
    WHERE date = '2024-01-02'
""").df()

# 条件筛选
result = df[df["float_market_cap"] < 30e8]
```

---

## 注意事项

1. **每次运行都创建新 Task**，历史 Task 不会被删除

2. **市值单位是元**（不是亿元）：50亿 = 5e9

3. **价格已前复权**，`upper_limit`/`lower_limit` 也是复权后的值

4. **无指数K线**（免费账户），需用大市值股票近似

5. **Session 有效期约 7 天**，过期自动重新登录

6. **BigQuant 无直接触发 API**，任务需要手动在 Web 界面运行

7. **输出获取有限制**，只有在任务成功执行后才能获取完整的 notebook outputs

---

## 文件结构

```
bigquant_strategy/
├── .env                      # 账号配置
├── package.json              # 依赖和脚本
│
├── run-skill.js              # 主入口 (推荐)
├── run-strategy.js           # 备选入口
├── run-and-monitor.js        # 创建并监控
├── fetch-backtest-results.js  # 查询结果
├── check-task.js             # 检查任务状态
├── check-all-tasks.js        # 检查所有任务
├── list-strategies.js        # 列出策略
├── test-api.js               # API 测试
├── test-session.js           # Session 测试
│
├── request/
│   ├── bigquant-auth.js      # 登录认证
│   ├── bigquant-client.js    # HTTP 客户端 (核心)
│   ├── bigquant-api-client.js # API 客户端
│   ├── bigquant-task-client.js # Task API 客户端
│   ├── bigquant-notebook-client.js # Notebook 客户端
│   ├── bigquant-runner.js    # 向后兼容导出
│   ├── strategy-runner.js    # 策略运行器
│   └── ensure-session.js     # Session 管理
│
├── browser/
│   ├── capture-session.js     # 自动登录捕获
│   ├── manual-capture.js     # 手动登录捕获
│   ├── session-manager.js    # Session 管理
│   ├── anti-detection-capture.js # 防封版捕获
│   ├── capture-submit-api.js # 捕获提交 API
│   └── capture-run-api.js    # 捕获运行 API
│
├── data_source/
│   └── bigquant_data_cli.js  # 数据查询 CLI
│
├── tests/                     # 测试文件
│   ├── bigquant-auth.test.js
│   ├── bigquant-client.test.js
│   ├── bigquant-api-client.test.js
│   ├── bigquant-task-client.test.js
│   ├── bigquant-notebook-client.test.js
│   ├── session-manager.test.js
│   ├── strategy-runner.test.js
│   ├── enhanced-client.test.js
│   ├── anti-detection.test.js
│   ├── capture-submit-api.test.js
│   └── anti-detection-capture.test.js
│
└── data/                      # 运行结果目录
    ├── session.json          # Session 文件
    └── bigquant-result-*.json # 回测结果
```

---

## 快速开始

### 1. 配置账号

```bash
# 编辑 .env 文件
BIGQUANT_USERNAME=your_username
BIGQUANT_PASSWORD=your_password
```

### 2. 捕获 Session

```bash
npm run capture
```

### 3. 运行策略

```bash
# 基本用法
node run-skill.js --strategy examples/my_strategy.py

# 指定参数
node run-skill.js --strategy examples/my_strategy.py \
  --name 小市值选股_2023 \
  --start-date 2023-01-01 \
  --end-date 2023-12-31 \
  --capital 1000000
```

### 4. 查询结果

```bash
# 列出所有任务
node fetch-backtest-results.js --list

# 查询最近结果
node fetch-backtest-results.js --latest
```
