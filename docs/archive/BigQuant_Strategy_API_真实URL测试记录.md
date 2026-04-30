# BigQuant Strategy API 真实URL测试记录

---

## BigQuant Strategy - list-strategies
**时间**: 2026-04-30 13:56:30
**命令**: `node /Users/fengzhi/Downloads/git/webcli/node_api/bigquant_strategy/run-skill.js list-strategies`

**输入**:
- 无额外参数

**输出**:
```json
{
  "status": "finished",
  "strategies": [
    {
      "id": "baa3cda5-1c58-4e1b-8203-1348ba6d29f8",
      "name": "盈利能力评估策略",
      "state": "completed",
      "created_at": "2026-03-30T20:42:10.208698+08:00"
    },
    {
      "id": "22611e45-0154-4dd0-a423-2a91aff7e4b4",
      "name": "因子筛选大盘股策略",
      "state": "completed",
      "created_at": "2026-03-30T20:42:10.207105+08:00"
    },
    {
      "id": "caf8b57e-2d71-49a1-925e-07f55949a5d3",
      "name": "盈利能力评估策略",
      "state": "completed",
      "created_at": "2026-03-30T20:42:07.795832+08:00"
    }
  ]
}
```

**涉及的真实URL**:
- https://bigquant.com/studio/strategy/baa3cda5-1c58-4e1b-8203-1348ba6d29f8

---

## BigQuant Strategy - run-backtest (异步)
**时间**: 2026-04-30 13:57:05
**命令**: `node /Users/fengzhi/Downloads/git/webcli/node_api/bigquant_strategy/run-skill.js run-backtest --code /tmp/test_strategy.py --no-wait`

**输入**:
- 代码文件: `/tmp/test_strategy.py`
- no-wait: `true` (异步提交)

**输出**:
```json
{
  "status": "submitted",
  "backtest_id": "112fb4cb-f0ef-4c4d-9d2f-940905a36610",
  "elapsed_seconds": 0.098
}
```

**涉及的真实URL**:
- https://bigquant.com/studio/backtest/112fb4cb-f0ef-4c4d-9d2f-940905a36610

---

## BigQuant Strategy - wait
**时间**: 2026-04-30 13:57:10
**命令**: `node /Users/fengzhi/Downloads/git/webcli/node_api/bigquant_strategy/run-skill.js wait --backtest-id 112fb4cb-f0ef-4c4d-9d2f-940905a36610`

**输入**:
- backtest-id: `112fb4cb-f0ef-4c4d-9d2f-940905a36610`

**输出**:
```json
{
  "status": "finished",
  "backtest_id": "112fb4cb-f0ef-4c4d-9d2f-940905a36610",
  "elapsed_seconds": 0.098
}
```

**涉及的真实URL**:
- https://bigquant.com/studio/backtest/112fb4cb-f0ef-4c4d-9d2f-940905a36610

---

## BigQuant Strategy - fetch
**时间**: 2026-04-30 13:57:15
**命令**: `node /Users/fengzhi/Downloads/git/webcli/node_api/bigquant_strategy/run-skill.js fetch --backtest-id 112fb4cb-f0ef-4c4d-9d2f-940905a36610`

**输入**:
- backtest-id: `112fb4cb-f0ef-4c4d-9d2f-940905a36610`

**输出**:
```json
{
  "status": "finished",
  "backtest_id": "112fb4cb-f0ef-4c4d-9d2f-940905a36610",
  "raw": {
    "taskId": "112fb4cb-f0ef-4c4d-9d2f-940905a36610",
    "runId": "b70683f8-3648-4991-8ffd-0325ad3c98bf",
    "state": "completed",
    "taskName": "test_strategy_20260430_0556",
    "outputs": [],
    "logs": [
      "2026-04-30 13:57:05 任务运行开始调度 state=trigger event= 112fb4cb-f0ef-4c4d-9d2f-940905a36610 ..",
      "2026-04-30 13:57:10 任务运行状态更新 state=scheduled event=20260429 112fb4cb-f0ef-4c4d-9d2f-940905a36610",
      "2026-04-30 13:57:15 任务运行状态更新 state=running event=20260429 112fb4cb-f0ef-4c4d-9d2f-940905a36610",
      "2026-04-30 13:57:15 [info     ] run task_id='112fb4cb-f0ef-4c4d-9d2f-940905a36610' ..",
      "2026-04-30 13:57:15 [info     ] fetch task 112fb4cb-f0ef-4c4d-9d2f-940905a36610 ..",
      "2026-04-30 13:57:15 [info     ] start 112fb4cb-f0ef-4c4d-9d2f-940905a36610 ..",
      "2026-04-30 13:57:16 [info     ] done.",
      "2026-04-30 13:57:16 任务运行状态更新 state=completed event=20260429 112fb4cb-f0ef-4c4d-9d2f-940905a36610"
    ],
    "textOutput": ""
  }
}
```

**涉及的真实URL**:
- https://bigquant.com/studio/backtest/112fb4cb-f0ef-4c4d-9d2f-940905a36610

---

## 总结

### 测试覆盖的命令

| 命令 | 状态 | 说明 |
|------|------|------|
| `list-strategies` | ✅ 成功 | 列出所有策略任务 |
| `run-backtest --no-wait` | ✅ 成功 | 异步提交回测任务 |
| `wait` | ✅ 成功 | 等待回测完成 |
| `fetch` | ✅ 成功 | 获取回测结果和日志 |

### 注意事项
1. BigQuant 平台使用 UUID 格式的任务 ID
2. 回测支持同步和异步两种模式
3. `run-backtest` 默认同步等待，加 `--no-wait` 可异步提交
4. `wait` 命令轮询检查任务状态，完成后返回
5. `fetch` 命令获取完整的回测结果和执行日志

### 真实URL格式
- 策略列表: https://bigquant.com/studio/strategy/{strategy_id}
- 回测详情: https://bigquant.com/studio/backtest/{backtest_id}
