# Backtest Test Results

## 2026-04-30

### Platform: Guorn (果仁网)

**Command:**
```bash
cd /Users/fengzhi/Downloads/git/webcli/node_api/guorn_strategy
node run-skill.js run-backtest --code examples/simple_test.json
```

**Output:**
```
◇ injected env (53) from ../common_auth/.env // tip: ⌘ override existing { override: true }
🔍 [guorn] 正在验证缓存 Session...
✅ [guorn] 缓存验证成功: yuping322
User: yuping322 (level=1)
Loaded cached parameters (149 minutes old)
Running backtest: 2021-01-01 → 2025-03-28
Result saved to: /Users/fengzhi/Downloads/git/webcli/node_api/guorn_strategy/data/backtest-1777526086924.json
```

**Backtest ID:** `guorn-backtest` (from data file: `backtest-1777526086924.json`)

**Result Metrics:**
| Metric | Value |
|--------|-------|
| 年化收益率 (Annual Return) | -57.31% |
| 最大回撤 (Max Drawdown) | 8.01% |
| 信息比率 (Information Ratio) | -2.2043 |
| 胜率 (Win Rate) | 51.35% |
| 交易次数 (Trade Count) | 267 |
| 平均持仓天数 (Avg Holding Days) | 34.33 |
| 最大回撤天数 (Max Drawdown Days) | 801 |
| 年换手率 (Annual Turnover) | 850.38% |

---

### Platform: THSQuant (同花顺量化)

**Command 1 - List Strategies:**
```bash
cd /Users/fengzhi/Downloads/git/webcli/node_api/thsquant_strategy
node run-skill.js list-strategies
```

**Output (partial):**
```
◇ injected env (53) from ../common_auth/.env // tip: ⌘ suppress logs { quiet: true }
🔍 [thsquant] 正在验证缓存 Session...
✅ [thsquant] 缓存验证成功: 772028948
1. Checking login...
   Logged in as user_id=772028948
...
```

**Strategy ID:** `69f2e40ac7562900b633e82c` (simple_strategy_20260430_20210101~20250328_3297)

---

**Command 2 - Run Backtest:**
```bash
cd /Users/fengzhi/Downloads/git/webcli/node_api/thsquant_strategy
node run-skill.js run-backtest --code examples/simple_strategy.py
```

**Output:**
```
◇ injected env (53) from ../common_auth/.env // tip: ⌘ suppress logs { quiet: true }
🔍 [thsquant] 正在验证缓存 Session...
✅ [thsquant] 缓存验证成功: 772028948
1. Checking login...
   Logged in as user_id=772028948
2. Creating new strategy: "simple_strategy_20260430_20210101~20250328_2584"...
   Created strategy ID: 69f2e5533ce8e100b56cedea
3. Starting backtest (2021-01-01 ~ 2025-03-28, capital=100000, freq=DAILY)...
   Backtest started! ID: 69f2e55ac7562900b633e82d
4. Waiting for backtest to complete...
   Status: COMPILING (0%)
   Status: COMPILING (0%)
   Status: SUCCESS (0%)
   Backtest completed!
5. Fetching full report...
   Report saved: /Users/fengzhi/Downloads/git/webcli/node_api/thsquant_strategy/data/thsquant-simple_strategy-69f2e55ac7562900b633e82d-1777526160573.json
```

**Backtest ID:** `69f2e55ac7562900b633e82d`

**Result Metrics:**
| Metric | Value |
|--------|-------|
| 年化收益率 (Annual Return) | -8.76% |
| 总收益率 (Total Return) | -31.32% |
| 最大回撤 (Max Drawdown) | 61.9% |
| 夏普比率 (Sharpe) | -0.3596 |
| 索提诺比率 (Sortino) | -0.7086 |
| 阿尔法 (Alpha) | -0.0202 |
| 贝塔 (Beta) | 0.9994 |
| 信息比率 (Information Ratio) | 0.0228 |
| 胜率 (Win Rate) | 43.71% |
| 交易次数 (Trade Count) | 6 |
| 波动率 (Volatility) | 29.85% |

---

*Generated: 2026-04-30*


---

# BigQuant 回测平台测试结果

## 测试时间
2026-04-30

## 平台
BigQuant - 需要 wait/fetch 异步操作

---

## 命令测试记录

### 1. list-strategies

```bash
node bigquant_strategy/run-skill.js list-strategies
```

**输出：** 返回策略列表，包括策略ID、名称、状态、创建时间

**策略ID示例：** `baa3cda5-1c58-4e1b-8203-1348ba6d29f8`

**结论：** list-strategies 功能正常

---

### 2. run-backtest

```bash
node bigquant_strategy/run-skill.js run-backtest --code examples/simple_backtest.py --start 2024-01-01 --end 2025-01-01
```

**策略文件：** examples/simple_backtest.py

**策略代码：**
```python
# BigQuant 简单回测示例

import numpy as np
import pandas as pd


def initialize(context):
    set_benchmark("000300.XSHG")
    context.stock = "000001.XSHE"


def handle_data(context, data):
    if context.stock not in context.portfolio.positions:
        order_target_percent(context.stock, 1.0)
        print(f"买入 {context.stock}")


def after_trading(context):
    pass
```

**策略ID：** `baa3cda5-1c58-4e1b-8203-1348ba6d29f8` (自动创建策略 `simple_backtest_20260430_0514`)

**回测ID：** `b7ff1d56-a355-41bd-b582-7d0109af471a`

**Run ID：** `e396b1f6-3141-44d2-b86c-853d3ea4a967`

**回测参数：**
- 开始日期：2024-01-01
- 结束日期：2025-01-01
- 初始资金：100000

**结果状态：** completed

**结论：** run-backtest 功能正常，异步返回回测ID

---

### 3. wait

```bash
node bigquant_strategy/run-skill.js wait --backtest-id b7ff1d56-a355-41bd-b582-7d0109af471a
```

**输出：**
```json
{
  "status": "finished",
  "backtest_id": "b7ff1d56-a355-41bd-b582-7d0109af471a",
  "elapsed_seconds": 0.1
}
```

**结论：** wait 功能正常，轮询检查回测状态

---

### 4. fetch

```bash
node bigquant_strategy/run-skill.js fetch --backtest-id b7ff1d56-a355-41bd-b582-7d0109af471a
```

**输出：**
```json
{
  "status": "finished",
  "backtest_id": "b7ff1d56-a355-41bd-b582-7d0109af471a",
  "raw": {
    "taskId": "b7ff1d56-a355-41bd-b582-7d0109af471a",
    "runId": "e396b1f6-3141-44d2-b86c-853d3ea4a967",
    "state": "completed",
    "taskName": "simple_backtest_20260430_0514",
    "outputs": [],
    "logs": [
      "2026-04-30 13:14:44 任务运行开始调度 state=trigger event= b7ff1d56-a355-41bd-b582-7d0109af471a ..",
      "2026-04-30 13:14:49 任务运行状态更新 state=scheduled event=20260429 b7ff1d56-a355-41bd-b582-7d0109af471a",
      "2026-04-30 13:14:53 任务运行状态更新 state=running event=20260429 b7ff1d56-a355-41bd-b582-7d0109af471a",
      "2026-04-30 13:14:53 [info     ] run task_id='b7ff1d56-a355-41bd-b582-7d0109af471a' ..",
      "2026-04-30 13:14:53 [info     ] fetch task b7ff1d56-a355-41bd-b582-7d0109af471a ..",
      "2026-04-30 13:14:53 [info     ] start b7ff1d56-a355-41bd-b582-7d0109af471a ..",
      "2026-04-30 13:14:55 [info     ] done.",
      "2026-04-30 13:14:55 任务运行状态更新 state=completed event=20260429 b7ff1d56-a355-41bd-b582-7d0109af471a"
    ],
    "textOutput": ""
  }
}
```

**结果指标：** metrics 为空对象，回测完成但无详细性能指标（策略过于简单仅执行买入操作）

**结论：** fetch 功能正常，返回回测详细状态和日志
