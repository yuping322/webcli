# run-skill.js CLI 统一方案 v5

## 1. 架构概述

```
         Agent / 其他程序 / 人
                  │
    ┌─────────────┼─────────────┐
    ▼             ▼             ▼
Python Executor  (其他调用方)   (直接CLI)
(薄封装,只调子进程)
    │             │             │
    └─────────────┼─────────────┘
                  ▼
     ┌─── run-skill.js ───────────────────────┐
     │  (统一CLI, 真正引擎)                      │
     │                                         │
     │  4 种操作类型:                            │
     │  ┌────────────────────────────────────┐ │
     │  │ run-backtest   代码回测 / 公式回测   │ │
     │  │ run-notebook   Notebook 执行        │ │
     │  │ send-message   对话/聊天            │ │
     │  │ run-screen     筛选/数据查询        │ │
     │  └────────────────────────────────────┘ │
     └───────────────────┬────────────────────┘
                         │
    ┌────────────────────┼────────────────────┐
    ▼                    ▼                    ▼
Playwright            HTTP API           WebSocket
(浏览器平台)          (API平台)          (Notebook)
```

### 核心原则

1. **`run-skill.js` 是唯一引擎入口** — 所有操作都通过它
2. **Login 不归 run-skill.js 管** — 由 `common_auth/` 统一处理，所有平台一致
3. **Python executor 是薄封装** — 只做 `subprocess.run(["node", "run-skill.js", subcommand, ...])` → 解析 JSON
4. **每个文件独立，写法相同** — 不改代码逻辑，只改 CLI 接口让其对齐
5. **同类型平台共享子命令定义** — 代码回测、公式回测、Notebook、对话各有一套子命令

---

## 2. run-skill.js 统一 CLI 接口

项目按操作类型分为 **4 组**，每组有自己的子命令集。同一组的平台共享相同的子命令定义。

### 2.1 分组总览

| 组 | 子命令 | 输入格式 | 平台 |
|----|--------|---------|------|
| **A. 回测** | `run-backtest`, `wait`, `fetch`, `list-strategies`, `list-backtests`, `get-backtest-detail` | `.py` 代码文件 或 `.json` 配置文件 | JoinQuant, RiceQuant, THSQuant, BigQuant, 问财, 果仁网, Wizard |
| **B. Notebook** | `run-notebook`, `list-notebooks` | `.py` 代码文件 | JoinQuant Notebook, RiceQuant Notebook |
| **C. 对话** | `send-message`, `list-conversations`, `get-conversation`, `delete-conversation` | 文本消息 / 文件 | ChatGPT, Gemini |
| **D. 筛选** | `run-screen` | 自然语言 / JSON | 理杏仁 (Lixinger) |

> **Login 不在此范围**，由 `common_auth/` 统一处理。

---

### 2.2 A 组：回测 (代码 + 公式)

这是最核心的组。`run-backtest` 通过 `--code` 参数同时支持两种输入模式，由文件扩展名自动区分：

| 模式 | 文件扩展名 | 内容 | 平台举例 |
|------|-----------|------|---------|
| **代码回测** | `.py` | Python 策略代码 | JoinQuant, RiceQuant, THSQuant, BigQuant |
| **公式/配置回测** | `.json` | 选股公式 / 因子配置 | 问财, 果仁网, Wizard |

> **原则**：如果某平台目前只支持一种格式，补齐另一种。比如问财目前只有 JSON 公式，可以逐步支持 `.py` 代码输入。

#### 子命令

```
node run-skill.js run-backtest [OPTIONS]       # 提交回测（代码 or 公式）
node run-skill.js wait [OPTIONS]               # 等待回测完成（异步平台）
node run-skill.js fetch [OPTIONS]              # 获取回测结果
node run-skill.js list-strategies [OPTIONS]    # 列出策略
node run-skill.js list-backtests [OPTIONS]     # 列出历史回测
node run-skill.js get-backtest-detail [OPTIONS] # 获取单次回测详情
node run-skill.js create-strategy [OPTIONS]    # 新建策略（可选，平台支持时）
node run-skill.js delete-strategy [OPTIONS]     # 删除策略（可选，平台支持时）
```

#### 参数

| 参数 | 类型 | 适用子命令 | 说明 | 默认值 |
|------|------|-----------|------|--------|
| `--id` | string | run-backtest, wait, fetch, list-backtests | 平台策略 ID | — |
| `--code` | string | run-backtest | `.py` 策略文件 或 `.json` 配置文件 | 必填 |
| `--start` | date | run-backtest | 开始日期 YYYY-MM-DD | `2021-01-01` |
| `--end` | date | run-backtest | 结束日期 YYYY-MM-DD | `2025-03-28` |
| `--capital` | number | run-backtest | 初始资金 | `100000` |
| `--freq` | string | run-backtest | 频率 day/minute/DAILY/... | `day` |
| `--benchmark` | string | run-backtest | 基准指数 | `000300.XSHG` |
| `--backtest-id` | string | wait, fetch, get-backtest-detail | 回测 ID | fetch 可选 |
| `--no-wait` | flag | run-backtest | 异步提交，立即返回 | false |
| `--max-wait` | number | wait | 最大等待秒数 | `600` |
| `--poll-interval` | number | wait | 轮询间隔秒数 | `15` |
| `--type` | string | list-strategies | 策略类型过滤 | — |
| `--name` | string | create-strategy | 新策略名称 | — |

#### 同步 vs 异步

```
# 同步模式（默认）—— 提交 + 等待 + 获取结果，一次调完
node run-skill.js run-backtest --id xxxx --code strategy.py
→ {"status":"finished","backtest_id":"...","annualReturn":0.15,...}

# 异步模式 —— 提交即返回
node run-skill.js run-backtest --id xxxx --code strategy.py --no-wait
→ {"status":"submitted","backtest_id":"..."}

# 同步平台（问财、果仁网）：内部即为同步，no-wait 用 threading 实现
```

#### wait / fetch（异步平台用）

```
node run-skill.js wait --id xxxx --backtest-id yyyy
→ {"status":"finished","backtest_id":"yyyy","elapsed_seconds":120.5}

node run-skill.js fetch --id xxxx --backtest-id yyyy
→ {所有指标 + "raw": {...}}
```

#### list-strategies / list-backtests / get-backtest-detail

```
node run-skill.js list-strategies
→ [{"id":"...","name":"策略名"}, ...]

node run-skill.js list-backtests --id xxxx
→ [{"backtest_id":"...","status":"finished","created_at":"..."}, ...]

node run-skill.js get-backtest-detail --backtest-id yyyy
→ {"backtest_id":"...","stats":{...},"trades":[...], ...}
```

---

### 2.3 B 组：Notebook

Notebook 与回测有本质区别：
- 没有 `strategy_id` 概念 — 用 `notebook_id` 代替
- 结果是因子 score/IC/metrics，不是回测收益指标
- 流程是 Create → Execute → GetOutput，不是 Submit → Wait → Fetch

#### 子命令

```
node run-skill.js run-notebook [OPTIONS]       # 创建+执行 Notebook（快捷）
node run-skill.js create-notebook [OPTIONS]    # 仅创建 Notebook
node run-skill.js execute-cell [OPTIONS]       # 在已有 Notebook 执行代码
node run-skill.js list-notebooks               # 列出可用 Notebook
node run-skill.js delete-notebook [OPTIONS]    # 删除 Notebook
```

#### 参数

| 参数 | 类型 | 适用子命令 | 说明 | 默认值 |
|------|------|-----------|------|--------|
| `--code` | string | run-notebook, create-notebook, execute-cell | `.py` 策略代码文件 | 必填 |
| `--notebook-id` | string | run-notebook, execute-cell, delete-notebook | 复用已有 Notebook | run-notebook 可选 |
| `--start` | date | run-notebook | 开始日期 | `2021-01-01` |
| `--end` | date | run-notebook | 结束日期 | `2025-03-28` |
| `--capital` | number | run-notebook | 初始资金 | `100000` |
| `--freq` | string | run-notebook | 频率 | `day` |
| `--benchmark` | string | run-notebook | 基准指数 | `000300.XSHG` |
| `--name` | string | create-notebook | Notebook 名称 | 自动生成 |
| `--kernel` | string | create-notebook, execute-cell | Kernel 名称 | `python3` |
| `--cell-index` | int | execute-cell | 执行第几个 cell | — |
| `--timeout` | number | run-notebook, execute-cell | 超时毫秒数 | `600000` |

#### 用法

```
# 快捷模式：创建 + 执行 + 获取结果
node run-skill.js run-notebook --code strategy.py
→ {"status":"finished","notebook_id":"...","score":0.85,"metrics":{...},"factors":[...]}

# 分步模式
node run-skill.js create-notebook --code strategy.py --name "因子分析"
→ {"notebook_id":"...","url":"..."}

node run-skill.js execute-cell --notebook-id xxxx --code strategy.py
→ {"status":"finished","outputs":[...]}
```

---

### 2.4 C 组：对话 (Chat)

完全不同的交互模型：发送消息 → 接收回复。有 conversation 概念（多轮对话上下文）。

#### 子命令

```
node run-skill.js send-message [OPTIONS]        # 发送消息
node run-skill.js list-conversations [OPTIONS]  # 列出对话
node run-skill.js get-conversation [OPTIONS]    # 查看对话详情
node run-skill.js delete-conversation [OPTIONS] # 删除对话
```

#### 参数

| 参数 | 类型 | 适用子命令 | 说明 | 默认值 |
|------|------|-----------|------|--------|
| `--message` | string | send-message | 消息文本 | — |
| `--file` | string | send-message | 从文件读取消息 | — |
| `--batch` | string | send-message | 批量发送（每行一条） | — |
| `--model` | string | send-message | 模型名称 | `gpt-4` / `gemini-pro` |
| `--conversation` | string | send-message | 继续已有对话（conversation_id） | — |
| `--id` | string | get-conversation, delete-conversation | 对话 ID | 必填 |
| `--search` | string | list-conversations | 搜索关键词 | — |
| `--all` | flag | list-conversations | 列出全部（默认最近） | false |
| `--use-browser` | flag | send-message | 浏览器模式（绕过 Cloudflare） | false |

#### 用法

```
# 发送消息
node run-skill.js send-message --message "什么是夏普比率"
→ {"status":"finished","conversation_id":"...","content":"...","model":"gpt-4"}

# 从文件发送
node run-skill.js send-message --file prompt.txt

# 继续已有对话
node run-skill.js send-message --message "再解释一下" --conversation xxxx

# 列出对话
node run-skill.js list-conversations
→ [{"id":"...","title":"...","created_at":"..."}, ...]

node run-skill.js list-conversations --search "Python"

# 查看/删除对话
node run-skill.js get-conversation --id xxxx
node run-skill.js delete-conversation --id xxxx
```

---

### 2.5 D 组：筛选/数据查询

自然语言 + JSON 配置驱动的数据筛选。

#### 子命令

```
node run-skill.js run-screen [OPTIONS]          # 执行筛选
```

#### 参数

| 参数 | 类型 | 说明 | 默认值 |
|------|------|------|--------|
| `--query` | string | 自然语言筛选条件 | — |
| `--input-file` | string | 统一参数 JSON 文件 | — |
| `--url` | string | 指定页面 URL | — |
| `--limit` | int | 返回条数上限 | — |

#### 用法

```
node run-skill.js run-screen --query "PE-TTM 10年分位点 < 30%, 股息率 > 2%"
node run-skill.js run-screen --input-file conditions.json --limit 100
```

---

## 3. 统一 JSON 输出格式

### 规则

1. **stdout 最后一行必须是完整 JSON** — 其余行可以是日志
2. **错误也输出 JSON** — `{"status":"error","message":"..."}` 到 stdout
3. **指标字段统一 camelCase** — `annualReturn`, `maxDrawdown`, `sharpe`, `informationRatio` 等

### run-backtest (同步 finished)

```json
{
  "status": "finished",
  "backtest_id": "abc123...",
  "annualReturn": 0.1523,
  "totalReturn": 0.7615,
  "maxDrawdown": 0.1823,
  "sharpe": 1.52,
  "sortino": 2.13,
  "informationRatio": 1.05,
  "alpha": 0.08,
  "beta": 0.95,
  "winRate": 0.62,
  "volatility": 0.21,
  "tradeCount": 156,
  "avgHoldingDays": 12.3,
  "elapsed_seconds": 245.6,
  "raw": { ... }
}
```

### run-backtest (异步 submitted)

```json
{
  "status": "submitted",
  "backtest_id": "abc123..."
}
```

### wait

```json
{
  "status": "finished",
  "backtest_id": "abc123...",
  "elapsed_seconds": 120.5
}
```

### fetch

```json
{
  "status": "finished",
  "backtest_id": "abc123...",
  "annualReturn": 0.1523,
  "totalReturn": ...,
  ...
  "raw": { ... }
}
```

### run-notebook 输出

```json
{
  "status": "finished",
  "notebook_id": "nb123...",
  "score": 0.85,
  "metrics": {
    "ic_mean": 0.035,
    "icir": 0.62,
    "rank_ic": 0.041
  },
  "factors": ["factor_1", "factor_2"],
  "diversity": 0.72,
  "raw": { ... }
}
```

### send-message 输出

```json
{
  "status": "finished",
  "message_id": "msg_abc123",
  "conversation_id": "conv_xyz",
  "content": "夏普比率是...",
  "model": "gpt-4",
  "raw": { ... }
}
```

### 错误输出 (所有类型通用)

```json
{
  "status": "error",
  "message": "具体错误描述"
}
```

### Status 枚举

| 值 | 含义 | 适用类型 |
|----|------|---------|
| `submitted` | 已提交，正在排队或运行中 | 回测 |
| `finished` | 成功完成 | 所有 |
| `failed` | 执行失败 | 所有 |
| `timeout` | 等待超时 | 回测/Notebook |
| `error` | 系统错误（network/auth 等）| 所有 |

> **注意**：不再使用 `"ok"` / `"SUCCESS"` / `"normal_exit"` 等不同命名。

---

## 4. 共享模块 `common/skill-cli.js`

### 目的

每个 `run-skill.js` 引用此模块，消除散落各文件的 argparse 重复代码，保证参数名/输出格式统一。

### 接口设计

```javascript
// node_api/common/skill-cli.js

/**
 * 解析 CLI 参数，返回标准化 args 对象。
 * 自动处理 --key value 格式，兼容 '--' 切分。
 *
 * 返回:
 * {
 *   subcommand: "run-backtest|wait|fetch|...",
 *   id: "策略ID" | "",
 *   code: "文件路径" | "",
 *   start: "2021-01-01",
 *   end: "2025-03-28",
 *   capital: "100000",
 *   freq: "day",
 *   benchmark: "000300.XSHG",
 *   backtestId: "" | "...",
 *   noWait: false,
 *   maxWait: 600,
 *   pollInterval: 15,
 *   type: "" | "wizard",
 *       // -- any extra args stored here --
 * }
 */
export function parseArgs(defaults = {})

/**
 * 统一 JSON 输出到 stdout (最后一行)。
 * 其余行作为 console.log 日志。
 */
export function outputJSON(data)

/**
 * 错误输出 + exit。
 */
export function exitError(message, code = 1)
```

### 用法示例

```javascript
import { parseArgs, outputJSON, exitError } from '../common/skill-cli.js';

async function main() {
  const args = parseArgs();

  switch (args.subcommand) {
    case 'run-backtest': {
      const result = await runBacktest(args);
      outputJSON(result);
      break;
    }
    case 'wait': {
      const result = await waitForCompletion(args);
      outputJSON(result);
      break;
    }
    case 'fetch': {
      const result = await fetchResults(args);
      outputJSON(result);
      break;
    }
    case 'list-strategies': {
      const result = await listStrategies(args);
      outputJSON(result);
      break;
    }
    default:
      exitError(`Unknown subcommand: ${args.subcommand}`);
  }
}

main().catch(e => exitError(e.message));
```

---

## 5. 各平台 run-skill.js 现状与差距

### 5.1 A 组：回测

| 平台 | run-backtest | wait | fetch | list-strategies | list-backtests | get-backtest-detail | JSON 输出 |
|------|:---:|:---:|:---:|:---:|:---:|:---:|:---:|
| **joinquant** | ✅ (无subcmd, stdout非JSON) | ❌ | ❌ | ❌ | ❌ | ❌ | ❌ |
| **ricequant** | ✅ (无subcmd, stdout非JSON) | ❌ (Python 有) | ❌ (Python 有) | ❌ (Python 有) | ❌ (Python 有) | ❌ (Python 有) | ❌ |
| **thsquant** | ✅ (无subcmd, stdout非JSON) | ❌ | ❌ | ❌ | ❌ | ❌ | ❌ |
| **bigquant** | ✅ (无subcmd, JSON但格式异) | ❌ (Python 有) | ❌ (Python 有) | ❌ | ❌ | ❌ | ⚠️ 格式不同 |
| **10jqka** | ✅ (positional arg, stdout JSON) | N/A(同步) | N/A | N/A | N/A | N/A | ✅ |
| **guorn** | ✅ (backtest子命令, stdout非JSON) | N/A(同步) | N/A | ❌ (Python调用) | N/A | N/A | ❌ |
| **wizard** | ✅ (--run, stdout非JSON) | ❌ (Python 有) | ❌ (Python 有) | ✅ (--list) | ❌ | ❌ | ❌ |

### 5.2 B 组：Notebook

| 平台 | run-notebook | create-notebook | execute-cell | list-notebooks | delete-notebook | JSON 输出 |
|------|:---:|:---:|:---:|:---:|:---:|:---:|
| **joinquant_notebook** | ⚠️ (单模式，走 `runNotebookTest`) | ⚠️ (在 test 内) | ⚠️ | ❌ | ❌ | ✅ |
| **ricequant_notebook** | ❌ (仅 Python skeleton) | ❌ (Python skeleton) | ❌ | ❌ | ❌ | ❌ |

### 5.3 C 组：对话

| 平台 | send-message | list-conversations | get-conversation | delete-conversation | JSON 输出 |
|------|:---:|:---:|:---:|:---:|:---:|
| **chatgpt** | ✅ (--message/file/batch) | ✅ (--list/--list-all/--search) | ✅ (--show) | ✅ (--delete) | ❌ |
| **gemini** | ✅ (--message/file/batch) | ✅ (--list/--list-all/--search) | ✅ (--show) | ✅ (--delete) | ❌ |

### 5.4 D 组：筛选

| 平台 | run-screen | JSON 输出 |
|------|:---:|:---:|
| **lixinger** | ✅ (--query/--input-file) | ❌ |

### 图例

- ✅ = 已有
- ⚠️ = 部分实现/不同形式
- ❌ = 缺失，需新增到 run-skill.js
- **N/A(同步)** = 同步平台，wait/fetch 由 run-backtest 内部完成
- **Python 有** = 目前在 Python executor 中用 HTTP API 实现，按新方案应移到 run-skill.js

---

## 6. 各平台 run-skill.js 改动清单

### 6.1 joinquant_strategy/run-skill.js

**现状**：子命令无，通过 `parseArgs` 读 `--id` `--file`，输出 `console.log`

**需改**：
1. 导入 `common/skill-cli.js`，用 `parseArgs()` 替换现有解析，统一参数 `--code` 替代 `--file`
2. 新增子命令路由：`run-backtest`, `wait`, `fetch`, `list-strategies`, `list-backtests`, `get-backtest-detail`
3. `run-backtest`：复用现有提交逻辑 + 新增 `--no-wait` 逻辑
4. `wait`：调用 JoinQuant 现有 polling API（已有 `waitForCompletion` 在内部）
5. `fetch`：调用 JoinQuant 现有 `getFullReport`
6. `list-strategies`：调用 `/algorithm/index/index` 页面解析（Python executor 已有实现）
7. `list-backtests`：调用 `/algorithm/backtest/list` API
8. `get-backtest-detail`：调用 `getBacktestResult` + `getStats`
9. 所有输出改用 `outputJSON()`

**参数映射**：`--file` → `--code`

### 6.2 ricequant_strategy/run-skill.js

**现状**：子命令无，通过内置 `parseArgs` 读参数，输出 `console.log`

**需改**：
1. 导入 `common/skill-cli.js`，替换现有参数解析，统一参数 `--code` 替代 `--file`
2. 新增子命令路由 + `wait`, `fetch`, `list-strategies`, `list-backtests`, `get-backtest-detail`
3. `wait`：调用 RiceQuant HTTP API 轮询 `/api/backtest/v1/...`
4. `fetch`：调用 RiceQuant HTTP API 获取 summary+risk
5. `list-strategies`：调用 `/api/strategy/v1/...`
6. `list-backtests`：调用 `/api/backtest/v1/...`
7. 输出改用 `outputJSON()`

**参数映射**：`--file` → `--code`

### 6.3 thsquant_strategy/run-skill.js

**现状**：子命令无，通过 `parseArgs` 读参数，有 `--id` 复用逻辑，`--file` 策略文件，输出格式化文本

**需改**：
1. 导入 `common/skill-cli.js`，替换现有解析，统一参数 `--code` 替代 `--file`
2. 新增子命令路由 + `wait`, `fetch`, `list-strategies`, `list-backtests`, `get-backtest-detail`
3. `wait`：调用 THSQuant polling API `/platform/backtest/backtestloop/`
4. `fetch`：调用 THSQuant 结果查询 API
5. `list-strategies`：调用 `/platform/algorithms/queryall2/`
6. `list-backtests`：调用 `/platform/backtest/queryall/`
7. `get-backtest-detail`：调用 `/platform/backtest/queryinfo/`
8. 输出改用 `outputJSON()`
9. 保留 `--id` 可选逻辑（复用已有策略 or 创建新策略）

**参数映射**：`--file` → `--code`

### 6.4 bigquant_strategy/run-skill.js

**现状**：无子命令，有 `--strategy` `--cell-source` 而非 `--code`，JSON 输出但格式不同（task_id/run_id 代替 backtest_id，指标嵌套在 `metrics` 下）

**需改**：
1. 导入 `common/skill-cli.js`，统一子命令路由
2. 参数统一：`--strategy`/`--cell-source` → `--code`（内部根据扩展名判断是文件还是代码），`--start-date` → `--start`，`--end-date` → `--end`，`--frequency` → `--freq`
3. 新增 `wait`, `fetch`, `list-strategies` 子命令
4. JSON 输出改用 `outputJSON()`，指标展平到 top-level，字段映射 `task_id` → `backtest_id`

**字段映射**：`--strategy` → `--code`, `--start-date` → `--start`, `--end-date` → `--end`, `--frequency` → `--freq`

### 6.5 10jqka_backtest/run-skill.js

**现状**：`parseArgs` 不存在（positional arg），JSON 输出 ✅，同步平台

**需改**：
1. 改用 `parseArgs` 统一子命令路由
2. 参数统一：positional → `--code`
3. 新增 `list-strategies` 子命令（如果有平台支持）
4. 已有 JSON 输出，格式调整到统一指标
5. wait/fetch 合并到 `run-backtest`（同步平台，no-wait 模式用 threading 处理）

### 6.6 guorn_strategy/run-skill.js

**现状**：已有子命令（backtest/realtime/history/factors），`--config` 参数，无 JSON 输出，同步平台

**需改**：
1. 统一 `--config` → `--code`
2. 新增 `list-strategies` 子命令
3. 输出改用 `outputJSON()`
4. 统一指标字段 camelCase 映射
5. wait/fetch 合并到 `run-backtest`（同步平台）

### 6.7 ricequant-wizard/run-skill.js

**现状**：已有子命令（--create/--update/--run/--report/--list/--delete/--validate/--factors），mode flags，无 JSON 输出

**需改**：
1. 改用 `--code` 替代 `--config`；已有参数 `--id` `--start` `--end` `--capital` `--benchmark` 对齐较好
2. 新增 `wait`, `fetch` 子命令（或复用 --wait 透传）
3. 输出改用 `outputJSON()`
4. `--list` → `list-strategies` 子命令；`--report` → `fetch` 子命令

**参数映射**：`--config` → `--code`

### 6.8 joinquant_notebook/run-skill.js

**现状**：无子命令，通过 `parseArgs` 读 `--cell-source` `--notebook-url` `--session-file` 等，直接调 `runNotebookTest()`，JSON 输出 ✅

**需改**：
1. 导入 `common/skill-cli.js`，新增子命令路由
2. 统一参数：`--cell-source` 的内容统一走 `--code`（传入 .py 文件路径）
3. 子命令映射：
   - `run-notebook`：现有 `runNotebookTest()` 逻辑，`--code` 读文件内容填入 `cellSource`
   - `create-notebook`：只创建不执行
   - `execute-cell`：对已有 notebook_id 执行
   - `list-notebooks`：新增
   - `delete-notebook`：新增
4. 保留已有 JSON 输出格式，对齐统一输出结构

**参数映射**：`--cell-source` → `--code`

### 6.9 chatgpt_api/run-skill.js & gemini_api/run-skill.js

**现状**：ChatGPT 和 Gemini 结构几乎相同（Gemini 是 ChatGPT 的简化版）。使用 mode flags（`--login`/`--message`/`--list`/`--show`/`--delete`/`--models`/`--account` 等），输出 `console.log` 文本，无 JSON。

**需改**：
1. 导入 `common/skill-cli.js`，新增子命令路由
2. 子命令映射：
   - `send-message`：合并 `--message`/`--file`/`--batch` 逻辑，`--code` 可传入文件
   - `list-conversations`：合并 `--list`/`--list-all`/`--search` 逻辑
   - `get-conversation`：来自 `--show`
   - `delete-conversation`：来自 `--delete`
3. 参数统一：`--file` → `--code`（消息文件）；`--conversation` 保留；`--search` 保留
4. 输出改用 `outputJSON()`
5. 保留 `--login`/`--validate` 等运维命令（不在子命令路由内，兼容旧用法）
6. 多账号管理命令（`--add-account`/`--list-accounts` 等）保留原 flag 模式

**参数映射**：`--file` → `--code`（仅在 send-message 中表示消息文件）

### 6.10 lixinger-screener/browser/run-skill.js

**现状**：单一模式，`--query`/`--input-file` 参数，路由到 `main()`，无 JSON 输出。

**需改**：
1. 导入 `common/skill-cli.js`，新增子命令路由
2. `run-screen`：现有 `main()` 逻辑
3. 输入参数统一：`--input-file` → `--code`（传入 JSON 文件）
4. 输出改用 `outputJSON()`

**参数映射**：`--input-file` → `--code`（传入筛选条件 JSON 文件）

---

## 7. Python Executor 改动

### 7.1 目标：退化为薄封装

每个 Python executor 变成统一骨架：

```python
import json
import subprocess
from pathlib import Path
from typing import Any, Dict, List, Optional

SKILL_DIR = Path(__file__).resolve().parent.parent / "node_api" / "<平台名>"

class ExecutorError(Exception):
    pass

def _run_skill(subcommand: str, **kwargs) -> Dict[str, Any]:
    """调用 run-skill.js，解析 stdout 最后一行 JSON。"""
    cmd = ["node", "run-skill.js", subcommand]
    for key, value in kwargs.items():
        if value is not None and value != "" and value is not False:
            flag = "--" + key.replace("_", "-")
            if isinstance(value, bool):
                cmd.append(flag)
            else:
                cmd += [flag, str(value)]

    result = subprocess.run(cmd, capture_output=True, text=True,
                            timeout=kwargs.get("timeout", 600),
                            cwd=str(SKILL_DIR))

    if result.returncode != 0:
        raise ExecutorError(f"run-skill.js failed: {result.stderr[:500]}")

    # 从 stdout 最后一行取 JSON
    for line in reversed(result.stdout.strip().split("\n")):
        try:
            return json.loads(line)
        except json.JSONDecodeError:
            continue
    raise ExecutorError(f"No JSON in run-skill.js output")

def run_backtest(strategy_id: str = "", strategy_file: str = "",
                 start_date: str = "", end_date: str = "",
                 capital: str = "", freq: str = "", benchmark: str = "",
                 no_wait: bool = False, **kwargs) -> dict:
    return _run_skill("run-backtest",
                       id=strategy_id, code=strategy_file,
                       start=start_date, end=end_date,
                       capital=capital, freq=freq, benchmark=benchmark,
                       no_wait=no_wait, **kwargs)

def wait_for_completion(strategy_id: str = "", backtest_id: str = "",
                        max_wait_seconds: int = 600, poll_interval: int = 15) -> dict:
    return _run_skill("wait",
                       id=strategy_id, backtest_id=backtest_id,
                       max_wait=max_wait_seconds, poll_interval=poll_interval)

def fetch_results(strategy_id: str = "", backtest_id: str = "",
                  save_dir: str = "") -> dict:
    return _run_skill("fetch",
                       id=strategy_id, backtest_id=backtest_id,
                       save_dir=save_dir)

def list_strategies() -> list:
    return _run_skill("list-strategies")

def list_backtests(strategy_id: str) -> list:
    return _run_skill("list-backtests", id=strategy_id)

def get_backtest_detail(backtest_id: str) -> dict:
    return _run_skill("get-backtest-detail", backtest_id=backtest_id)
```

### 7.2 各 executor 改动范围

| 文件 | 改动内容 | 影响量 |
|------|---------|--------|
| `joinquant_executor.py` | **大改** — 删除全部 HTTP 直连代码，改用 `_run_skill("run-backtest", ...)` | 576行→约80行 |
| `ricequant_executor.py` | **大改** — 删除 wait/fetch/list HTTP 代码，提交改用 run-skill.js | 746行→约80行 |
| `thsquant_executor.py` | **大改** — 删除全部 HTTP 直连代码，改用 `_run_skill()` | 645行→约80行 |
| `bigquant_executor.py` | **大改** — 删除全部 HTTP 直连代码，改用 `_run_skill()` | 410行→约80行 |
| `wizard_executor.py` | **中改** — 删除 wait/fetch HTTP 代码，统一 `update+run`→`run-backtest` | 689行→约100行 |
| `formula_executor.py` (v2) | **小改** — 参数 `positional` → `--code` | 轻 |
| `formula_executor.py` (v1) | **小改** — 同上 | 轻 |
| `guorn_executor.py` | **小改** — `--config` → `--code`，删除 `list_strategies` HTTP 代码 | 轻 |
| `notebook_executor.py` (factor) | **小改** — 改用 `_run_skill("run-notebook", ...)` | 轻 |
| `notebook_executor.py` (ml) | **小改** — 同上 | 轻 |
| `ricequant_notebook_executor.py` | **中改** — 改用 `_run_skill()` 包装 | skeleton→约80行 |

> **ChatGPT/Gemini/理杏仁**：目前无 Python executor，不需要改。直接通过 CLI 调用。

> **顺序**：先改 JS 侧 run-skill.js，后改 Python 侧。JS 侧改完后 Python 侧用子命令验证通。

---

## 8. 改动清单总览

### 8.1 JS 侧 (核心工作)

| # | 文件 | 类型 | 优先级 |
|---|------|------|:---:|
| 1 | `common/skill-cli.js` | **新建** — 共享 CLI 工具 | P0 |
| **A 组：回测** | | | |
| 2 | `joinquant_strategy/run-skill.js` | 统一参数 + 新增子命令 + JSON 输出 | P0 |
| 3 | `ricequant_strategy/run-skill.js` | 统一参数 + 新增子命令 + JSON 输出 | P0 |
| 4 | `thsquant_strategy/run-skill.js` | 统一参数 + 新增子命令 + JSON 输出 | P0 |
| 5 | `bigquant_strategy/run-skill.js` | 统一参数 + 新增子命令 + JSON 格式对齐 | P1 |
| 6 | `10jqka_backtest/run-skill.js` | 统一参数 (positional→`--code`) | P1 |
| 7 | `guorn_strategy/run-skill.js` | 统一参数 + JSON 输出 + `list-strategies` | P1 |
| 8 | `ricequant-wizard/run-skill.js` | 统一参数 + JSON 输出 | P1 |
| **B 组：Notebook** | | | |
| 9 | `joinquant_notebook/run-skill.js` | 新增子命令路由 + 参数统一 | P1 |
| **C 组：对话** | | | |
| 10 | `chatgpt_api/run-skill.js` | 新增子命令路由 + JSON 输出 | P2 |
| 11 | `gemini_api/run-skill.js` | 新增子命令路由 + JSON 输出 | P2 |
| **D 组：筛选** | | | |
| 12 | `lixinger-screener/browser/run-skill.js` | 新增子命令路由 + JSON 输出 | P2 |

### 8.2 Python 侧 (JS 改完后做)

| # | 文件 | 类型 | 优先级 |
|---|------|------|:---:|
| 13 | `joinquant_executor.py` | 删 HTTP 直连，改用 subprocess | P2 |
| 14 | `ricequant_executor.py` | 删 HTTP 直连(wait/fetch/list)，改用 subprocess | P2 |
| 15 | `thsquant_executor.py` | 删 HTTP 直连，改用 subprocess | P2 |
| 16 | `bigquant_executor.py` | 删 HTTP 直连，改用 subprocess | P2 |
| 17 | `wizard_executor.py` | 删 HTTP 直连，统一 update+run | P2 |
| 18 | `formula_executor.py` (v2) | `positional` → `--code` | P2 |
| 19 | `formula_executor.py` (v1) | 同上 | P3 |
| 20 | `guorn_executor.py` | `--config` → `--code` | P2 |
| 21 | `notebook_executor.py` (factor) | 改用 `_run_skill("run-notebook", ...)` | P3 |
| 22 | `notebook_executor.py` (ml) | 同上 | P3 |
| 23 | `ricequant_notebook_executor.py` | 改用 `_run_skill()` 包装 | P3 |

### 8.3 不需改动的

| 项目 | 原因 |
|------|------|
| `common_auth/` | Login 已经统一，各平台共用 |
| `common/paths.js` | 路径工具已通用 |
| `common/anti-detection.js` | 无变化 |
| `common/http-security.js` | 无变化 |

---

## 9. 实施顺序

```
Phase 1: 基础设施 (P0)
├── 1. 新建 common/skill-cli.js
├── 2. 改造 joinquant_strategy/run-skill.js
├── 3. 改造 ricequant_strategy/run-skill.js
└── 4. 改造 thsquant_strategy/run-skill.js

Phase 2: 补齐回测组 (P1)
├── 5. 改造 bigquant_strategy/run-skill.js
├── 6. 改造 10jqka_backtest/run-skill.js
├── 7. 改造 guorn_strategy/run-skill.js
├── 8. 改造 ricequant-wizard/run-skill.js
└── 9. 改造 joinquant_notebook/run-skill.js

Phase 3: Python executor 简化 (P2)
├── 13-18,20. 改回测 executor → subprocess 包装
├── 19. 改问财 v1 executor 参数名
└── 21-23. 改 Notebook executor

Phase 4: 对话/筛选 + 收尾 (P2-P3)
├── 10. 改造 chatgpt_api/run-skill.js
├── 11. 改造 gemini_api/run-skill.js
└── 12. 改造 lixinger-screener/browser/run-skill.js
```

---

## 10. 讨论记录摘要

本节记录了方案讨论过程中形成的关键决策：

### 10.1 run-skill.js 定位

- `run-skill.js` 是**唯一引擎入口**，不是"可替换模块"
- Python、其他程序、人都通过它调用平台功能
- Login 不在此范围，由 `common_auth/` 统一负责

### 10.2 是否存在"浏览器提交"模式？

- **是**。问财、果仁网这类浏览器自动化平台，其 `run-skill.js` 内部通过 Playwright 操作浏览器
- 这不是"新模式"，而是**实现细节**——对外接口（子命令/参数/JSON）和其他平台完全一致
- 调用方不需要知道底层是 HTTP API 还是 Playwright

### 10.3 Python executor 角色

- 不再是"引擎"或"包含业务逻辑"的模块
- 退化为 `subprocess.run(["node", "run-skill.js", ...])` 的薄包装
- 所有 Python executor 文件骨架基本一样
- Python 侧尽量少改，重心在 JS 侧

### 10.4 为什么不用 HTTP 直连？

- Python executor 当前自己实现了 HTTP 直连（JoinQuant/THSQuant/RiceQuant/BigQuant），绕开了 run-skill.js
- 这导致：同一功能的代码存在于**两个地方**（JS 和 Python），认知/维护成本翻倍
- 正确做法：把功能集中到 run-skill.js，Python 只做 subprocess 调用

### 10.5 共享代码 vs 独立文件

- 不做"代码合并"——每个 run-skill.js 保持独立
- 做"接口对齐"——通过 `common/skill-cli.js` 统一参数解析和输出格式
- 每个文件读起来"一模一样"的结构，但内部实现仍各自处理平台差异

### 10.6 路径常量

- 使用相对路径 `Path(__file__).resolve().parent.parent` 风格
- 不再硬编码 `/Users/fengzhi/...` 绝对路径

### 10.7 Wizard sync 模式

- 保持现状：`--wait` 透传到 Node.js，不做额外改造
- 这样可以减少改动量

### 10.8 状态值统一

- `"ok"` / `"SUCCESS"` / `"normal_exit"` → 统一用 `"finished"` / `"submitted"` / `"failed"` / `"timeout"` / `"error"`

### 10.9 四组分类

- **A 回测组**（7 平台）是最大的一组，分代码模式 `.py` 和公式模式 `.json`，由 `--code` 参数扩展名自动区分
- **B Notebook 组**（2 平台）与回测有本质区别：用 `notebook_id` 而非 `strategy_id`，结果是因子 score 而非回测收益
- **C 对话组**（2 平台）完全不同的交互模型：消息收发、多轮对话，没有"回测"概念
- **D 筛选组**（1 平台）自然语言驱动的数据查询
- 四组互不干扰，新增平台只需判断属于哪组、需要实现那组的子命令

### 10.10 缺失接口处理

- 如果某平台缺少对应的平台 API（如问财没有 `list-strategies` API），run-skill.js 中该子命令返回 `{"status":"error","message":"not supported"}`
- 如果某平台目前只支持一种 `--code` 格式（如问财只支持 `.json`），可以后续逐步补齐 `.py` 支持
- 不强制所有平台实现所有子命令，但要返回明确的"不支持"信息而非静默失败
