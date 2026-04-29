# THSQuant Strategy Runner - 使用文档

同花顺量化 (THSQuant SuperMind) 策略运行器，用于自动化策略回测和结果获取。

## 目录

- [快速开始](#快速开始)
- [环境配置](#环境配置)
- [CLI 命令参考](#cli-命令参考)
- [API 端点说明](#api-端点说明)
- [策略格式](#策略格式)
- [示例](#示例)

---

## 快速开始

### 1. 安装依赖

```bash
cd /Users/fengzhi/Downloads/git/webcli/node_api/thsquant_strategy
npm install
```

### 2. 配置账号

在 `.env` 文件中配置:
```
THSQUANT_USERNAME=mx_kj1ku00qp
THSQUANT_PASSWORD=f09173228552
```

### 3. 登录（首次需要）

```bash
# 方式一：手动登录（推荐，成功率高）
node browser/auto-login.js

# 方式二：使用已有 session
node test-session.js
```

### 4. 运行回测

```bash
# 基本用法 - 创建新策略并运行回测
node run-skill.js --file examples/ma_strategy.py

# 指定参数
node run-skill.js --file examples/ma_strategy.py \
  --start 2023-01-01 \
  --end 2024-12-31 \
  --capital 100000 \
  --freq DAILY \
  --benchmark 000300.SH

# 复用已有策略 ID
node run-skill.js --file examples/ma_strategy.py --id <algoId>
```

---

## 环境配置

### 环境变量

| 变量 | 说明 | 默认值 |
|------|------|--------|
| `THSQUANT_USERNAME` | 登录账号 | mx_kj1ku00qp |
| `THSQUANT_PASSWORD` | 登录密码 | f09173228552 |
| `THSQUANT_SESSION_FILE` | Session 文件路径 | .sessions/thsquant.json |

### Session 管理

- Session 文件位置: `data/session.json` 或 `.sessions/thsquant.json`
- Session 有效期: 7 天
- 过期后需要重新登录

---

## CLI 命令参考

### 核心命令

#### 1. run-skill.js - 运行策略回测

完整的工作流命令，创建策略、运行回测、获取结果。

```bash
node run-skill.js --file <策略文件.py> [选项]
```

**选项:**

| 选项 | 说明 | 默认值 |
|------|------|--------|
| `--file <path>` | 策略文件路径（必填） | - |
| `--name <name>` | 业务名称，如 "rfscore7_pb10_v1" | 文件名 |
| `--id <algoId>` | 复用已有策略 ID，不填则创建新策略 | 创建新策略 |
| `--start <date>` | 回测开始日期 (YYYY-MM-DD) | 2023-01-01 |
| `--end <date>` | 回测结束日期 (YYYY-MM-DD) | 2024-12-31 |
| `--capital <num>` | 初始资金 | 100000 |
| `--freq <freq>` | 频率: DAILY, 1d, 1h, 1m | DAILY |
| `--benchmark <id>` | 基准指数代码 | 000300.SH |
| `--headed` | 显示浏览器窗口 | headless |

**示例:**

```bash
# 创建新策略并运行回测
node run-skill.js --file examples/ma_strategy.py --name ma_strategy_v1

# 指定回测区间
node run-skill.js --file examples/ma_strategy.py \
  --start 2023-01-01 \
  --end 2024-06-30

# 复用已有策略
node run-skill.js --file examples/ma_strategy.py --id 67c935e607887b957629ad72

# 显示浏览器窗口
node run-skill.js --file examples/ma_strategy.py --headed
```

**输出:**

运行完成后输出回测摘要:

```
=======================================================
Backtest Summary
=======================================================
Strategy:       ma_strategy_v1_20260101_20230101~20241231_1234
Backtest ID:    69cf423b3d1ca464df041b53
Period:         2023-01-01 ~ 2024-12-31
Capital:        100,000
Frequency:      DAILY
Benchmark:      000300.SH
──────────────────────────────────────────────────────
Total Return:   25.35%   (Benchmark: 10.20%)
Annual Return:  12.68%   (Excess: 2.48%)
Max Drawdown:   8.50%   (on 2024-03-15)
Volatility:     15.20%
──────────────────────────────────────────────────────
Sharpe:         1.2345
Sortino:        1.5678
Alpha:          0.0523
Beta:           0.8534
Info Ratio:     0.3456
──────────────────────────────────────────────────────
Win Rate:       58.50%
Trade Win Rate: 62.30%
Trade Count:    145
──────────────────────────────────────────────────────
Report:         data/thsquant-ma_strategy-69cf423b3d1ca464df041b53-1735689600000.json
=======================================================
```

---

#### 2. list-strategies.js - 列出策略

```bash
node list-strategies.js
```

**输出:**

```
Found 5 strategies:

ID                   Name
----------------------------------------
67c935e607887b957629ad72    rfscore7_base_800
67f3e2b109889c958729ae83    ma_cross_v1
...
```

---

#### 3. fetch-report.js - 获取回测报告

```bash
node fetch-report.js --id <backtestId> [--full]
```

**选项:**

| 选项 | 说明 |
|------|------|
| `--id <backtestId>` | 回测 ID（必填） |
| `--full` | 保存完整报告到文件 |

**示例:**

```bash
# 查看摘要
node fetch-report.js --id 69cf423b3d1ca464df041b53

# 保存完整报告
node fetch-report.js --id 69cf423b3d1ca464df041b53 --full
```

---

#### 4. fetch-backtest-results.js - 查询回测结果

```bash
node fetch-backtest-results.js --algo-id <id> [选项]
node fetch-backtest-results.js --backtest-id <id> [选项]
```

**选项:**

| 选项 | 说明 |
|------|------|
| `--algo-id <id>` | 策略 ID，查询该策略所有回测 |
| `--backtest-id <id>` | 直接查询指定回测 |
| `--list` | 列出策略所有回测（摘要） |
| `--latest` | 获取最近一次完整结果 |
| `--save` | 保存结果到文件 |

**示例:**

```bash
# 列出策略所有回测
node fetch-backtest-results.js --algo-id 67c935e607887b957629ad72 --list

# 获取最近一次完整结果
node fetch-backtest-results.js --algo-id 67c935e607887b957629ad72 --latest

# 直接查询指定回测
node fetch-backtest-results.js --backtest-id 69cf423b3d1ca464df041b53

# 保存结果
node fetch-backtest-results.js --algo-id 67c935e607887b957629ad72 --latest --save
```

---

### run.js - 综合工具集

`run.js` 是一个综合工具集，整合了登录、策略列表、提交等功能。

```bash
node run.js <command>
```

**命令:**

| 命令 | 说明 |
|------|------|
| `check` | 检查登录状态 |
| `login` | 打开浏览器进行登录 |
| `list` | 列出所有策略（API） |
| `api-list` | 通过 API 列出策略 |
| `simu` | 列出模拟交易 |
| `submit <file>` | 提交策略并运行回测（通过浏览器） |
| `help` | 显示帮助 |

**示例:**

```bash
# 检查登录状态
node run.js check

# 列出策略
node run.js list

# 列出模拟交易
node run.js simu

# 通过浏览器提交策略
node run.js submit ../../strategies/thsquant/rfscore7_base_800.py
```

---

### 测试命令

#### test-session.js - 测试 Session 有效性

```bash
node test-session.js
```

验证:
1. 环境变量配置
2. Session 文件有效性
3. 登录状态
4. 策略列表访问

---

#### test-suite.js - 完整测试套件

```bash
node test-suite.js
```

包含 9 项测试:
- 环境变量
- 文件结构
- 依赖包
- 客户端模块
- Session 管理器
- 数据目录
- Session 文件
- 示例策略
- CLI 脚本

---

#### test-strategies.js - 策略语法测试

```bash
node test-strategies.js
```

检查:
- Required functions (initialize, handle_data)
- Python syntax patterns
- Common code patterns
- Potential issues

---

#### test-thsquant-api.js - API 测试套件

```bash
node test-thsquant-api.js [选项]
```

**选项:**

| 选项 | 说明 |
|------|------|
| `--list` | 仅列出可用测试，不执行 |
| `--filter=<name>` | 仅运行指定测试 |
| `--verbose` | 显示详细输出 |

**示例:**

```bash
# 列出所有测试
node test-thsquant-api.js --list

# 运行所有测试
node test-thsquant-api.js --verbose

# 只测试登录
node test-thsquant-api.js --filter=checkLogin --verbose

# 只测试回测结果
node test-thsquant-api.js --filter=backtest --verbose
```

---

#### test-complete.js - 完整流程测试

```bash
node test-complete.js
```

测试:
1. Session 加载
2. 客户端初始化
3. 登录状态检查
4. API 端点测试

---

#### test-mock-api.js - Mock API 测试

```bash
node test-mock-api.js
```

不需要真实 API 登录的测试，验证代码结构。

---

### thsquant-api-executor.js - API 执行器

直接调用 THSQuant API 端点。

```bash
node thsquant-api-executor.js <function> [params...]
```

**可用函数:**

```
checkLogin
listStrategies
getStrategyInfo (algoId)
getStrategyContext (algoId)
saveStrategy (algoId, name, code)
createStrategy (name, code, stockMarket)
deleteStrategy (algoId)
runBacktest (algoId, config)
cancelBacktest (backtestId)
pollBacktestStatus (backtestId)
waitForBacktest (backtestId, options)
getBacktestInfo (backtestId)
getBacktestDetail (backtestId)
getBacktestPerformance (backtestId)
getTradeLog (backtestId)
getBacktestLog (backtestId)
getDailyPositionGains (backtestId)
getBacktestSpecificInfo (backtestId, type)
getRiskAnalysis (backtestId)
getLatestBacktest (algoId)
listBacktests (algoId, page, num)
getFullReport (backtestId)
getSessionInfo
```

**示例:**

```bash
# 检查登录
node thsquant-api-executor.js checkLogin

# 列出策略
node thsquant-api-executor.js listStrategies

# 获取回测信息
node thsquant-api-executor.js getBacktestInfo 69cf423b3d1ca464df041b53

# 获取完整报告
node thsquant-api-executor.js getFullReport 69cf423b3d1ca464df041b53
```

---

### 浏览器登录命令

#### auto-login.js - 自动登录

```bash
node browser/auto-login.js
```

自动尝试登录，需要手动完成 iframe 登录。

---

#### capture-session.js - 捕获 Session

```bash
node browser/capture-session.js
```

启动浏览器并捕获登录 session。

---

### npm 脚本

可以通过 `npm run` 执行以下命令:

| 命令 | 说明 |
|------|------|
| `npm run run` | 等同于 `node run-skill.js` |
| `npm run list` | 等同于 `node list-strategies.js` |
| `npm run report` | 等同于 `node fetch-report.js` |
| `npm run test-session` | 等同于 `node test-session.js` |
| `npm test` | 运行 Vitest 测试 |
| `npm run test:watch` | 监听模式运行测试 |
| `npm run test:coverage` | 生成测试覆盖率报告 |

---

## API 端点说明

### 认证 API

| 端点 | 方法 | 说明 |
|------|------|------|
| `/platform/user/getauthdata` | POST | 获取用户认证数据 |

### 策略管理 API

| 端点 | 方法 | 说明 |
|------|------|------|
| `/platform/algorithms/queryall2/` | POST | 查询所有策略 |
| `/platform/algorithms/queryinfo/` | POST | 查询策略详情 |
| `/platform/algorithms/update/` | POST | 更新策略代码 |
| `/platform/algorithms/add/` | POST | 创建新策略 |
| `/platform/algorithms/delete/` | POST | 删除策略 |

### 回测 API

| 端点 | 方法 | 说明 |
|------|------|------|
| `/platform/backtest/run/` | POST | 启动回测 |
| `/platform/backtest/queryinfo/` | POST | 查询回测信息 |
| `/platform/backtest/backtestdetail/` | POST | 查询回测详情 |
| `/platform/backtest/backtestperformance` | POST | 查询回测绩效 |
| `/platform/backtest/tradelog` | POST | 查询交易日志 |
| `/platform/backtest/backtestlog/` | POST | 查询回测日志 |
| `/platform/backtest/dailypositiongains` | POST | 查询每日收益 |
| `/platform/backtest/backspecificinfo` | POST | 查询特定信息 |
| `/platform/backtest/getriskanalysis` | POST | 查询风险分析 |
| `/platform/backtest/backtestloop/` | POST | 轮询回测状态 |
| `/platform/backtest/querylatest/` | POST | 查询最近回测 |
| `/platform/backtest/queryall/` | POST | 查询回测历史 |
| `/platform/backtest/cancel/` | POST | 取消回测 |

---

## 策略格式

THSQuant 策略使用 Python 编写，参考 `mindgo_api` 库。

### 基本结构

```python
# 导入库
from mindgo_api import *

# 初始化函数
def initialize(context):
    """初始化策略参数"""
    # 设置基准
    set_benchmark("000300.SH")
    
    # 设置股票池
    g.stocks = ["000001.XSHE", "000002.XSHE"]
    
    # 设置参数
    g.short_window = 5
    g.long_window = 20
    
    # 设置交易频率
    run_daily(rebalance, time="before_open")

# 日/分钟线运行函数
def handle_bar(context, bar_dict):
    """处理每个 bar 的数据"""
    for stock in g.stocks:
        # 交易逻辑
        pass

# 调仓函数（配合 run_daily 使用）
def rebalance(context):
    """每日调仓"""
    pass
```

### 可用函数

| 函数 | 说明 |
|------|------|
| `set_benchmark(code)` | 设置基准指数 |
| `set_commission(cost)` | 设置佣金 |
| `set_slippage(slippage)` | 设置滑点 |
| `order_target_percent(stock, percent)` | 目标持仓比例下单 |
| `order_target_value(stock, value)` | 目标市值下单 |
| `history(stock, fields, N, freq, is_index)` | 获取历史数据 |
| `attribute_history(stock, N, freq, fields)` | 获取历史数据（属性方式） |
| `log.info(msg)` | 记录日志 |

### 示例策略

参见 `examples/` 目录:

- `simple_strategy.py` - 简单双均线策略
- `ma_strategy.py` - 双均线策略（完整版）

---

## 示例

### 示例 1: 基本回测流程

```bash
# 1. 检查登录状态
node run.js check

# 2. 列出策略
node list-strategies.js

# 3. 运行回测
node run-skill.js --file examples/ma_strategy.py --name ma_v1

# 4. 获取结果
node fetch-backtest-results.js --algo-id <id> --latest
```

### 示例 2: 使用已有策略

```bash
# 复用策略 ID 更新代码并运行
node run-skill.js \
  --file examples/simple_strategy.py \
  --id 67c935e607887b957629ad72 \
  --start 2024-01-01 \
  --end 2024-12-31
```

### 示例 3: 查询历史回测

```bash
# 列出策略所有回测
node fetch-backtest-results.js --algo-id 67c935e607887b957629ad72 --list

# 获取指定回测详情
node fetch-backtest-results.js --backtest-id 69cf423b3d1ca464df041b53 --save
```

### 示例 4: 测试 API

```bash
# 列出所有 API 测试
node test-thsquant-api.js --list

# 运行登录测试
node test-thsquant-api.js --filter=checkLogin --verbose

# 运行回测相关测试
node test-thsquant-api.js --filter=backtest --verbose
```

### 示例 5: 直接调用 API

```bash
# 检查登录状态
node thsquant-api-executor.js checkLogin

# 获取策略列表
node thsquant-api-executor.js listStrategies

# 获取完整回测报告
node thsquant-api-executor.js getFullReport 69cf423b3d1ca464df041b53
```

---

## 故障排除

### Session 过期

如果遇到 "Session 无效" 错误:

```bash
# 重新登录
node browser/auto-login.js

# 或手动登录
node browser/capture-session.js
```

### 回测超时

默认超时 5 分钟，可通过修改 `run-skill.js` 中的 `maxWait` 参数延长。

### 登录失败

同花顺使用 iframe 登录系统，可能需要:
1. 手动在浏览器中完成登录
2. 等待 30 秒让脚本捕获 session

---

## 文件结构

```
thsquant_strategy/
├── request/
│   ├── thsquant-client.js     # HTTP 客户端
│   ├── strategy-runner.js     # 策略运行工作流
│   └── ensure-session.js       # Session 确保
│
├── browser/
│   ├── session-manager.js      # Session 管理
│   ├── capture-session.js      # Session 捕获
│   └── auto-login.js          # 自动登录
│
├── examples/
│   ├── simple_strategy.py      # 简单策略示例
│   └── ma_strategy.py          # 双均线策略示例
│
├── __tests__/                  # 测试文件
│
├── run.js                      # 综合工具集
├── run-skill.js                # 运行策略（主要命令）
├── list-strategies.js          # 列出策略
├── fetch-report.js             # 获取报告
├── fetch-backtest-results.js   # 查询回测结果
├── test-session.js             # 测试 Session
├── test-suite.js               # 完整测试套件
├── test-strategies.js          # 策略语法测试
├── test-thsquant-api.js        # API 测试套件
├── thsquant-api-executor.js    # API 执行器
│
└── package.json                # npm 配置
```

---

## 相关文档

- [MANUAL_LOGIN_GUIDE.md](MANUAL_LOGIN_GUIDE.md) - 手动登录详细指南
- [API_RESEARCH.md](API_RESEARCH.md) - API 研究笔记
- [SUMMARY.md](SUMMARY.md) - 项目总结
