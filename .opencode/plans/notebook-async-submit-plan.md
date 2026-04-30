# JoinQuant Notebook 异步提交模式 - 实现计划（修订版）

## 一、现状分析

### 1.1 现有子命令 (`joinquant_notebook/run-skill.js`)

| 子命令 | 功能 | 执行模式 | 状态 |
|--------|------|---------|------|
| `run-notebook` | 创建→执行→获取结果→清理（全生命周期） | **同步阻塞** | ✅ 已有 |
| `create-notebook` | 创建 Notebook（可选写入代码） | 同步 | ✅ 已有 |
| `execute-cell` | 执行指定 Cell | **同步阻塞** | ✅ 已有 |
| `list-notebooks` | 列出所有 Notebook/Session | 同步 | ✅ 已有 |
| `delete-notebook` | 删除 Notebook | 同步 | ✅ 已有 |

### 1.2 执行架构

Notebook 平台使用 **WebSocket 直连 Jupyter Kernel** 执行代码：

```
Client (Node.js)  ──WebSocket──>  Jupyter Kernel (JoinQuant 服务端)
       │
       └── 保持连接，等待 execute_reply + status:idle
```

**关键特征**：
- 执行过程中必须保持 WebSocket 连接
- 收到 `execute_reply` 和 `status:idle` 后才算完成
- 超时通过本地 `setTimeout` 控制

### 1.3 批量执行脚本 (`batch_run_notebook_jq558.js`)

存在一个独立的批量执行脚本，但**不是通过 `run-skill.js` 调用**：

- 循环多个策略文件，逐个执行
- 使用 `state.json` 和 `submissions.jsonl` 记录进度
- 每个任务**仍然同步阻塞等待完成**
- 不支持"提交后离开，稍后查询"

### 1.4 现有 Notebook "回测"实现

Notebook 中没有 JoinQuant 回测引擎，现有的"回测"都是**手写模拟**：

| 文件 | 回测方式 | 状态 |
|------|---------|------|
| `defense_offense_combo_test.py` | 手动遍历交易日，手动计算持仓市值 | 可用 |
| `rfscore_v2_full_backtest.py` | 手动月度调仓循环 | 可用 |
| `strategy_adapter.py` | 提供 `MockContext`/`MockPortfolio`，Mock 粗糙 | 基础框架 |
| `notebook_adapter_template.py` | **只写了 34 行就停了**，注释写着 "Mocking all JoinQuant Trade APIs in a Notebook is ALOT of code" | ❌ 未完成 |
| `capacity_slippage_test.py` | 手动遍历+容量/滑点测试 | 可用 |

---

## 二、与其他平台对比

### 2.1 回测平台 (`joinquant_strategy`)

```javascript
// 异步提交模式
node run-skill.js run-backtest --id xxx --code xxx.py --no-wait
// 返回: { status: 'submitted', backtest_id: 'xxx' }

// 稍后查询
node run-skill.js wait --id xxx --backtest-id xxx
node run-skill.js fetch --id xxx --backtest-id xxx
```

**服务端有任务队列**：
- 提交 → 返回 backtestId
- 轮询 `/algorithm/backtest/result?backtestId=xxx`
- 状态机：pending → running → finished/error

### 2.2 同花顺平台 (`10jqka_backtest`)

- 返回 `task_id`
- 问财引擎异步执行

### 2.3 BigQuant 平台 (`bigquant_strategy`)

- 完整的 `taskruns` API
- `task_id` → 查询 taskruns 状态

### 2.4 对比总结

| 平台 | 异步提交 | 服务端任务队列 | 查询机制 |
|------|---------|---------------|---------|
| `joinquant_strategy` | ✅ `--no-wait` | ✅ 有 | 轮询 API |
| `10jqka_backtest` | ✅ 返回 task_id | ✅ 有 | 轮询 API |
| `bigquant_strategy` | ✅ taskruns API | ✅ 有 | taskruns API |
| **`joinquant_notebook`** | ❌ 缺失 | ❌ **没有** | **需本地维护** |

---

## 三、核心难点

### 3.1 Notebook 平台没有原生的"任务队列"

- **回测平台**：JoinQuant 服务端有任务队列，提交后后台执行，有状态机
- **Notebook 平台**：通过 WebSocket 直连 Kernel 执行，**服务端没有任务队列机制**

### 3.2 Notebook 回测 ≠ 回测平台回测

**回测平台**：
- 有专有回测引擎：撮合引擎、滑点模拟、订单队列
- 支持 `initialize()` + `handle_data()` + `before_trading()` 完整框架
- 支持 `order_target_value`、`order_value` 等交易 API
- 支持分钟级回测

**Notebook 平台**：
- 没有回测引擎，必须手写模拟回测逻辑
- 没有撮合、滑点、订单队列
- 适合简单策略（月度调仓、因子验证、数据探查）
- 不适合复杂策略（日内交易、条件单、止损止盈）

### 3.3 `create_backtest` 不是解决方案

JoinQuant 文档提到 Notebook 支持在 Python 中调用 `create_backtest(algorithm_id, ...)` 和 `get_backtest(backtest_id)`。

**但这不能解决"回测资源不够"的问题**：
- `create_backtest` 本质上还是调用**回测平台的引擎**，只是入口换成 Notebook
- 回测资源受限时，通过 Notebook 调也一样受限
- 仍然需要 `algorithm_id`（即回测平台上已有策略 ID）

### 3.4 解决方案

**本地维护任务状态**：
1. fork 独立的 Node.js 子进程执行 Notebook
2. 主进程立即退出，返回 task_id
3. 子进程通过读写本地 `.tasks/{task_id}.json` 更新状态
4. 查询命令读取 state 文件返回结果

---

## 四、方案问题与修正

### 4.1 回测结果格式不统一

**现有 Notebook 回测的输出格式各异**：
- 有的直接 `print()` 输出文本
- 有的写 JSON 文件到指定路径
- 有的用 `BACKTEST_RESULT_BLOCK_START/END` 标记（`batch_run_notebook_jq558.js` 中使用）
- 指标计算方式不同（有的用月度、有的用日度）

**回测平台的输出是标准化的**：
- 统一的 `getBacktestStats` 接口
- 标准的风险指标格式

**修正建议**：定义统一的 Notebook 回测结果输出格式（见 4.3）。

### 4.2 异步方案的使用场景需明确

| 场景 | 真正需要异步？ | 说明 |
|------|--------------|------|
| 回测资源不够，用 Notebook 代替 | ❌ 不需要 | Notebook 执行本身就很快（秒级~分钟级），等待时间可接受 |
| 批量提交多个策略 | ✅ 需要 | 同时提交多个策略，不想逐个等待 |
| 长时间运行的策略 | ✅ 需要 | 某些策略需要 10+ 分钟执行 |
| 集成到自动化流水线 | ✅ 需要 | 需要 submit → check 的分离模式 |

**结论**：异步提交主要用于**批量提交**和**流水线集成**场景。单个简单策略直接用 `run-notebook` 即可。

### 4.3 修正：统一 Notebook 回测结果输出

**核心思路**：定义标准的 Python 回测模板，让 Notebook 回测结果格式与回测平台对齐。

#### 标准输出格式

```python
import json

result = {
    "total_returns": 0.1523,        # 总收益率
    "annual_returns": 0.0845,       # 年化收益率
    "max_drawdown": -0.0621,        # 最大回撤
    "sharpe": 1.23,                 # 夏普比率
    "win_rate": 0.58,               # 胜率
    "trade_count": 42,              # 交易次数
    "benchmark_returns": 0.0312,    # 基准收益率
}

print("BACKTEST_RESULT_BLOCK_START")
print(json.dumps(result, ensure_ascii=False))
print("BACKTEST_RESULT_BLOCK_END")
```

#### JS 端解析（已有，在 `batch_run_notebook_jq558.js` 中）

```javascript
const match = output.match(/BACKTEST_RESULT_BLOCK_START\n([\s\S]*?)\nBACKTEST_RESULT_BLOCK_END/);
if (match) {
  summaryData = JSON.parse(match[1]);
}
```

#### 标准回测模板

提供一个标准的 Notebook 回测 Python 模板 `templates/notebook_backtest_template.py`：
- 封装通用的回测循环（遍历交易日、调仓、计算持仓市值）
- 封装通用的指标计算（总收益、年化、夏普、回撤）
- 统一输出 `BACKTEST_RESULT_BLOCK`
- 用户只需实现 `select_stocks(date)` 选股函数

---

## 五、实现计划

### 5.1 新增子命令

| 子命令 | 功能 | 输入 | 输出 |
|--------|------|------|------|
| `submit-notebook` | 提交 Notebook 任务（不等待结果） | `--code`, `--timeout`, `--name`, `--mode` | `task_id`, `notebook_url` |
| `check-notebook` | 查询任务状态/结果 | `--task-id` | `status`, `outputs`, `error` |
| `list-tasks` | 列出所有已提交任务 | `--status`, `--limit` | 任务列表 |
| `cancel-task` | 取消正在执行的任务 | `--task-id` | 取消结果 |

### 5.2 文件结构

```
joinquant_notebook/
├── run-skill.js              # 修改：新增 4 个子命令
├── request/
│   ├── task-manager.js       # 新增：任务管理器（创建/查询/取消）
│   └── task-runner.js        # 新增：后台执行器（fork 子进程执行）
├── templates/
│   └── notebook_backtest_template.py  # 新增：标准回测模板
└── .tasks/                   # 新增：任务状态目录
    ├── state.json            # 任务索引
    └── {task_id}.json        # 单个任务状态文件
```

### 5.3 任务状态流转

```
pending → running → finished
                    → error
pending → cancelled
```

| 状态 | 含义 |
|------|------|
| `pending` | 任务已创建，尚未开始执行 |
| `running` | 正在执行中 |
| `finished` | 执行完成 |
| `error` | 执行出错 |
| `cancelled` | 用户取消 |

---

## 六、核心模块设计

### 6.1 task-manager.js（任务管理器）

**职责**：创建任务、查询状态、管理任务索引

#### API 设计

```javascript
// 创建新任务，返回 task_id
export async function createTask(options) {
  // 1. 生成 task_id: task_YYYYMMDD_HHMMSS_random
  // 2. 初始化 task state 文件: .tasks/{task_id}.json
  // 3. 写入 state.json 索引
  // 4. 返回 { task_id, notebook_url, status: 'pending' }
}

// 查询任务状态
export async function getTask(taskId) {
  // 1. 读取 .tasks/{task_id}.json
  // 2. 如果文件不存在 → error
  // 3. 返回 task state
}

// 列出所有任务
export async function listTasks(options = {}) {
  // 1. 读取 state.json
  // 2. 支持 --status filter (pending/running/finished/error/cancelled)
  // 3. 支持 --limit N
  // 4. 返回任务列表
}

// 取消任务
export async function cancelTask(taskId) {
  // 1. 读取 task state
  // 2. 如果 status === 'running'，kill 子进程
  // 3. 更新状态为 'cancelled'
  // 4. 保存
}

// 更新任务状态（由 task-runner 调用）
export async function updateTask(taskId, updates) {
  // 1. 读取现有 state
  // 2. 合并 updates
  // 3. 更新 updated_at
  // 4. 保存
}
```

### 6.2 task-runner.js（后台执行器）

**职责**：fork 子进程执行 Notebook，异步保存结果

#### 执行流程

```javascript
export async function runTaskAsync(taskId, options) {
  // 1. 更新状态为 running
  await updateTask(taskId, { 
    status: 'running', 
    started_at: new Date().toISOString(),
    pid: process.pid 
  });

  // 2. 执行 Notebook（复用现有 runNotebookTest）
  try {
    const result = await runNotebookTest({
      cellSource: codeContent,
      notebookBaseName: taskName,
      notebookUrl: options.notebookUrl,
      createNew: true,
      autoShutdown: true,
      autoDeleteNotebook: options.noDelete !== true,
      timeoutMs: options.timeoutMs,
      mode: options.mode || 'partial'
    });
    
    // 3. 解析 BACKTEST_RESULT_BLOCK（如果有）
    let summaryData = null;
    for (const exec of result.executions) {
      const output = exec.textOutput || '';
      const match = output.match(/BACKTEST_RESULT_BLOCK_START\n([\s\S]*?)\nBACKTEST_RESULT_BLOCK_END/);
      if (match) {
        try { summaryData = JSON.parse(match[1]); } catch {}
      }
    }
    
    // 4. 成功：更新状态
    await updateTask(taskId, {
      status: 'finished',
      completed_at: new Date().toISOString(),
      result: {
        notebook_url: result.notebookUrl,
        notebook_id: result.notebookPath,
        executions: result.executions,
        summary: summaryData,
        mode: result.mode
      }
    });
  } catch (error) {
    // 5. 失败：更新状态
    await updateTask(taskId, {
      status: 'error',
      completed_at: new Date().toISOString(),
      error: error.message
    });
  }
}
```

#### 关键点

- `run-skill.js` 调用 `createTask()` 后，立即 `outputJSON` 返回 task_id
- 然后 fork 一个独立的 Node.js 进程运行 `task-runner.js`
- 主进程退出，后台进程继续执行
- 后台进程通过读写 `.tasks/{task_id}.json` 来更新状态

### 6.3 fork 实现

```javascript
import { fork } from 'node:child_process';

// 在 submit-notebook 中
const child = fork(taskRunnerPath, [taskId, JSON.stringify(options)], {
  detached: true,  // 脱离父进程
  stdio: 'ignore'  // 不继承 stdin/stdout/stderr
});
child.unref();  // 允许父进程独立退出
```

---

## 七、Task State 文件格式

### 7.1 单个任务状态文件 `.tasks/{task_id}.json`

```json
{
  "task_id": "task_20260430_120006_a1b2c3",
  "status": "running",
  "created_at": "2026-04-30T12:00:06.000Z",
  "started_at": "2026-04-30T12:00:07.000Z",
  "completed_at": null,
  "updated_at": "2026-04-30T12:00:07.000Z",
  "code_path": "/path/to/strategy.py",
  "code_preview": "from jqdata import *...",
  "notebook_id": "strategy_run_20260430_120006.ipynb",
  "notebook_url": "https://www.joinquant.com/user/xxx/notebooks/...",
  "timeout_ms": 600000,
  "mode": "partial",
  "pid": 12345,
  "result": null,
  "error": null
}
```

### 7.2 任务索引 `.tasks/state.json`

```json
{
  "task_20260430_120006_a1b2c3": {
    "status": "running",
    "created_at": "2026-04-30T12:00:06.000Z",
    "code_path": "/path/to/strategy.py"
  },
  "task_20260430_115000_d4e5f6": {
    "status": "finished",
    "created_at": "2026-04-30T11:50:00.000Z",
    "code_path": "/path/to/another.py"
  }
}
```

---

## 八、CLI 接口定义

### 8.1 submit-notebook

```bash
node run-skill.js submit-notebook \
  --code strategy.py \
  --name "策略测试" \
  --timeout 1800000 \
  --mode partial \
  --no-delete
```

**成功输出**：
```json
{
  "status": "submitted",
  "task_id": "task_20260430_120006_a1b2c3",
  "notebook_url": "https://www.joinquant.com/user/xxx/notebooks/...",
  "message": "Task submitted. Use 'check-notebook --task-id <id>' to query status."
}
```

### 8.2 check-notebook

```bash
node run-skill.js check-notebook --task-id task_20260430_120006_a1b2c3
```

**running 状态输出**：
```json
{
  "status": "running",
  "task_id": "task_20260430_120006_a1b2c3",
  "created_at": "2026-04-30T12:00:06.000Z",
  "started_at": "2026-04-30T12:00:07.000Z",
  "notebook_url": "https://..."
}
```

**finished 状态输出**：
```json
{
  "status": "finished",
  "task_id": "task_20260430_120006_a1b2c3",
  "created_at": "2026-04-30T12:00:06.000Z",
  "completed_at": "2026-04-30T12:05:30.000Z",
  "elapsed_seconds": 323,
  "notebook_url": "https://...",
  "result": {
    "summary": {
      "total_returns": 0.1523,
      "annual_returns": 0.0845,
      "max_drawdown": -0.0621,
      "sharpe": 1.23,
      "win_rate": 0.58
    },
    "executions": [
      {
        "cell_index": 0,
        "status": "ok",
        "text_output": "策略收益率: 15.23%",
        "outputs": [...]
      }
    ]
  }
}
```

**error 状态输出**：
```json
{
  "status": "error",
  "task_id": "task_20260430_120006_a1b2c3",
  "error": "执行超时：600000ms",
  "notebook_url": "https://..."
}
```

### 8.3 list-tasks

```bash
node run-skill.js list-tasks
node run-skill.js list-tasks --status running
node run-skill.js list-tasks --limit 5
```

**输出**：
```json
{
  "status": "finished",
  "tasks": [
    {
      "task_id": "task_20260430_120006_a1b2c3",
      "status": "running",
      "created_at": "2026-04-30T12:00:06.000Z",
      "code_path": "/path/to/strategy.py"
    }
  ],
  "total": 10,
  "pending": 2,
  "running": 3,
  "finished": 4,
  "error": 1
}
```

### 8.4 cancel-task

```bash
node run-skill.js cancel-task --task-id task_20260430_120006_a1b2c3
```

**输出**：
```json
{
  "status": "finished",
  "task_id": "task_20260430_120006_a1b2c3",
  "message": "Task cancelled"
}
```

---

## 九、修改清单

### 9.1 修改文件

| 文件 | 修改内容 |
|------|---------|
| `run-skill.js` | 新增 4 个子命令的 dispatch 和实现函数 |
| `paths.js` | 新增 `.tasks/` 目录路径常量 |

### 9.2 新增文件

| 文件 | 功能 |
|------|------|
| `request/task-manager.js` | 任务管理器：创建/查询/取消/更新任务 |
| `request/task-runner.js` | 后台执行器：fork 子进程执行 Notebook |
| `templates/notebook_backtest_template.py` | 标准 Notebook 回测模板（封装通用回测循环和指标计算） |

---

## 十、使用流程示例

### 10.1 基本流程

```bash
# 1. 提交任务
node run-skill.js submit-notebook --code strategy.py
# → 返回 task_id

# 2. 稍后查询状态
node run-skill.js check-notebook --task-id task_xxx
# → status: running

# 3. 等待完成后查询结果
node run-skill.js check-notebook --task-id task_xxx
# → status: finished, 包含结果
```

### 10.2 批量提交

```bash
# 批量提交多个策略
for f in strategies/*.py; do
  node run-skill.js submit-notebook --code "$f" --name "$(basename $f)"
done

# 查看所有任务状态
node run-skill.js list-tasks

# 查看正在运行的任务
node run-skill.js list-tasks --status running
```

### 10.3 任务管理

```bash
# 取消任务
node run-skill.js cancel-task --task-id task_xxx

# 查看某个任务的详细信息
node run-skill.js check-notebook --task-id task_xxx
```

---

## 十一、注意事项

1. **后台进程管理**：使用 `detached: true` 和 `unref()` 让子进程独立运行
2. **状态文件安全**：多个任务同时写入 state.json 需要加锁（或使用独立文件）
3. **进程清理**：cancel-task 时通过 pid kill 子进程，并清理 notebook
4. **超时处理**：子进程内部的超时由 `runNotebookTest` 控制，外部也可以加 watchdog
5. **跨会话**：任务状态持久化在文件中，CLI 退出后仍可查询
6. **并发限制**：JoinQuant 有并发限制，批量提交时需要控制数量
7. **回测能力边界**：Notebook 回测是简化模拟，不支持撮合引擎、滑点、订单队列等
8. **结果格式统一**：需定义标准 Python 输出模板，用 `BACKTEST_RESULT_BLOCK` 标记
9. **`create_backtest` 不可用**：它调用同一回测引擎，无法解决资源不够的问题
10. **`notebook_adapter_template.py` 未完成**：现有模板只写了 34 行，Mock 框架不完整
