# JoinQuant Notebook 异步提交模式 - 实现计划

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

### Notebook 平台没有原生的"任务队列"

- **回测平台**：JoinQuant 服务端有任务队列，提交后后台执行，有状态机
- **Notebook 平台**：通过 WebSocket 直连 Kernel 执行，**服务端没有任务队列机制**

### 解决方案

**本地维护任务状态**：
1. fork 独立的 Node.js 子进程执行 Notebook
2. 主进程立即退出，返回 task_id
3. 子进程通过读写本地 `.tasks/{task_id}.json` 更新状态
4. 查询命令读取 state 文件返回结果

---

## 四、实现计划

### 4.1 新增子命令

| 子命令 | 功能 | 输入 | 输出 |
|--------|------|------|------|
| `submit-notebook` | 提交 Notebook 任务（不等待结果） | `--code`, `--timeout`, `--name`, `--mode` | `task_id`, `notebook_url` |
| `check-notebook` | 查询任务状态/结果 | `--task-id` | `status`, `outputs`, `error` |
| `list-tasks` | 列出所有已提交任务 | `--status`, `--limit` | 任务列表 |
| `cancel-task` | 取消正在执行的任务 | `--task-id` | 取消结果 |

### 4.2 文件结构

```
joinquant_notebook/
├── run-skill.js              # 修改：新增 4 个子命令
├── request/
│   ├── task-manager.js       # 新增：任务管理器（创建/查询/取消）
│   └── task-runner.js        # 新增：后台执行器（fork 子进程执行）
└── .tasks/                   # 新增：任务状态目录
    ├── state.json            # 任务索引
    └── {task_id}.json        # 单个任务状态文件
```

### 4.3 任务状态流转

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

## 五、核心模块设计

### 5.1 task-manager.js（任务管理器）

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

### 5.2 task-runner.js（后台执行器）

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
    
    // 3. 成功：更新状态
    await updateTask(taskId, {
      status: 'finished',
      completed_at: new Date().toISOString(),
      result: {
        notebook_url: result.notebookUrl,
        notebook_id: result.notebookPath,
        executions: result.executions,
        mode: result.mode
      }
    });
  } catch (error) {
    // 4. 失败：更新状态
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

### 5.3 fork 实现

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

## 六、Task State 文件格式

### 6.1 单个任务状态文件 `.tasks/{task_id}.json`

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

### 6.2 任务索引 `.tasks/state.json`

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

## 七、CLI 接口定义

### 7.1 submit-notebook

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

### 7.2 check-notebook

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

### 7.3 list-tasks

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

### 7.4 cancel-task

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

## 八、修改清单

### 8.1 修改文件

| 文件 | 修改内容 |
|------|---------|
| `run-skill.js` | 新增 4 个子命令的 dispatch 和实现函数 |
| `paths.js` | 新增 `.tasks/` 目录路径常量 |

### 8.2 新增文件

| 文件 | 功能 |
|------|------|
| `request/task-manager.js` | 任务管理器：创建/查询/取消/更新任务 |
| `request/task-runner.js` | 后台执行器：fork 子进程执行 Notebook |

---

## 九、使用流程示例

### 9.1 基本流程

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

### 9.2 批量提交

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

### 9.3 任务管理

```bash
# 取消任务
node run-skill.js cancel-task --task-id task_xxx

# 查看某个任务的详细信息
node run-skill.js check-notebook --task-id task_xxx
```

---

## 十、注意事项

1. **后台进程管理**：使用 `detached: true` 和 `unref()` 让子进程独立运行
2. **状态文件安全**：多个任务同时写入 state.json 需要加锁（或使用独立文件）
3. **进程清理**：cancel-task 时通过 pid kill 子进程，并清理 notebook
4. **超时处理**：子进程内部的超时由 `runNotebookTest` 控制，外部也可以加 watchdog
5. **跨会话**：任务状态持久化在文件中，CLI 退出后仍可查询
6. **并发限制**：JoinQuant 有并发限制，批量提交时需要控制数量
