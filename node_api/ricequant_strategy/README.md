# RiceQuant Strategy Runner

在 RiceQuant Notebook 和策略编辑器中运行策略代码的完整工具集。

## 核心功能

- **Notebook 运行**：无 180 分钟/天时间限制
- **策略编辑器回测**：完整的回测框架支持
- **Session 自动管理**：自动登录、验证、自动刷新
- **多种部署模式**：独立 notebook、临时 notebook、复用现有 notebook

---

## 快速开始

### 1. 环境配置

```bash
# 安装依赖
npm install

# 创建 .env 文件
cat > .env << 'ENVEOF'
RICEQUANT_USERNAME=your_username
RICEQUANT_PASSWORD=your_password
RICEQUANT_NOTEBOOK_URL=https://www.ricequant.com/research
ENVEOF
```

### 2. 快速运行示例

```bash
# Notebook 模式（推荐）
node run-strategy.js --strategy examples/simple_backtest.py

# 策略编辑器模式
node run-skill.js --id <strategyId> --file examples/simple_backtest.py

# 列出所有策略
npm run list
```

---

## 命令行接口 (CLI)

### npm Scripts

| 命令 | 说明 |
|------|------|
| `npm run capture` | 捕获 RiceQuant Notebook session |
| `npm run run` | 运行策略（等同于 `run-skill.js`） |
| `npm run strategy` | 运行策略（等同于 `run-skill.js`） |
| `npm run demo` | 运行示例策略 simple_backtest.py |
| `npm run demo-cleanup` | 运行示例策略并自动清理 |
| `npm run test` | 功能验证测试 |
| `npm run test:session` | Session 管理测试 |
| `npm run test:boundary` | 边界情况测试 |
| `npm run test:error` | 错误场景测试 |
| `npm run test:comprehensive` | 综合测试 |
| `npm run test:all` | 运行所有测试（Shell 脚本） |
| `npm run list` | 列出 RiceQuant 账户下的所有策略 |
| `npm run report` | 获取回测报告 |

---

## 核心脚本详解

### run-strategy.js - Notebook 策略运行

在 RiceQuant Notebook 中执行策略代码，无时间限制。

```bash
node run-strategy.js [选项]
```

**选项：**

| 参数 | 说明 | 默认值 |
|------|------|--------|
| `--strategy <path>` | 策略文件路径（.py） | - |
| `--cell-source <code>` | 直接执行的 Python 代码 | - |
| `--notebook-url <url>` | Notebook URL | 从 .env 读取 |
| `--timeout-ms <ms>` | 执行超时时间（毫秒） | 60000 |
| `--cell-index <idx>` | 执行指定 cell（last 或索引） | last |
| `--cell-marker <text>` | 查找包含标记的 cell 并执行 | - |
| `--mode <mode>` | all: 执行所有 cells | partial |
| `--create-new` | 创建新的独立 notebook | false |
| `--cleanup` | 运行后自动删除 notebook | false |
| `--notebook-base-name <name>` | 新 notebook 基础名称 | strategy_run |
| `--kernel-name <name>` | Jupyter kernel 名称 | python3 |
| `--auto-shutdown` | 执行后关闭 session | true |
| `--no-shutdown` | 不关闭 session | - |
| `--session-file <path>` | Session 文件路径 | - |

**示例：**

```bash
# 从文件运行策略
node run-strategy.js --strategy examples/simple_backtest.py

# 直接执行代码
node run-strategy.js --cell-source "print('hello world')"

# 增加超时时间
node run-strategy.js --strategy your_strategy.py --timeout-ms 300000

# 执行特定 cell
node run-strategy.js --cell-index 0

# 使用 cell 标记查找并执行
node run-strategy.js --cell-marker "# INSERT CODE HERE"

# 创建独立 notebook
node run-strategy.js --strategy your_strategy.py --create-new

# 创建独立 notebook 并自动清理
node run-strategy.js --strategy your_strategy.py --create-new --cleanup

# 不关闭 session（用于调试）
node run-strategy.js --strategy your_strategy.py --no-shutdown
```

---

### run-skill.js - 策略编辑器回测

在 RiceQuant 策略编辑器中运行回测。

```bash
node run-skill.js --id <strategyId> --file <path> [选项]
```

**选项：**

| 参数 | 说明 | 默认值 |
|------|------|--------|
| `--id <id>` | RiceQuant 策略 ID | **必需** |
| `--file <path>` | 本地策略文件路径 | **必需** |
| `--start <date>` | 回测开始日期 | 2021-01-01 |
| `--end <date>` | 回测结束日期 | 2025-03-28 |
| `--capital <num>` | 初始资金 | 100000 |
| `--freq <mode>` | 频率（day/minute） | day |
| `--benchmark <id>` | 基准指数 | 000300.XSHG |
| `--no-wait` | 不等待回测完成 | false |
| `--wait-if-full` | 容量满时等待 | false |
| `--max-running <num>` | 最大并发数 | 3 |

**示例：**

```bash
# 基本用法
node run-skill.js --id 1234567 --file strategy.py

# 自定义日期和资金
node run-skill.js --id 1234567 --file strategy.py --start 2023-01-01 --end 2024-12-31 --capital 500000

# 不等待回测完成
node run-skill.js --id 1234567 --file strategy.py --no-wait

# 容量满时等待
node run-skill.js --id 1234567 --file strategy.py --wait-if-full --max-running 5
```

---

### fetch-report.js - 获取回测报告

获取指定回测的完整报告。

```bash
node fetch-report.js --id <backtestId> [--strategy <strategyId>] [--full]
```

**选项：**

| 参数 | 说明 |
|------|------|
| `--id <id>` | 回测 ID（backtestId） |
| `--backtestId <id>` | 回测 ID（等同于 --id） |
| `--strategy <id>` | 策略 ID（可选） |
| `--strategyId <id>` | 策略 ID（等同于 --strategy） |
| `--full` | 保存完整报告到文件 |
| `--save` | 保存完整报告（等同于 --full） |

**示例：**

```bash
# 获取报告摘要
node fetch-report.js --id abc123def456

# 获取完整报告
node fetch-report.js --id abc123def456 --full

# 指定策略 ID
node fetch-report.js --id abc123def456 --strategy 1234567
```

---

### list-strategies.js - 列出策略

列出 RiceQuant 账户下的所有策略。

```bash
node list-strategies.js
```

**输出格式：**

```
Available Strategies:
------------------------------------------------------------
ID           | Name
------------------------------------------------------------
1234567      | my_strategy
7654321      | another_strategy
------------------------------------------------------------
Total: 2 strategies
```

---

### create_rq_strategy.js - 创建策略

创建新策略或复用已有同名策略。

```bash
node create_rq_strategy.js --name <name> --file <path>
```

**选项：**

| 参数 | 说明 |
|------|------|
| `--name <name>` | 策略名称 |
| `--file <path>` | 策略文件路径（.py） |

**输出（JSON）：**

```json
{
  "strategy_id": "2418671",
  "strategy_name": "autoresearch_rfscore7_pb10",
  "action": "created"
}
```

**action 值：**
- `created`：新建策略
- `reused`：复用已有策略

**示例：**

```bash
node create_rq_strategy.js --name my_strategy --file strategy.py
```

---

### run-backtest.js - 完整回测流程

创建策略、运行回测、获取结果、自动清理。

```bash
node run-backtest.js <codeFile> [startDate] [endDate] [capital]
```

**参数：**

| 参数 | 说明 | 默认值 |
|------|------|--------|
| `codeFile` | 策略 Python 文件路径 | **必需** |
| `startDate` | 回测开始日期 | 2021-01-01 |
| `endDate` | 回测结束日期 | 2025-03-28 |
| `capital` | 初始资金 | 100000 |

**示例：**

```bash
# 基本用法
node run-backtest.js strategy.py

# 自定义参数
node run-backtest.js strategy.py 2023-01-01 2024-12-31 500000
```

---

### test-backtest.js - 回测测试

测试回测功能，与 run-backtest.js 类似但使用不同 API。

```bash
node test-backtest.js <codeFile> [startDate] [endDate] [capital]
```

---

### ricequant_data_cli.js - 数据接口 CLI

通过 Notebook 执行 RiceQuant 数据 API。

```bash
node ricequant_data_cli.js <function> [json_args] [选项]
```

**可用函数：**

| 函数 | 说明 |
|------|------|
| `get_index_components` | 获取指数成分股 |
| `get_trading_calendar` | 获取交易日历 |

**选项：**

| 参数 | 说明 | 默认值 |
|------|------|--------|
| `--timeout-ms <ms>` | 超时时间 | 120000 |

**示例：**

```bash
# 获取指数成分股
node ricequant_data_cli.js get_index_components '{"index_symbol":"000300.XSHG"}'

# 获取最近 10 个交易日
node ricequant_data_cli.js get_trading_calendar '{"count":10}'

# 指定日期范围
node ricequant_data_cli.js get_trading_calendar '{"start_date":"2024-01-01","end_date":"2024-12-31"}'

# 自定义超时
node ricequant_data_cli.js get_index_components '{}' --timeout-ms 60000
```

---

### debug-api.js - API 调试

调试 RiceQuant API 连接和 session 状态。

```bash
node debug-api.js
```

**功能：**
1. 检查 session 状态
2. 打印 cookie 详情
3. 测试 API 端点
4. 检查 workspace 页面
5. 分析 JWT token

---

### login-test.js - 登录测试

测试 RiceQuant 登录功能。

```bash
node login-test.js
```

---

### auto-login.js - 自动登录

自动登录 RiceQuant 并保存 session。

```bash
node auto-login.js
```

---

## 测试脚本

### test-functionality.js - 功能验证测试

```bash
node test-functionality.js
```

测试内容：
1. 基础连接测试
2. 创建独立 notebook 测试
3. 自动清理测试

---

### test-session.js - Session 测试

```bash
node test-session.js
```

---

### test-boundary.js - 边界测试

```bash
node test-boundary.js
```

测试内容：
1. 极限值测试
2. 并发测试
3. 资源限制测试
4. 特殊字符测试

---

### test-error.js - 错误测试

```bash
node test-error.js
```

---

### test-comprehensive.js - 综合测试

```bash
node test-comprehensive.js
```

---

### run-all-tests.sh - 运行所有测试

```bash
./run-all-tests.sh
```

或

```bash
npm run test:all
```

---

## RiceQuantClient API

直接在代码中使用 `RiceQuantClient`：

```javascript
import { RiceQuantClient } from './request/ricequant-client.js';

// 初始化
const client = new RiceQuantClient({ cookies });

// 检查登录状态
const loginStatus = await client.checkLogin();

// 获取 workspace ID
const workspaceId = await client.getWorkspaceId();

// 列出策略
const strategies = await client.listStrategies();

// 获取策略上下文
const context = await client.getStrategyContext(strategyId);

// 保存策略
await client.saveStrategy(strategyId, name, code, context);

// 创建策略
const result = await client.createStrategy(title, code);

// 运行回测
const backtestResult = await client.runBacktest(strategyId, code, config);

// 获取回测结果
const result = await client.getBacktestResult(backtestId);

// 获取完整报告
const report = await client.getFullReport(backtestId);

// 删除策略
await client.deleteStrategy(strategyId);
```

---

## RiceQuantNotebookClient API

在 Notebook 中执行代码：

```javascript
import { runNotebookTest } from './request/test-ricequant-notebook.js';

const result = await runNotebookTest({
  notebookUrl: 'https://www.ricequant.com/research?url=/user/xxx/notebooks/xxx.ipynb',
  cellSource: 'print("hello")',
  timeoutMs: 60000,
  createNew: false,
  cleanup: false,
  autoShutdown: true
});

// 结果对象
{
  resultFile,           // 结果 JSON 文件路径
  notebookSnapshotPath, // Notebook 快照路径
  notebookUrl,         // Notebook URL
  notebookPath,        // Notebook 路径
  mode,                // 执行模式
  targetCellIndices,   // 执行的 cell 索引
  executions,          // 执行结果
  session,            // Session 信息
  newNotebookCreated,  // 是否新建 notebook
  shutdownResult       // 关闭结果
}
```

---

## 环境变量

| 变量 | 说明 | 必需 |
|------|------|------|
| `RICEQUANT_USERNAME` | RiceQuant 用户名 | 是 |
| `RICEQUANT_PASSWORD` | RiceQuant 密码 | 是 |
| `RICEQUANT_NOTEBOOK_URL` | Notebook 服务地址 | 是 |
| `RICEQUANT_SESSION_FILE` | Session 文件路径 | 否 |

---

## 文件结构

```
ricequant_strategy/
├── .env                          # 账户配置
├── package.json                 # npm 配置
├── paths.js                      # 路径配置
│
├── run-strategy.js              # Notebook 策略运行
├── run-skill.js                 # 策略编辑器回测
├── run-backtest.js              # 完整回测流程
├── test-backtest.js             # 回测测试
├── fetch-report.js              # 获取回测报告
├── list-strategies.js           # 列出策略
├── create_rq_strategy.js        # 创建策略
├── debug-api.js                 # API 调试
├── auto-login.js               # 自动登录
├── login-test.js               # 登录测试
├── ricequant_data_cli.js        # 数据 CLI
│
├── request/
│   ├── ricequant-client.js      # HTTP 客户端
│   ├── ricequant-notebook-client.js  # Notebook 客户端
│   ├── test-ricequant-notebook.js    # Notebook 测试
│   ├── ensure-ricequant-notebook-session.js  # Session 管理
│   └── strategy-runner.js       # 回测工作流
│
├── browser/
│   ├── session-manager.js       # Session 管理
│   ├── capture-session.js       # 捕获 Session
│   ├── capture-ricequant-notebook-session.js  # Notebook Session
│   └── manual-login-helper.js   # 手动登录辅助
│
├── examples/                    # 示例策略
├── data/                       # 运行时数据
└── tests/                      # 测试用例
```

---

## 输出文件

执行后在 `data/` 目录生成：

```
data/
├── session.json                    # Session 信息
├── ricequant-notebook-TIMESTAMP.ipynb  # Notebook 快照
├── ricequant-notebook-result-TIMESTAMP.json  # 执行结果
├── backtest-*.json                # 回测结果
└── summary-*.json                # 回测摘要
```

---

## 故障排查

### Session 过期

```bash
# 删除旧的 session 文件
rm data/session.json

# 重新运行（会自动登录）
node run-strategy.js --strategy examples/simple_backtest.py
```

### Notebook Session 过期

```bash
node browser/capture-ricequant-notebook-session.js --notebook-url "YOUR_URL" --headed
```

### 执行超时

```bash
# 增加超时时间
node run-strategy.js --strategy your_strategy.py --timeout-ms 300000
```

### 登录失败

1. 检查 `.env` 文件中的用户名密码
2. 确认账户未被锁定
3. 尝试手动登录验证

---

## 对比：Notebook vs 策略编辑器

| 特性 | 策略编辑器 | Notebook |
|------|-----------|----------|
| 时间限制 | **180分钟/天** | **无限制** |
| 数据 API | 支持 | 支持 |
| 因子 API | 支持 | 支持 |
| 回测框架 | 完整 | 需手动实现 |
| 交互调试 | 不支持 | 支持 |
| 逐步执行 | 不支持 | 支持 |
| 适用场景 | 精确回测 | 快速验证 |

---

## RiceQuant API 端点

| 端点 | 方法 | 说明 |
|------|------|------|
| `/api/user/v1/workspaces` | GET | 获取工作空间列表 |
| `/api/user/isLogin.do` | POST | 检查登录状态 |
| `/api/strategy/v1/workspaces/{id}/strategies` | GET | 列出策略 |
| `/api/strategy/v1/workspaces/{id}/strategies` | POST | 创建策略 |
| `/api/strategy/v1/workspaces/{id}/strategies/{sid}` | GET | 获取策略详情 |
| `/api/strategy/v1/workspaces/{id}/strategies/{sid}` | PATCH | 更新策略 |
| `/api/strategy/v1/workspaces/{id}/strategies/{sid}` | DELETE | 删除策略 |
| `/api/backtest/v1/workspaces/{id}/backtests` | POST | 运行回测 |
| `/api/backtest/v1/workspaces/{id}/backtests/{btId}` | GET | 获取回测结果 |
| `/api/backtest/v1/workspaces/{id}/backtests/{btId}/risk` | GET | 获取风险指标 |
| `/api/backtest/v1/workspaces/{id}/backtests/{btId}/logs` | GET | 获取回测日志 |

---

## 许可证

MIT
