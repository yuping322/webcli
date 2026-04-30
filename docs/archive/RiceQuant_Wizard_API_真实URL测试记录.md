# RiceQuant Wizard API 真实URL测试记录

---

## RiceQuant Wizard - list-strategies
**时间**: 2026-04-30 14:34:00
**命令**: `node /Users/fengzhi/Downloads/git/webcli/node_api/ricequant-wizard/run-skill.js list-strategies`

**输入**:
- 无额外参数

**输出**:
```json
{
  "status": "finished",
  "strategies": [
    {
      "id": 2146474,
      "title": "autoresearch_41_mixed_factor_20260414",
      "type": "general",
      "lastModified": "2026-04-15 11:11:46"
    },
    {
      "id": 2422754,
      "title": "autoresearch_44_pure_volatility_factor_20260414",
      "type": "general",
      "lastModified": "2026-04-15 11:57:29"
    },
    {
      "id": 2432319,
      "title": "低估值高股息",
      "type": "wizard",
      "lastModified": "2026-04-30 14:33:16"
    },
    {
      "id": 2432352,
      "title": "Test_test_simple_strategy_1777526097032",
      "type": "general",
      "lastModified": "2026-04-30 13:15:09"
    },
    {
      "id": 2432361,
      "title": "低估值高股息",
      "type": "wizard",
      "lastModified": "2026-04-30 13:58:06"
    }
  ]
}
```

**涉及的真实URL**:
- https://www.ricequant.com/wizard/strategy/2146474

---

## RiceQuant Wizard - run-backtest (异步)
**时间**: 2026-04-30 14:34:20
**命令**: `node /Users/fengzhi/Downloads/git/webcli/node_api/ricequant-wizard/run-skill.js run-backtest --id 2432319 --no-wait`

**输入**:
- id: `2432319` (策略ID)
- no-wait: `true` (异步提交)

**输出**:
```json
{
  "status": "submitted",
  "backtestId": "8001983"
}
```

**涉及的真实URL**:
- https://www.ricequant.com/wizard/strategy/2432319
- https://www.ricequant.com/backtest/8001983

---

## RiceQuant Wizard - wait
**时间**: 2026-04-30 14:34:26
**命令**: `node /Users/fengzhi/Downloads/git/webcli/node_api/ricequant-wizard/run-skill.js wait --backtest-id 8001983 --max-wait 120`

**输入**:
- backtest-id: `8001983`
- max-wait: `120` (最大等待 120 秒)

**输出**:
```json
{
  "status": "finished",
  "backtest_id": "8001983",
  "result": {
    "code": null,
    "config": null,
    "metadata": null,
    "status": "normal_exit",
    "summary": null,
    "create_at": "2026-04-30T14:34:26.026000",
    "start_at": "2026-04-30T14:34:31.495000",
    "progress": 1,
    "backtest_id": "8001983",
    "description": "",
    "strategy_id": 2432319,
    "title": "低估值高股息",
    "account_type": "stock",
    "end_at": "2026-04-30T14:34:48.423000",
    "exception": ""
  }
}
```

**涉及的真实URL**:
- https://www.ricequant.com/backtest/8001983

---

## 总结

### 测试覆盖的命令

| 命令 | 状态 | 说明 |
|------|------|------|
| `list-strategies` | ✅ 成功 | 列出所有策略 |
| `run-backtest --no-wait` | ✅ 成功 | 异步提交回测任务 |
| `wait` | ✅ 成功 | 等待回测完成，包含进度轮询 |

### 注意事项
1. RiceQuant Wizard 平台使用数字类型的策略ID和回测ID
2. Wizard 平台与 Strategy 平台使用不同的策略类型（`wizard` vs `general`）
3. `run-backtest` 只需要 `--id` (策略ID)，不需要代码文件
4. `wait` 命令会轮询回测进度，显示进度百分比
5. 回测状态: `normal_exit`=正常完成, `error_exit`=异常退出
6. 策略文件路径格式: https://www.ricequant.com/wizard/strategy/{strategy_id}
7. 回测结果路径格式: https://www.ricequant.com/backtest/{backtest_id}

### 真实URL格式
- 策略详情: https://www.ricequant.com/wizard/strategy/{strategy_id}
- 回测详情: https://www.ricequant.com/backtest/{backtest_id}
