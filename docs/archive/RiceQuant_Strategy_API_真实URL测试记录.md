# RiceQuant Strategy API 真实URL测试记录

---

## RiceQuant Strategy - list-strategies
**时间**: 2026-04-30 14:05:30
**命令**: `node /Users/fengzhi/Downloads/git/webcli/node_api/ricequant_strategy/run-skill.js list-strategies`

**输入**:
- 无额外参数

**输出**:
```json
{
  "status": "finished",
  "strategies": [
    {
      "id": 2146474,
      "name": "autoresearch_41_mixed_factor_20260414"
    },
    {
      "id": 2146476,
      "name": "autoresearch_42_enterprise_lifecycle_20260414"
    },
    {
      "id": 2146473,
      "name": "autoresearch_38_net_profit_operating_20260413"
    },
    {
      "id": 2422715,
      "name": "autoresearch_56_mlt_tsmom"
    },
    {
      "id": 2422748,
      "name": "autoresearch_45_salience_str_factor_20260414"
    },
    {
      "id": 2422749,
      "name": "autoresearch_42_enterprise_lifecycle_20260414"
    },
    {
      "id": 2422754,
      "name": "autoresearch_44_pure_volatility_factor_20260414"
    },
    {
      "id": 2432319,
      "name": "低估值高股息"
    },
    {
      "id": 2432352,
      "name": "Test_test_simple_strategy_1777526097032"
    },
    {
      "id": 2432361,
      "name": "低估值高股息"
    }
  ]
}
```

**涉及的真实URL**:
- https://www.ricequant.com/strategy/2146474

---

## RiceQuant Strategy - run-backtest (异步)
**时间**: 2026-04-30 14:06:00
**命令**: `node /Users/fengzhi/Downloads/git/webcli/node_api/ricequant_strategy/run-skill.js run-backtest --id 2422754 --code /tmp/test_strategy.py --no-wait`

**输入**:
- id: `2422754` (策略ID)
- 代码文件: `/tmp/test_strategy.py`
- no-wait: `true` (异步提交)

**输出**:
```json
{
  "status": "submitted",
  "backtest_id": "8001940",
  "strategyId": 2422754
}
```

**涉及的真实URL**:
- https://www.ricequant.com/strategy/2422754
- https://www.ricequant.com/backtest/8001940

---

## RiceQuant Strategy - wait (失败案例)
**时间**: 2026-04-30 14:06:15
**命令**: `node /Users/fengzhi/Downloads/git/webcli/node_api/ricequant_strategy/run-skill.js wait --backtest-id 8001940`

**输入**:
- backtest-id: `8001940`

**输出**:
```json
{
  "status": "error",
  "message": "Backtest failed: Unknown error"
}
```

**说明**: 该回测因策略代码不完整而失败

---

## RiceQuant Strategy - fetch (失败回测)
**时间**: 2026-04-30 14:06:30
**命令**: `node /Users/fengzhi/Downloads/git/webcli/node_api/ricequant_strategy/run-skill.js fetch --backtest-id 8001940`

**输入**:
- backtest-id: `8001940`

**输出**:
```json
{
  "status": "finished",
  "backtest_id": "8001940",
  "annualReturn": 0,
  "totalReturn": 0,
  "maxDrawdown": 0,
  "sharpe": "N/A",
  "winRate": 0,
  "raw": {
    "code": null,
    "config": null,
    "metadata": null,
    "status": "error_exit",
    "summary": null,
    "create_at": "2026-04-30T14:06:22.393000",
    "start_at": null,
    "progress": 0,
    "backtest_id": "8001940",
    "description": "",
    "strategy_id": 2422754,
    "title": "autoresearch_44_pure_volatility_factor_20260414",
    "account_type": "stock",
    "end_at": "2026-04-30T14:06:26.306848",
    "exception": ""
  }
}
```

**涉及的真实URL**:
- https://www.ricequant.com/backtest/8001940

---

## RiceQuant Strategy - fetch (成功回测)
**时间**: 2026-04-30 14:06:45
**命令**: `node /Users/fengzhi/Downloads/git/webcli/node_api/ricequant_strategy/run-skill.js fetch --backtest-id 8001842`

**输入**:
- backtest-id: `8001842` (之前成功的回测)

**输出**:
```json
{
  "status": "finished",
  "backtest_id": "8001842",
  "annualReturn": -0.006966436948706356,
  "totalReturn": -0.028034399999999148,
  "maxDrawdown": 0.07487348912105125,
  "sharpe": -1.4088353139321739,
  "winRate": 0,
  "raw": {
    "status": "normal_exit",
    "summary": {
      "total_returns": -0.028034399999999148,
      "annualized_returns": -0.006966436948706356,
      "benchmark_returns": -0.24871432728872234,
      "benchmark_annualized_returns": -0.06789200918896199,
      "alpha": -0.028583558821213925,
      "beta": 0.07413295384880982,
      "max_drawdown": 0.07487348912105125,
      "sharpe": -1.4088353139321739,
      "information_ratio": -0.09314320286823868,
      "sortina": -2.1313632064690586,
      "annualized_tracking_error": 0.17270601427786206,
      "annualized_volatility": 0.024886270385930227,
      "annualized_downside_risk": 0.0164498741675505
    },
    "create_at": "2026-04-30T11:46:39.969000",
    "start_at": "2026-04-30T11:46:45.834000",
    "progress": 1,
    "backtest_id": "8001842",
    "strategy_id": 2420011,
    "title": "autoresearch_rq_63_3年复合200收益超低回撤11以内无惧大跌_20260410",
    "account_type": "stock",
    "end_at": "2026-04-30T11:47:03.649000",
    "exception": ""
  }
}
```

**涉及的真实URL**:
- https://www.ricequant.com/backtest/8001842

---

## 总结

### 测试覆盖的命令

| 命令 | 状态 | 说明 |
|------|------|------|
| `list-strategies` | ✅ 成功 | 列出所有策略 |
| `run-backtest --no-wait` | ✅ 成功 | 异步提交回测任务 |
| `wait` | ⚠️ 失败 | 回测因代码不完整失败 |
| `fetch` (失败回测) | ✅ 成功 | 获取失败回测的状态信息 |
| `fetch` (成功回测) | ✅ 成功 | 获取成功回测的完整指标 |

### 注意事项
1. RiceQuant 平台使用数字类型的策略ID和回测ID
2. `run-backtest` 需要 `--id` (策略ID) 和 `--code` (策略文件)
3. 支持同步和异步两种模式，加 `--no-wait` 可异步提交
4. 回测状态: `normal_exit`=正常完成, `error_exit`=异常退出
5. 策略文件路径格式: https://www.ricequant.com/strategy/{strategy_id}
6. 回测结果路径格式: https://www.ricequant.com/backtest/{backtest_id}

### 真实URL格式
- 策略详情: https://www.ricequant.com/strategy/{strategy_id}
- 回测详情: https://www.ricequant.com/backtest/{backtest_id}
