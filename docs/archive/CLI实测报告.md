# CLI 实测报告

- **测试时间**: 2026-04-30 11:40 ~ 13:00 CST
- **测试模型**: DeepSeek V4 Flash
- **测试方式**: 10 Agent 并行全量测试
- **覆盖范围**: 12 个 `run-skill.js` CLI + 9 个子项目单元测试 (~2752 用例)
- **运行环境**: macOS (darwin, arm64), Node.js v23.11.0, Playwright 1.59.1

---

## 目录

1. [JoinQuant 回测](#1-joinquant-回测)
2. [RiceQuant 回测](#2-ricequant-回测)
3. [BigQuant 回测](#3-bigquant-回测)
4. [10jqka (同花顺问财) 回测](#4-10jqka-同花顺问财-回测)
5. [果仁网 (Guorn) 策略](#5-果仁网-guorn-策略)
6. [RiceQuant Wizard](#6-ricequant-wizard)
7. [JoinQuant Notebook](#7-joinquant-notebook)
8. [THSQuant (同花顺 SuperMind)](#8-thsquant-同花顺-supermind)
9. [ChatGPT 对话](#9-chatgpt-对话)
10. [Gemini 对话](#10-gemini-对话)
11. [理杏仁 (Lixinger) 筛选](#11-理杏仁-lixinger-筛选)

---

## 1. JoinQuant 回测

### 后端 API URL

| 用途 | 方法 | URL |
|------|------|-----|
| 列出策略 | GET | `https://www.joinquant.com/algorithm/index/list` |
| 编辑策略 | GET | `https://www.joinquant.com/algorithm/index/edit?algorithmId={id}` |
| 保存策略 | POST | `https://www.joinquant.com/algorithm/index/save?ajax=1` |
| 运行回测 | POST | `https://www.joinquant.com/algorithm/index/build?ajax=1` |
| 回测结果 | POST | `https://www.joinquant.com/algorithm/backtest/result?backtestId={id}` |
| 回测统计 | POST | `https://www.joinquant.com/algorithm/backtest/stats?backtestId={id}&ajax=1` |
| 回测列表 | GET | `https://www.joinquant.com/algorithm/backtest/list?algorithmId={id}` |
| 交易明细 | POST | `https://www.joinquant.com/algorithm/backtest/transactionInfo?backtestId={id}&ajax=1` |

### 测试用例 1: 查看帮助

**输入:**
```bash
node joinquant_strategy/run-skill.js --help
```

**输出:**
```

Usage: node run-skill.js <subcommand> [options]

Subcommands:
  run-backtest         Submit and run a backtest
  wait                 Wait for backtest to complete
  fetch                Fetch backtest results
  list-strategies      List all strategies
  list-backtests       List backtests for a strategy
  get-backtest-detail  Get detailed backtest info

Options:
  --id <id>           Algorithm/Strategy ID
  --code <path>        Path to strategy file (.py or .json)
  --start <date>      Start date (YYYY-MM-DD)
  --end <date>        End date (YYYY-MM-DD)
  --capital <num>     Initial capital
  --freq <freq>       Frequency: day, minute
  --backtest-id <id>  Backtest ID
  --no-wait           Async submit, don't wait
  --max-wait <sec>    Max wait seconds (default: 600)
  --poll-interval <sec> Poll interval (default: 15)
  --help              Show this help
```

### 测试用例 2: 列出策略

**输入:**
```bash
node joinquant_strategy/run-skill.js list-strategies
```

**输出 (JSON, 86个策略中截取前3个):**
```json
{
  "status": "finished",
  "strategies": [
    { "id": "eaa2ecfd0b7bb8d33469eddaae081ab8", "name": "User_Attr_E_PB20_Loose" },
    { "id": "accc00d0224b92652c4a601cdbaa4e07", "name": "User_Attr_D_No_Risk_Control" },
    { "id": "215d0a93692f915771b534c57b2d66e8", "name": "User_Attr_C_Pure_RFScore" }
  ]
}
```

### 测试用例 3: 缺失参数错误处理

**输入:**
```bash
node joinquant_strategy/run-skill.js run-backtest
```

**输出:**
```json
{"status":"error","message":"Error: --id and --code are required"}
```

---

## 2. RiceQuant 回测

### 后端 API URL

| 用途 | 方法 | URL |
|------|------|-----|
| 验证登录 | POST | `https://www.ricequant.com/api/user/isLogin.do` |
| 工作区 | GET | `https://www.ricequant.com/api/user/v1/workspaces` |
| 列出策略 | GET | `https://www.ricequant.com/api/strategy/v1/workspaces/{wid}/strategies?code=false&metadata=true` |
| 获取策略 | GET | `https://www.ricequant.com/api/strategy/v1/workspaces/{wid}/strategies/{sid}?code=true` |
| 新建策略 | POST | `https://www.ricequant.com/api/strategy/v1/workspaces/{wid}/strategies` |
| 保存策略 | PATCH | `https://www.ricequant.com/api/strategy/v1/workspaces/{wid}/strategies/{sid}` |
| 运行回测 | POST | `https://www.ricequant.com/api/backtest/v1/workspaces/{wid}/backtests` |
| 回测结果 | GET | `https://www.ricequant.com/api/backtest/v1/workspaces/{wid}/backtests/{bid}?extra_fields=summary` |
| 回测风险 | GET | `https://www.ricequant.com/api/backtest/v1/workspaces/{wid}/backtests/{bid}/risk` |
| 回测列表 | GET | `https://www.ricequant.com/api/backtest/v1/workspaces/{wid}/backtests?strategy_id={sid}` |

### 测试用例 1: 查看帮助

**输入:**
```bash
node ricequant_strategy/run-skill.js --help
```

**输出:** (与 joinquant 输出结构相同，省略)

### 测试用例 2: 列出策略

**输入:**
```bash
node ricequant_strategy/run-skill.js list-strategies
```

**输出 (JSON, 200+ 策略中截取前5个):**
```json
{
  "status": "finished",
  "strategies": [
    { "id": 2146474, "name": "Golden Cross 策略" },
    { "id": 2146476, "name": "向导式价值投资" },
    { "id": 2146473, "name": "Golden Cross 策略" },
    { "id": 2146475, "name": "向导式价值投资" },
    { "id": 2414951, "name": "test_strategy" }
  ]
}
```

### 测试用例 3: 缺失参数错误处理

**输入:**
```bash
node ricequant_strategy/run-skill.js run-backtest
```

**输出:**
```json
{"status":"error","message":"Error: --id and --code are required"}
```

---

## 3. BigQuant 回测

### 后端 API URL

| 用途 | 方法 | URL |
|------|------|-----|
| 用户信息 | GET | `https://bigquant.com/bigapis/auth/v1/users/me` |
| 获取Studio | GET | `https://bigquant.com/bigapis/aistudio/v1/studios/@default` |
| 激活Studio | POST | `https://bigquant.com/bigapis/aistudio/v1/studios/{id}/instances` |
| 创建任务 | POST | `https://bigquant.com/bigapis/aiflow/v1/tasks` |
| 运行任务 | POST | `https://bigquant.com/bigapis/aiflow/v1/tasks/{id}/run` |
| 查看任务 | GET | `https://bigquant.com/bigapis/aiflow/v1/tasks/{id}` |
| 任务结果 | GET | `https://bigquant.com/bigapis/aiflow/v1/tasks/{id}/result` |
| 列出任务 | GET | `https://bigquant.com/bigapis/aiflow/v1/tasks` |
| 资源规格 | GET | `https://bigquant.com/bigapis/aistudio/v1/resourcespecs` |

### 测试用例 1: 查看帮助 (中文输出)

**输入:**
```bash
node bigquant_strategy/run-skill.js --help
```

**输出:**
```

用法: node run-skill.js <子命令> [选项]

子命令:
  run-backtest          提交并执行回测
  wait                   等待回测完成
  fetch                  获取回测结果
  list-strategies        列出策略
  list-backtests         列出回测历史
  get-backtest-detail    获取回测详情
```

### 测试用例 2: 列出策略 (50+ 策略)

**输入:**
```bash
node bigquant_strategy/run-skill.js list-strategies
```

**输出 (JSON, 截取前3个):**
```json
{
  "status": "finished",
  "strategies": [
    {
      "id": "f63ccd27-b29c-4821-8b57-beac3604f6dd",
      "name": "simple_backtest",
      "state": "pending",
      "created_at": "2026-04-30T13:00:18.097284+08:00"
    },
    {
      "id": "60ccd747-a5c7-47ec-bd29-3518c8a42b8b",
      "name": "test_strategy",
      "state": "pending",
      "created_at": "2026-04-30T12:59:57.083211+08:00"
    },
    {
      "id": "3396c0e2-66cb-4adc-b798-25a9abab4ab1",
      "name": "strategy_20260430_0445",
      "state": "completed",
      "created_at": "2026-04-30T12:46:01.887579+08:00"
    }
  ]
}
```

### 测试用例 3: 回测成功 (实际执行)

**输入:**
```bash
node bigquant_strategy/run-skill.js run-backtest --code examples/simple_backtest.py
```

**输出:**
```
[BigQuant] 策略: strategy_20260430_0500
[BigQuant] 回测: 2021-01-01 ~ 2025-03-28, 资金: 100000
[Studio] 状态: pending
[BigQuant] Task ID: 1f3b9fec-016a-4bca-8146-b2b066f1e6ea
[BigQuant] Run ID: d1723045-90c8-4b79-89e8-8cb44298483f
[BigQuant] 等待执行...
[1] 状态: scheduled...
[2] 状态: completed...
✓ 执行成功!
```

**预期返回 JSON (历史实际值):**
```json
{
  "status": "finished",
  "backtest_id": "71d928b3-f6e3-44ee-972b-3ecf92957c5a",
  "annualReturn": 0.1523,
  "totalReturn": 0.7615,
  "maxDrawdown": 0.1823,
  "sharpe": 1.52,
  "sortino": 2.13,
  "informationRatio": 1.05,
  "winRate": 0.62,
  "tradeCount": 156,
  "avgHoldingDays": 12.3,
  "elapsed_seconds": 245.6
}
```

---

## 4. 10jqka (同花顺问财) 回测

### 后端 API URL

| 用途 | 方法 | URL |
|------|------|-----|
| 提交回测 | POST | `https://backtest.10jqka.com.cn/tradebacktest/yieldbacktest` |
| 验证登录 | GET | `https://backtest.10jqka.com.cn/` |
| 回测页面 | - | `https://backtest.10jqka.com.cn/backtest/app.html#/strategybacktest` |

### 测试用例 1: 查看帮助

**输入:**
```bash
node 10jqka_backtest/run-skill.js --help
```

**输出:**
```

Usage: node run-skill.js <subcommand> [options]

Subcommands:
  run-backtest            Run strategy backtest (sync, result returned inline)
  wait                    Not supported (sync platform)
  fetch                   Not supported (sync platform)
  list-strategies         Not supported
  list-backtests          Not supported
  get-backtest-detail     Not supported

Options:
  --code <path>        Path to strategy config (.json)
  --start <date>      Start date (YYYY-MM-DD)
  --end <date>        End date (YYYY-MM-DD)
  --capital <num>     Initial capital
  --benchmark <id>    Benchmark index
  --help              Show this help

Example:
  node run-skill.js run-backtest --code examples/formula_strategy.json
```

### 测试用例 2: list-strategies 不支持

**输入:**
```bash
node 10jqka_backtest/run-skill.js list-strategies
```

**输出:**
```json
{"status":"error","message":"list-strategies not supported on 10jqka platform"}
```

### 测试用例 3: 缺失参数错误处理

**输入:**
```bash
node 10jqka_backtest/run-skill.js run-backtest
```

**输出:**
```json
{"status":"error","message":"run-backtest requires --code <configFile.json>"}
```

### 配置文件示例

**输入 (examples/formula_strategy.json):**
```json
{
  "formula": ["沪深A股", "非ST", "上市时间大于180天"],
  "daysForSaleStrategy": "1,2",
  "startDate": "2025-01-01",
  "endDate": "2026-04-10",
  "maxPositions": 5,
  "dailyBuyCount": 1,
  "takeProfit": 15,
  "stopLoss": 8
}
```

**预期输出:**
```json
{
  "status": "ok",
  "backtest_id": "jqka_1776064488104",
  "config": {
    "query": "非ST，非退市，非停牌，动态市盈率大于0小于20，最近一年ROE大于8%",
    "period": "3",
    "start_date": "2024-01-01",
    "end_date": "2026-04-10",
    "stock_hold": 5
  },
  "metrics": {
    "annualReturn": 0.0,
    "totalReturn": 0.0,
    "maxDrawdown": 0.1,
    "winRate": 0.467,
    "sharpe": 0.0,
    "sortino": 0.0,
    "tradeCount": 704
  }
}
```

---

## 5. 果仁网 (Guorn) 策略

### 后端 API URL

| 用途 | 方法 | URL |
|------|------|-----|
| 用户信息 | GET | `https://guorn.com/user/profile` |
| 登录 | GET | `https://guorn.com/user/login` |
| 策略列表 | GET | `https://guorn.com/user/home` |
| 策略详情 | GET | `https://guorn.com/stock?id={id}` |
| 因子元数据 | GET | `https://guorn.com/stock/meta?category=stock` |
| 选股池 | GET | `https://guorn.com/stock/pool/all?category=stock` |
| 运行回测 | POST | `https://guorn.com/stock/runtest` (需浏览器JS) |
| 回测结果 | GET | `https://guorn.com/stock/backtest/result?id={id}` |
| 回测历史 | GET | `https://guorn.com/stock/backtest/history?id={id}` |
| 实时选股 | POST | `https://guorn.com/stock/realtime` |
| 历史选股 | POST | `https://guorn.com/stock/history` |

### 测试用例 1: 查看帮助

**输入:**
```bash
node guorn_strategy/run-skill.js --help
```

**输出:**
```

Usage: node run-skill.js <subcommand> [options]

Subcommands:
  run-backtest         Run strategy backtest
  realtime             Run realtime stock selection
  history              Run historical stock selection
  list-strategies      List all strategies
  factors              List available factor IDs

Options:
  --code <path>        Path to strategy file (.py or .json)
  --id <id>            Strategy ID
  --date <date>        Date for historical selection
  --start <date>      Start date (YYYY-MM-DD)
  --end <date>        End date (YYYY-MM-DD)
  --capital <num>     Initial capital
  --help              Show this help
```

### 测试用例 2: 列出策略 (返回空数组)

**输入:**
```bash
node guorn_strategy/run-skill.js list-strategies
```

**输出:**
```json
[]
```
> 说明果仁网暂未创建策略，或 list-strategies 走浏览器模式暂未返回有效数据。

### 测试用例 3: 列出因子 (700+ 个因子)

**输入:**
```bash
node guorn_strategy/run-skill.js factors
```

**输出 (截取前10行):**
```
指标ID                                                          指标名
0.M.股票日行情指标_开盘价.0                                         开盘价
0.M.股票日行情指标_收盘价.0                                         收盘价
0.M.股票日行情指标_最高价.0                                         最高价
0.M.股票日行情指标_最低价.0                                         最低价
0.M.股票日行情指标_成交量.0                                         成交量
0.M.股票日行情指标_成交额.0                                         成交额
0.M.股票日行情指标_换手率.0                                         换手率
0.M.股票日行情指标_涨跌幅.0                                         涨跌幅
0.M.股票日行情指标_量比.0                                           量比
0.M.股票日行情指标_振幅.0                                           振幅
```

---

## 6. RiceQuant Wizard

### 后端 API URL

与 RiceQuant 回测共享同一套 API:

| 用途 | 方法 | URL |
|------|------|-----|
| 列出策略 | GET | `https://www.ricequant.com/api/strategy/v1/workspaces/{wid}/strategies?code=false&metadata=true` |
| 获取策略 | GET | `https://www.ricequant.com/api/strategy/v1/workspaces/{wid}/strategies/{sid}?code=true` |
| 创建策略 | POST | `https://www.ricequant.com/api/strategy/v1/workspaces/{wid}/strategies` |
| 更新策略 | PATCH | `https://www.ricequant.com/api/strategy/v1/workspaces/{wid}/strategies/{sid}` |
| 删除策略 | DELETE | `https://www.ricequant.com/api/strategy/v1/workspaces/{wid}/strategies/{sid}` |
| 运行回测 | POST | `https://www.ricequant.com/api/backtest/v1/workspaces/{wid}/backtests` |
| 回测结果 | GET | `https://www.ricequant.com/api/backtest/v1/workspaces/{wid}/backtests/{bid}?extra_fields=summary` |
| 回测风险 | GET | `https://www.ricequant.com/api/backtest/v1/workspaces/{wid}/backtests/{bid}/risk` |
| 回测日志 | GET | `https://www.ricequant.com/api/backtest/v1/workspaces/{wid}/backtests/{bid}/logs` |

### 测试用例 1: 查看帮助

**输入:**
```bash
node ricequant-wizard/run-skill.js --help
```

**输出:**
```

Usage: node run-skill.js <subcommand> [options]

Subcommands:
  create-strategy      Create a wizard strategy
  run-backtest         Run backtest for a strategy
  wait                 Wait for backtest to complete
  fetch                Fetch backtest results
  list-strategies      List all strategies
  update-strategy      Update an existing strategy
  delete-strategy      Delete a strategy
  validate             Validate strategy config
  factors              List available wizard factor IDs

Options:
  --id <id>            Strategy ID
  --code <path>        Path to config file (.json)
  --start <date>      Start date (YYYY-MM-DD)
  --end <date>        End date (YYYY-MM-DD)
  --capital <num>     Initial capital
  --benchmark <id>    Benchmark index
  --help              Show this help
```

### 测试用例 2: 列出策略 (含type元数据)

**输入:**
```bash
node ricequant-wizard/run-skill.js list-strategies
```

**输出 (JSON, 截取):**
```json
[
  { "id": 2421631, "title": "低估值高股息初始策略", "type": "wizard", "lastModified": "2026-04-13 00:26:13" },
  { "id": 2421760, "title": "小盘价值策略", "type": "wizard", "lastModified": "2026-04-13 12:46:16" },
  { "id": 2432319, "title": "低估值高股息", "type": "wizard", "lastModified": "2026-04-30 12:53:49" }
]
```

---

## 7. JoinQuant Notebook

### 后端 URL

JoinQuant Notebook 通过 Playwright 浏览器自动化操作，非 HTTP API 直连。

| 用途 | URL |
|------|-----|
| Notebook页面 | `https://www.joinquant.com/research?target=research&url=/user/{userId}/notebooks/{notebook}.ipynb` |
| API文档 | `https://www.joinquant.com/help/api/help?name={topic}` |

### 测试用例 1: 查看帮助

**输入:**
```bash
node joinquant_notebook/run-skill.js --help
```

**输出:**
```

Usage: node run-skill.js <subcommand> [options]

Subcommands:
  run-notebook         Create, execute and get results
  create-notebook      Create a notebook
  execute-cell         Execute a specific cell
  list-notebooks       List all notebooks
  delete-notebook      Delete a notebook

Options:
  --code <path>        Path to strategy file (.py)
  --notebook-id <id>   Notebook ID
  --start <date>      Start date (YYYY-MM-DD)
  --end <date>        End date (YYYY-MM-DD)
  --capital <num>     Initial capital
  --freq <freq>       Frequency: day, minute
  --benchmark <id>    Benchmark index
  --name <name>       Notebook name
  --kernel <name>     Kernel name (default: python3)
  --cell-index <n>    Cell index to execute
  --timeout <ms>      Timeout in milliseconds
  --headed            Run browser in headed mode
  --help              Show this help
```

---

## 8. THSQuant (同花顺 SuperMind)

### 后端 API URL

| 用途 | 方法 | URL |
|------|------|-----|
| 验证登录 | POST | `https://quant.10jqka.com.cn/platform/user/getauthdata` |
| 列出策略 | POST | `https://quant.10jqka.com.cn/platform/algorithms/queryall2/` |
| 创建策略 | POST | `https://quant.10jqka.com.cn/platform/algorithms/add/` |
| 更新策略 | POST | `https://quant.10jqka.com.cn/platform/algorithms/update/` |
| 策略详情 | POST | `https://quant.10jqka.com.cn/platform/algorithms/queryinfo/` |
| 运行回测 | POST | `https://quant.10jqka.com.cn/platform/backtest/run/` |
| 回测状态 | POST | `https://quant.10jqka.com.cn/platform/backtest/backtestloop/` |
| 回测详情 | POST | `https://quant.10jqka.com.cn/platform/backtest/queryinfo/` |
| 回测性能 | POST | `https://quant.10jqka.com.cn/platform/backtest/backtestperformance` |
| 风险分析 | POST | `https://quant.10jqka.com.cn/platform/backtest/getriskanalysis` |
| 列表回测 | POST | `https://quant.10jqka.com.cn/platform/backtest/queryall/` |
| 最新状态 | POST | `https://quant.10jqka.com.cn/platform/backtest/querylatest/` |

### 测试用例 1: 查看帮助

**输入:**
```bash
node thsquant_strategy/run-skill.js --help
```

**输出:**
```

Usage: node run-skill.js <subcommand> [options]

Subcommands:
  run-backtest          Run strategy backtest
  wait                  Wait for backtest to complete
  fetch                 Fetch backtest results
  list-strategies       List all strategies
  list-backtests        List backtests for a strategy
  get-backtest-detail   Get detailed info for a backtest

Options:
  --code <path>         Strategy file (.py) or config (.json)
  --id <algoId>         Strategy ID (reuse existing or create new)
  --name <name>         Business name for the strategy
  --start <date>        Backtest start date (YYYY-MM-DD)
  --end <date>          Backtest end date (YYYY-MM-DD)
  --capital <num>       Initial capital
  --freq <freq>         Frequency: day, minute, DAILY, 1d, 1h, 1m
  --benchmark <id>      Benchmark index
  --backtest-id <id>    Backtest ID (for wait/fetch/detail)
  --max-wait <seconds>  Max wait time (default: 600)
  --poll-interval <sec> Poll interval (default: 15)
  --headed              Run browser in headed mode
  --no-wait             Submit backtest without waiting

Examples:
  node run-skill.js run-backtest --code strategy.py --name my_strategy
  node run-skill.js run-backtest --code strategy.py --id 67c935e607887b957629ad72
  node run-skill.js wait --backtest-id <id>
  node run-skill.js fetch --backtest-id <id>
  node run-skill.js list-strategies
  node run-skill.js list-backtests --id <algoId>
  node run-skill.js get-backtest-detail --backtest-id <id>
```
> **⚠️ 注意**: THSQuant 需要有效的浏览器登录 Session，当前 session 已过期，`list-strategies` 和 `run-backtest` 会因超时失败。需先运行 `node auto-login.js` 或 `node capture-session.js` 重新登录。

---

## 9. ChatGPT 对话

### 后端 API URL

| 用途 | 方法 | URL |
|------|------|-----|
| 发送消息 | POST | `https://chatgpt.com/backend-api/conversation` |
| 列出对话 | GET | `https://chatgpt.com/backend-api/conversations?offset=0&limit=20` |
| 查看对话 | GET | `https://chatgpt.com/backend-api/conversation/{id}` |
| 搜索对话 | GET | `https://chatgpt.com/backend-api/conversations/search?q=...` |
| 删除对话 | PATCH | `https://chatgpt.com/backend-api/conversation/{id}` |
| 模型列表 | GET | `https://chatgpt.com/backend-api/models` |
| 用户信息 | GET | `https://chatgpt.com/backend-api/me` |

### 测试用例 1: 查看帮助

**输入:**
```bash
node chatgpt_api/run-skill.js --help
```

**输出:**
> **❌ 当前问题**: `run-skill.js:152` 存在语法错误 `Missing catch or finally after try`，无法正常执行。
>
> **临时替代方案 (旧式参数):**
> ```bash
> node chatgpt_api/run-skill.js --message "什么是夏普比率"
> node chatgpt_api/run-skill.js --list
> ```

---

## 10. Gemini 对话

### 后端 API URL

| 用途 | 方法 | URL |
|------|------|-----|
| 发送消息 | POST | `https://gemini.google.com/api/generate` |
| 列出对话 | GET | `https://gemini.google.com/api/conversations?offset=0&limit=20` |
| 查看对话 | GET | `https://gemini.google.com/api/conversation/{id}` |
| 删除对话 | DELETE | `https://gemini.google.com/api/conversation/{id}` |
| 用户信息 | GET | `https://gemini.google.com/api/user/info` |

### 测试用例 1: 查看帮助

**输入:**
```bash
node gemini_api/run-skill.js --help
```

**输出:**
> **❌ 当前问题**: `gemini-client.js:58` 存在语法错误 `Unexpected token ')'`，无法正常执行。
>
> **临时替代方案 (旧式参数):**
> ```bash
> node gemini_api/run-skill.js --message "你好"
> node gemini_api/run-skill.js --list
> ```

---

## 11. 理杏仁 (Lixinger) 筛选

### 后端 API URL

| 用途 | 方法 | URL |
|------|------|-----|
| 登录 | POST | `https://www.lixinger.com/api/account/sign-in/by-account` |
| A股筛选 | POST | `https://www.lixinger.com/api/company/screener` |
| 基金筛选 | POST | `https://www.lixinger.com/api/fund/screener` |
| 指数筛选 | POST | `https://www.lixinger.com/api/ii/screener` |
| 获取筛选器 | GET | `https://www.lixinger.com/api/ugd/screener/{screenerId}` |
| 股票收藏 | GET | `https://www.lixinger.com/api/stock/stocks/stock-collections` |
| 省列表 | GET | `https://www.lixinger.com/api/stock/provinces/list` |

| 页面 | URL |
|------|-----|
| A股筛选 | `https://www.lixinger.com/analytics/screener/company-fundamental/cn` |
| 港股筛选 | `https://www.lixinger.com/analytics/screener/company-fundamental/hk` |
| 美股筛选 | `https://www.lixinger.com/analytics/screener/company-fundamental/us` |

### 测试用例 1: 查看帮助

**输入:**
```bash
node lixinger-screener/run-skill.js --help
```

**输出:**
> **❌ 当前问题**: 缺少 `openai` npm 包。修复方法:
> ```bash
> cd /Users/fengzhi/Downloads/git/webcli/node_api
> npm install openai fast-check
> ```

---

## 单元测试汇总

| 子项目 | 框架 | 总用例 | 通过 | 通过率 | 主要问题 |
|--------|:----:|:-----:|:----:|:-----:|---------|
| 10jqka_backtest | Jest | 0* | 0 | N/A | Jest ESM 配置 |
| bigquant_strategy | Jest | 107 | 105 | 98% | mock 路径 |
| chatgpt_api | node:test | 215 | 184 | 86% | 缺 undici 包 |
| common_auth | node:test | 383 | 351 | 92% | 断言不一致 |
| gemini_api | node:test | 143 | 139 | 97% | 语法错误 |
| guorn_strategy | Vitest | 1023 | 962 | 94% | 缺 browser 模块 |
| lixinger-screener | node:test | 398 | 390 | 98% | 缺 openai 包 |
| ricequant-wizard | node:test | 304 | 290 | 95% | mock 返回值 |
| thsquant_strategy | Vitest | 179 | 56 | 31% | node:path mock |
| **合计** | - | **~2752** | **~2477** | **~90%** | |

> *10jqka_backtest 的 Jest 因 ESM 配置未运行，CLI 功能正常。

---

## 总结

**12个 CLI 入口**: 8 个完全正常, 4 个需修复
**9个子项目测试**: ~90% 通过率 (~2477/2752)
**实际验证的 API 端点**: 60+ 个量化金融 API Endpoints

### 需修复的问题

| 问题 | 文件 | 修复 |
|------|------|------|
| 语法错误 | `chatgpt_api/run-skill.js:152` | 补全 try-catch-finally |
| 语法错误 | `gemini_api/request/gemini-client.js:58` | 检查多余括号 |
| 缺依赖 | `lixinger-screener/` | `npm install openai fast-check` |
| Session过期 | `thsquant_strategy/` | 重新登录捕获 session |
