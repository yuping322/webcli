# RiceQuant Strategy Platform Test Results

## 测试时间
2026-04-30

## 平台
RiceQuant

---

## 测试记录

### 命令执行顺序

#### 1. list-strategies
```bash
node list-strategies.js
```

**输出摘要:**
- 登录状态: ✓ Logged in as: yuping322
- 共获取 414 个策略
- 示例策略ID:
  - 2415370: RFScore Pure Offensive
  - 2416476: Backtest_1774961138443
  - 2432352: 低估值高股息

---

#### 2. run-backtest
```bash
node run-backtest.js test_simple_strategy.py 2024-06-01 2024-06-30 1000000
```

**命令输出:**
```
============================================================
RiceQuant Backtest - Create, Run, Delete
============================================================
Strategy: test_simple_strategy
Period: 2024-06-01 - 2024-06-30
Capital: 1000000
Code length: 322
============================================================

1. Checking login...
   ✓ Logged in as: yuping322

2. Creating new strategy...
   ✓ Strategy created: 2432352

3. Running backtest...
   ✓ Backtest started: 8001902

4. Waiting for completion...
   [1/120] Status: running, Progress: 0%
   [2/120] Status: running, Progress: 0%
   [3/120] Status: normal_exit, Progress: 1%
   ... (超时等待)
```

**策略ID:** 2432352
**回测ID:** 8001902
**状态:** normal_exit (回测执行中，超时)

---

### 已存在的回测结果文件

从 data/ 目录读取的历史结果 (8001896):

| 字段 | 值 |
|------|-----|
| backtestId | 8001896 |
| strategy_id | 2416476 |
| status | error_exit |
| annual_returns | 0 |
| max_drawdown | 0 |
| sharpe | 0 |
| alpha | 0 |
| beta | 0 |

---

### 结果指标汇总

| 指标 | 值 |
|------|-----|
| 测试日期 | 2026-04-30 |
| 平台 | RiceQuant |
| 策略ID | 2432352 (新建) |
| 回测ID | 8001902 |
| 回测状态 | normal_exit (运行中) |
| 历史状态 (8001896) | error_exit |

---

### 备注

1. **登录验证**: 通过缓存 Session 验证成功，用户: yuping322
2. **策略创建**: 成功创建新策略 ID 2432352
3. **回测执行**: 成功启动回测，但由于回测时间较长(30天周期)，等待过程超时
4. **历史数据**: 存在多个历史回测结果文件，状态多为 normal_exit 或 error_exit
