# THSQuant Strategy API 真实URL测试记录

---

## THSQuant Strategy - list-strategies
**时间**: 2026-04-30 13:59:00
**命令**: `node /Users/fengzhi/Downloads/git/webcli/node_api/thsquant_strategy/run-skill.js list-strategies`

**输入**:
- 无额外参数

**输出**:
```json
{
  "status": "finished",
  "strategies": [
    {
      "id": "69f2e2af0d0db500b57630a2",
      "name": "PSY交易策略",
      "backtestCount": 5,
      "latestBacktestId": "69f2f1b4dcef9c00b565e30f",
      "modified": "2026-04-30 13:58:23",
      "raw": {
        "algo_id": "69f2e2af0d0db500b57630a2",
        "algo_name": "PSY交易策略",
        "modified": "2026-04-30 13:58:23",
        "backtest_id": "69f2f1b4dcef9c00b565e30f",
        "backtest_number": 5,
        "running_number": 0,
        "source": "CLOUD",
        "stock_market": "STOCK",
        "new_flag": false,
        "folder_id": -1
      }
    },
    {
      "id": "69cf2afb11f774471117eaa4",
      "name": "高股息-小市值优选策略",
      "backtestCount": 3,
      "latestBacktestId": "69cf2b6f11f774471117eaa5",
      "modified": "2026-04-30 13:58:23",
      "raw": {
        "algo_id": "69cf2afb11f774471117eaa4",
        "algo_name": "高股息-小市值优选策略",
        "modified": "2026-04-30 13:58:23",
        "backtest_id": "69cf2b6f11f774471117eaa5",
        "backtest_number": 3,
        "running_number": 0,
        "source": "CLOUD",
        "stock_market": "STOCK",
        "new_flag": false,
        "folder_id": -1
      }
    },
    {
      "id": "69f2d55204c77c00b5488e8a",
      "name": "ROE+市值因子策略",
      "backtestCount": 2,
      "latestBacktestId": "69f2d5c804c77c00b5488e8b",
      "modified": "2026-04-30 13:58:23",
      "raw": {
        "algo_id": "69f2d55204c77c00b5488e8a",
        "algo_name": "ROE+市值因子策略",
        "modified": "2026-04-30 13:58:23",
        "backtest_id": "69f2d5c804c77c00b5488e8b",
        "backtest_number": 2,
        "running_number": 0,
        "source": "CLOUD",
        "stock_market": "STOCK",
        "new_flag": false,
        "folder_id": -1
      }
    },
    {
      "id": "67c819251d10da308ef50099",
      "name": "ff",
      "backtestCount": 1,
      "latestBacktestId": "67c8198c0f7cad1155d113b9",
      "modified": "2025-03-05 17:36:11"
    }
  ]
}
```

**涉及的真实URL**:
- https://quant.10jqka.com.cn/platform/algorithms/queryinfo/?algoId=69f2e2af0d0db500b57630a2

---

## THSQuant Strategy - run-backtest
**时间**: 2026-04-30 13:59:30
**命令**: `node /Users/fengzhi/Downloads/git/webcli/node_api/thsquant_strategy/run-skill.js run-backtest --code /tmp/test_strategy.py --start 2024-01-01 --end 2025-01-01`

**输入**:
- 代码文件: `/tmp/test_strategy.py`
- start: `2024-01-01`
- end: `2025-01-01`

**输出**:
```json
{
  "status": "finished",
  "backtest_id": "69f2efaadcef9c00b565e310",
  "algo_id": "69f2efaadcef9c00b565e310",
  "annualReturn": 0,
  "totalReturn": 0,
  "maxDrawdown": 0,
  "sharpe": null,
  "sortino": -0.0924,
  "alpha": -0.0158,
  "beta": 0,
  "informationRatio": -0.8382,
  "winRate": 0,
  "tradeCount": 0,
  "volatility": 0,
  "period": "2024-01-01 ~ 2025-01-01",
  "capitalBase": 100000,
  "frequency": "DAILY",
  "benchmark": "000300.XSHG",
  "benchmarkReturn": 0.162,
  "benchmarkAnnualReturn": 0.1685,
  "excessReturn": -0.162,
  "raw": {
    "algoId": "69f2efaadcef9c00b565e310",
    "strategyName": "test_strategy_20260430_20240101~20250101_9957",
    "period": "2024-01-01 ~ 2025-01-01",
    "capitalBase": 100000,
    "frequency": "DAILY",
    "benchmark": "000300.XSHG",
    "runAt": "2026-04-30T05:59:39.109Z",
    "totalReturn": 0,
    "annualReturn": 0,
    "benchmarkReturn": 0.162,
    "benchmarkAnnualReturn": 0.1685,
    "excessReturn": -0.162,
    "maxDrawdown": 0,
    "drawdownDate": "20240102",
    "volatility": 0,
    "downsideRisk": 0.1713,
    "trackingError": 0.2126,
    "sharpe": null,
    "sortino": -0.0924,
    "alpha": -0.0158,
    "beta": 0,
    "informationRatio": -0.8382,
    "winRate": 0,
    "benchmarkWinRate": 0.5062,
    "tradeWinRate": null,
    "tradeCount": 0,
    "logCount": 3
  }
}
```

**涉及的真实URL**:
- https://quant.10jqka.com.cn/platform/algorithms/queryinfo/?algoId=69f2efaadcef9c00b565e310

---

## 总结

### 测试覆盖的命令

| 命令 | 状态 | 说明 |
|------|------|------|
| `list-strategies` | ✅ 成功 | 列出所有策略及回测统计 |
| `run-backtest` | ✅ 成功 | 运行策略回测（同步） |

### 注意事项
1. THSQuant 平台使用 24 位 MongoDB ObjectId 格式的策略ID和回测ID
2. `list-strategies` 返回策略列表，包含回测数量、最新回测ID等信息
3. `run-backtest` 支持同步执行，返回完整回测结果
4. 默认频率为 `DAILY`，基准为 `000300.XSHG`
5. 支持 `--id` 参数复用已有策略，不提供则创建新策略

### 真实URL格式
- 策略详情: https://quant.10jqka.com.cn/platform/algorithms/queryinfo/?algoId={algo_id}
- 回测结果: 通过 API 获取，无直接URL
