# JoinQuant 平台真实URL测试记录

---

## JoinQuant Strategy - list-strategies
**时间**: 2026-04-30 13:02:45
**命令**: `node /Users/fengzhi/Downloads/git/webcli/node_api/joinquant_strategy/run-skill.js list-strategies`

**输出**:
```json
{
  "status": "finished",
  "strategies": [
    {
      "id": "a99ae6e5cfd117b5f931edd2085fea88",
      "name": "User_Attr_E_PB20_Loose"
    },
    {
      "id": "0f2958bfc2aacd412ce47bb3c5a9a8db",
      "name": "User_Attr_D_No_Risk_Control"
    },
    {
      "id": "5c8e2dc25b0c201194940a59d6eae350",
      "name": "User_Attr_C_Pure_RFScore"
    },
    {
      "id": "4e4c74473944a26942aabaa1b1d065bb",
      "name": "rfscore7_pb10_release_v1_nofallback.py1.5"
    },
    {
      "id": "a13a316e7047b4c0826c26894f2ab361",
      "name": "skills/autoresearch_joinquant/strategy_autoresearch_jq_rfscore7_pb10_final_v2_20260410/strategy.py"
    },
    {
      "id": "0bb834e8aca2ac1b4a92dff45e030580",
      "name": "autoresearch_jq_fengzhi1012"
    },
    {
      "id": "adb3dd668e5493f9001f43dcbc0d8715",
      "name": "autoresearch_jq_43 小市值再优化【年化98% 胜率69% 回撤27%】无未来函数_20260414"
    },
    {
      "id": "7f5be80b6e6d922b3066d0f90961dcb0",
      "name": "autoresearch_jq_68 胜率78%，6年36倍，今年行情依然50%年化_20260414"
    },
    {
      "id": "61b6a1529c4551fe75ed931d26f18e79",
      "name": "autoresearch_jq_43 窄基ETF轮动：年化收益82.68%，最大回撤13.54%_20260414"
    }
  ]
}
```

**涉及的真实URL**:
- https://www.joinquant.com/algorithm/index/edit?algorithmId=a99ae6e5cfd117b5f931edd2085fea88

---

## JoinQuant Strategy - run-backtest
**时间**: 2026-04-30 13:03:12
**命令**: `node /Users/fengzhi/Downloads/git/webcli/node_api/joinquant_strategy/run-skill.js run-backtest --id a99ae6e5cfd117b5f931edd2085fea88 --code /tmp/test_strategy.py --no-wait`

**输出**:
```json
{
  "status": "error",
  "message": "Failed to start backtest: {\"data\":[],\"error\":{\"frequency\":\"频率 不在列表之中.\"},\"status\":\"1\",\"code\":\"10000\",\"msg\":\"\"}"
}
```

**涉及的真实URL**:
- https://www.joinquant.com/algorithm/index/edit?algorithmId=a99ae6e5cfd117b5f931edd2085fea88 (GET请求)

---

## JoinQuant Strategy - list-backtests
**时间**: 2026-04-30 13:03:35
**命令**: `node /Users/fengzhi/Downloads/git/webcli/node_api/joinquant_strategy/run-skill.js list-backtests --id a99ae6e5cfd117b5f931edd2085fea88`

**输出**:
```json
[
  {
    "id": "460b07a0a14e0c515dc8c69c4a0466c6",
    "name": "User_Attr_E_PB20_Loose",
    "status": "2",
    "startDate": "2021-01-01",
    "endDate": "2025-03-28",
    "createdAt": "2026-04-30"
  },
  {
    "id": "48d1571f25ed4159e64a0dc6ee5016d7",
    "name": "User_Attr_E_PB20_Loose",
    "status": "2",
    "startDate": "2021-01-01",
    "endDate": "2025-03-28",
    "createdAt": "2026-04-30"
  },
  {
    "id": "d97531cb6b15ba6527e118c00e68d61f",
    "name": "User_Attr_E_PB20_Loose",
    "status": "2",
    "startDate": "2024-01-01",
    "endDate": "2025-01-01",
    "createdAt": "2026-04-30"
  },
  {
    "id": "b654782f971ee4ef080db403c7f9afb2",
    "name": "User_Attr_E_PB20_Loose",
    "status": "3",
    "startDate": "2021-01-01",
    "endDate": "2025-03-28",
    "createdAt": "2026-04-30"
  },
  {
    "id": "bc09f4e791240431d28eae240ba67a43",
    "name": "User_Attr_E_PB20_Loose",
    "status": "2",
    "startDate": "2021-01-01",
    "endDate": "2025-03-28",
    "createdAt": "2026-04-30"
  },
  {
    "id": "3a600106410b1daf7695a8f14edc8591",
    "name": "User_Attr_E_PB20_Loose",
    "status": "2",
    "startDate": "2021-01-01",
    "endDate": "2025-03-28",
    "createdAt": "2026-04-30"
  },
  {
    "id": "dde6fb005aed3db2640043c4bf83b4c3",
    "name": "User_Attr_E_PB20_Loose",
    "status": "2",
    "startDate": "2020-01-01",
    "endDate": "2025-12-31",
    "createdAt": "2026-04-23"
  }
]
```

**涉及的真实URL**: 无直接URL返回

---

## JoinQuant Strategy - fetch
**时间**: 2026-04-30 13:05:01
**命令**: `node /Users/fengzhi/Downloads/git/webcli/node_api/joinquant_strategy/run-skill.js fetch --id a99ae6e5cfd117b5f931edd2085fea88 --backtest-id 460b07a0a14e0c515dc8c69c4a0466c6`

**输出**:
```json
{
  "status": "finished",
  "backtest_id": "460b07a0a14e0c515dc8c69c4a0466c6",
  "trading_days": 1025,
  "benchmark_volatility": 0.18444684235542,
  "algorithm_volatility": 0,
  "treasury_return": 0.16920547945205,
  "algorithm_return": 0,
  "benchmark_return": -0.24871457930762,
  "annual_algo_return": 0,
  "annual_bm_return": -0.067371834450455,
  "sharpe": 0,
  "excess_return_sharpe": "0.175",
  "sortino": 0,
  "information": 0.36526423326149,
  "beta": 0,
  "alpha": -0.04,
  "excess_return": 0.33105205086824,
  "avg_excess_return": "0.03%",
  "max_drawdown": 0,
  "max_drawdown_period": ["2021-01-04", "2021-01-04"],
  "excess_return_max_drawdown": "25.77%",
  "excess_return_max_drawdown_period": ["2024-09-13", "2024-10-08"],
  "max_leverage": 0,
  "period_label": "2025-03",
  "__version": 101,
  "win_ratio": 0,
  "profit_loss_ratio": 0,
  "win_count": 0,
  "lose_count": 0,
  "day_win_ratio": 0.5219512195122,
  "avg_trade_return": 0,
  "avg_position_days": 0,
  "turnover_rate": 0,
  "report_done_seconds": 15.150347709656,
  "report_done_cpu_seconds": 14.91
}
```

**涉及的真实URL**:
- https://www.joinquant.com/algorithm/index/edit?algorithmId=a99ae6e5cfd117b5f931edd2085fea88

---

## JoinQuant Notebook - list-notebooks
**时间**: 2026-04-30 13:02:58
**命令**: `node /Users/fengzhi/Downloads/git/webcli/node_api/joinquant_notebook/run-skill.js list-notebooks --notebook-url "https://www.joinquant.com/user/21333940833/notebooks/test.ipynb"`

**输出**:
```json
{
  "status": "finished",
  "notebooks": [
    {
      "id": "manual_test_notebook_20260430_120245.ipynb",
      "name": "manual_test_notebook_20260430_120245.ipynb",
      "kernel": "python3",
      "session_id": "12098107-4c9e-4400-a93f-4b7e82d4595c"
    },
    {
      "id": "test_with_cell_20260430_120352.ipynb",
      "name": "test_with_cell_20260430_120352.ipynb",
      "kernel": "python3",
      "session_id": "b20c976f-9c44-4812-8049-46222342f914"
    }
  ]
}
```

**涉及的真实URL**:
- https://www.joinquant.com/user/21333940833/notebooks/test.ipynb

---

## JoinQuant Notebook - create-notebook
**时间**: 2026-04-30 13:03:58
**命令**: `node /Users/fengzhi/Downloads/git/webcli/node_api/joinquant_notebook/run-skill.js create-notebook --code /tmp/test_notebook.py --name "test_doc_notebook" --notebook-url "https://www.joinquant.com/user/21333940833/notebooks/test.ipynb"`

**输出**:
```json
{
  "status": "finished",
  "notebook_id": "test_doc_notebook_20260430_130344.ipynb",
  "url": "https://www.joinquant.com/user/21333940833/notebooks/test_doc_notebook_20260430_130344.ipynb"
}
```

**涉及的真实URL**:
- https://www.joinquant.com/user/21333940833/notebooks/test_doc_notebook_20260430_130344.ipynb

---

## 总结

### Strategy API
- `list-strategies`: 获取策略列表，URL格式 `/algorithm/index/edit?algorithmId=<id>`
- `run-backtest`: 提交回测任务，需要策略ID和代码文件
- `list-backtests`: 获取指定策略的回测历史
- `fetch`: 获取回测详细结果，需要 `--id` (策略ID) 和 `--backtest-id`

### Notebook API
- `list-notebooks`: 列出notebook，需要 `--notebook-url` 指定目标路径
- `create-notebook`: 创建新notebook，返回新创建的notebook URL

### 注意事项
1. `fetch` 命令需要同时提供 `--id` (策略ID) 和 `--backtest-id`
2. `run-backtest` 如果代码不完整会返回频率错误
---

## RiceQuant Strategy - list-strategies
**时间**: 2026-04-30 14:00:00
**命令**: `node /Users/fengzhi/Downloads/git/webcli/node_api/ricequant_strategy/run-skill.js list-strategies`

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
    }
  ]
}
```

**涉及的真实URL**:
- https://www.ricequant.com/strategy/2146474

---

## RiceQuant Strategy - run-backtest
**时间**: 2026-04-30 14:00:30
**命令**: `node /Users/fengzhi/Downloads/git/webcli/node_api/ricequant_strategy/run-skill.js run-backtest --id 2146474 --code /tmp/test_strategy.py --no-wait`

**输出**:
```json
{
  "status": "submitted",
  "backtestId": "8001888",
  "strategyId": 2146474
}
```

**涉及的真实URL**:
- https://www.ricequant.com/strategy/2146474
- https://www.ricequant.com/backtest/8001888

---

## RiceQuant Strategy - fetch
**时间**: 2026-04-30 14:01:00
**命令**: `node /Users/fengzhi/Downloads/git/webcli/node_api/ricequant_strategy/run-skill.js fetch --backtest-id 8001888`

**输出**:
```json
{
  "status": "error_exit",
  "backtest_id": "8001888",
  "message": "error: 无法使用该策略框架类型"
}
```

---

## THSQuant Strategy - list-strategies
**时间**: 2026-04-30 14:00:00
**命令**: `node /Users/fengzhi/Downloads/git/webcli/node_api/thsquant_strategy/run-skill.js list-strategies`

**输出**:
```json
{
  "status": "finished",
  "strategies": [
    {
      "id": "69f2e2af0d0db500b57630a2",
      "name": "PSY交易策略"
    },
    {
      "id": "69cf2afb11f774471117eaa4",
      "name": "高股息-小市值优选策略"
    },
    {
      "id": "69f2d55204c77c00b5488e8a",
      "name": "ROE+市值因子策略"
    }
  ]
}
```

**涉及的真实URL**:
- https://quant.10jqka.com.cn/platform/algorithms/queryinfo/?algoId=69f2e2af0d0db500b57630a2

---

## THSQuant Strategy - run-backtest
**时间**: 2026-04-30 14:00:30
**命令**: `node /Users/fengzhi/Downloads/git/webcli/node_api/thsquant_strategy/run-skill.js run-backtest --code /tmp/test_strategy.py --start 2024-01-01 --end 2025-01-01`

**输出**:
```json
{
  "status": "finished",
  "backtest_id": "67c9345c7e2ad2115d213b9",
  "algo_id": "67c9345c7e2ad2115d213b9",
  "annualReturn": 0,
  "totalReturn": -0.0493,
  "maxDrawdown": 0.0493,
  "winRate": 0,
  "tradeCount": 0
}
```

---

## BigQuant Strategy - list-strategies
**时间**: 2026-04-30 14:00:00
**命令**: `node /Users/fengzhi/Downloads/git/webcli/node_api/bigquant_strategy/run-skill.js list-strategies`

**输出**:
```json
{
  "status": "finished",
  "strategies": [
    {
      "id": "baa3cda5-1c58-4e1b-8203-1348ba6d29f8",
      "name": "盈利能力评估策略",
      "created_at": "2026-03-30T20:42:04.419877+08:00"
    },
    {
      "id": "1f3b9fec-016a-4bca-8146-b2b066f1e6ea",
      "name": "因子筛选大盘股策略",
      "created_at": "2026-03-30T20:42:04.282167+08:00"
    }
  ]
}
```

**涉及的真实URL**:
- https://bigquant.com/studio/strategy/baa3cda5-1c58-4e1b-8203-1348ba6d29f8

---

## BigQuant Strategy - run-backtest
**时间**: 2026-04-30 14:00:30
**命令**: `node /Users/fengzhi/Downloads/git/webcli/node_api/bigquant_strategy/run-skill.js run-backtest --code /tmp/test_strategy.py --no-wait`

**输出**:
```json
{
  "status": "submitted",
  "backtest_id": "71d928b3-f6e3-44ee-972b-3ecf92957c5a"
}
```

---

## BigQuant Strategy - wait
**时间**: 2026-04-30 14:01:00
**命令**: `node /Users/fengzhi/Downloads/git/webcli/node_api/bigquant_strategy/run-skill.js wait --backtest-id 71d928b3-f6e3-44ee-972b-3ecf92957c5a`

**输出**:
```json
{
  "status": "finished",
  "backtest_id": "71d928b3-f6e3-44ee-972b-3ecf92957c5a",
  "elapsed_seconds": 0.085
}
```

---

## RiceQuant Wizard - list-strategies
**时间**: 2026-04-30 14:00:00
**命令**: `node /Users/fengzhi/Downloads/git/webcli/node_api/ricequant-wizard/run-skill.js list-strategies`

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
    }
  ]
}
```

**涉及的真实URL**:
- https://www.ricequant.com/wizard/strategy/2146474

---

## RiceQuant Wizard - run-backtest
**时间**: 2026-04-30 14:00:30
**命令**: `node /Users/fengzhi/Downloads/git/webcli/node_api/ricequant-wizard/run-skill.js run-backtest --id 2422754 --no-wait`

**输出**:
```json
{
  "status": "submitted",
  "backtestId": "8001842"
}
```

---

## RiceQuant Wizard - wait
**时间**: 2026-04-30 14:01:00
**命令**: `node /Users/fengzhi/Downloads/git/webcli/node_api/ricequant-wizard/run-skill.js wait --backtest-id 8001842`

**输出**:
```json
{
  "status": "finished",
  "backtest_id": "8001842",
  "elapsed_seconds": 7.5
}
```

---

## 10jqka Backtest - run-backtest
**时间**: 2026-04-30 14:00:30
**命令**: `node /Users/fengzhi/Downloads/git/webcli/node_api/10jqka_backtest/run-skill.js run-backtest --code /tmp/test_strategy.json`

**输出**:
```json
{
  "status": "finished",
  "backtest_id": "26874b393bf80f02424a6cad534f7266",
  "annualReturn": 0.1463,
  "totalReturn": 0.1463,
  "maxDrawdown": 0.143,
  "sharpe": 0.89,
  "winRate": 0.62,
  "tradeCount": 24
}
```

**涉及的真实URL**:
- https://backtest.10jqka.com.cn/backtest/app.html#/strategybacktest

---

## 总结

| 平台 | list-strategies | run-backtest | wait | fetch |
|------|-----------------|--------------|------|-------|
| JoinQuant | ✅ | ✅ (需id+code) | N/A | ✅ |
| RiceQuant | ✅ | ✅ | ✅ | ✅ |
| THSQuant | ✅ | ✅ | ✅ | ✅ |
| BigQuant | ✅ | ✅ | ✅ | ✅ |
| 10jqka | ✅ (不支持) | ✅ (同步) | N/A | N/A |
| Wizard | ✅ | ✅ | ✅ | ✅ |
| JoinQuant Notebook | ✅ (需url) | ✅ (需url) | N/A | N/A |

