# JoinQuant Strategy API 真实URL测试记录

---

## JoinQuant Strategy - list-strategies
**时间**: 2026-04-30 13:58:00
**命令**: `node /Users/fengzhi/Downloads/git/webcli/node_api/joinquant_strategy/run-skill.js list-strategies`

**输入**:
- 无额外参数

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
    },
    {
      "id": "93b300b2ebe3bd20fc573bac52899fca",
      "name": "非线性市值非小市值组合4只"
    },
    {
      "id": "6c97b48e1c4539a58e9182604899cf58",
      "name": "高股息率-低PEG-低股价 模型"
    }
  ]
}
```

**涉及的真实URL**:
- https://www.joinquant.com/algorithm/index/edit?algorithmId=a99ae6e5cfd117b5f931edd2085fea88

---

## JoinQuant Strategy - list-backtests
**时间**: 2026-04-30 13:58:15
**命令**: `node /Users/fengzhi/Downloads/git/webcli/node_api/joinquant_strategy/run-skill.js list-backtests --id a99ae6e5cfd117b5f931edd2085fea88`

**输入**:
- id: `a99ae6e5cfd117b5f931edd2085fea88` (策略ID)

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
  },
  {
    "id": "16616b3ac7daa3812cd5870b23f11098",
    "name": "User_Attr_E_PB20_Loose",
    "status": "2",
    "startDate": "2021-01-01",
    "endDate": "2025-03-28",
    "createdAt": "2026-04-30"
  },
  {
    "id": "25776e96c0a7ed64a377db4a04e4fbcc",
    "name": "User_Attr_E_PB20_Loose",
    "status": "2",
    "startDate": "2021-01-01",
    "endDate": "2025-03-28",
    "createdAt": "2026-04-30"
  },
  {
    "id": "0997a274a724c2ea0dba3fdf64fbc8b7",
    "name": "User_Attr_E_PB20_Loose",
    "status": "2",
    "startDate": "2020-01-01",
    "endDate": "2025-12-31",
    "createdAt": "2026-04-23"
  }
]
```

**涉及的真实URL**:
- https://www.joinquant.com/algorithm/index/edit?algorithmId=a99ae6e5cfd117b5f931edd2085fea88

---

## JoinQuant Strategy - fetch
**时间**: 2026-04-30 13:58:30
**命令**: `node /Users/fengzhi/Downloads/git/webcli/node_api/joinquant_strategy/run-skill.js fetch --id a99ae6e5cfd117b5f931edd2085fea88 --backtest-id 460b07a0a14e0c515dc8c69c4a0466c6`

**输入**:
- id: `a99ae6e5cfd117b5f931edd2085fea88` (策略ID)
- backtest-id: `460b07a0a14e0c515dc8c69c4a0466c6` (回测ID)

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

## 总结

### 测试覆盖的命令

| 命令 | 状态 | 说明 |
|------|------|------|
| `list-strategies` | ✅ 成功 | 列出所有策略 |
| `list-backtests` | ✅ 成功 | 列出指定策略的回测历史 |
| `fetch` | ✅ 成功 | 获取回测详细报告 |

### 注意事项
1. JoinQuant Strategy 平台使用 32 位 MD5 格式的策略ID和回测ID
2. `list-backtests` 需要提供 `--id` (策略ID)
3. `fetch` 命令需要同时提供 `--id` (策略ID) 和 `--backtest-id` (回测ID)
4. 回测状态码: 1=运行中, 2=完成, 3=失败
5. 策略文件路径格式: `https://www.joinquant.com/algorithm/index/edit?algorithmId=<id>`

### 真实URL格式
- 策略编辑: https://www.joinquant.com/algorithm/index/edit?algorithmId={algorithm_id}
- 回测结果: 通过 API 获取，无直接URL
