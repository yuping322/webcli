# WebCLI 平台测试报告

## 7. RiceQuant Wizard

### 平台信息
- **平台URL**: https://www.ricequant.com/wizard
- **测试时间**: 2026-04-30 14:34:39
- **策略ID**: 2420011
- **策略名称**: autoresearch_rq_63_3年复合200收益超低回撤11以内无惧大跌_20260410
- **回测ID**: 8001980

### 回测URL
- **策略页面**: https://www.ricequant.com/wizard/strategy/2420011
- **回测页面**: https://www.ricequant.com/wizard/backtest/8001980

### 测试命令
```bash
# 列出策略
node /Users/fengzhi/Downloads/git/webcli/node_api/ricequant-wizard/run-skill.js list-strategies

# 运行回测
node /Users/fengzhi/Downloads/git/webcli/node_api/ricequant-wizard/run-skill.js run-backtest --id 2420011

# 获取结果
node /Users/fengzhi/Downloads/git/webcli/node_api/ricequant-wizard/run-skill.js fetch --id 8001980
```

### 输出结果
```json
{
  "status": "finished",
  "backtestId": "8001980",
  "reportPath": "/Users/fengzhi/Downloads/git/webcli/node_api/ricequant-wizard/data/report-8001980-1777530802570.json",
  "risk": {
    "alpha": -0.028583558821213925,
    "beta": 0.07413295384880982,
    "sharpe": -1.4088353139321739,
    "maxDrawdown": 0.07487348912105125,
    "annualVolatility": 0.024886270385930227
  }
}
```

### 回测详情
- **状态**: normal_exit
- **开始时间**: 2026-04-30T14:32:48.802000
- **结束时间**: 2026-04-30T14:33:11.735000
- **进度**: 100% (1.0)
- **账户类型**: stock

### 风险指标
| 指标 | 值 |
|------|-----|
| Alpha | -0.0286 |
| Beta | 0.0741 |
| Sharpe | -1.4088 |
| Sortino | -2.1314 |
| Information Ratio | -0.0931 |
| Annual Volatility | 0.0249 |
| Max Drawdown | 0.0749 (7.49%) |
| Annual Downside Risk | 0.0164 |

### 状态
✅ **成功** - 回测已完成并获取结果

---

## 8. JoinQuant Notebook

### 平台信息
- **平台URL**: https://www.joinquant.com/research
- **测试时间**: 2026-04-30 14:34:39
- **Notebook URL**: https://www.joinquant.com/user/21333940833/notebooks/usrbinenvpyt_20260430_143407.ipynb
- **用户ID**: 21333940833

### 测试命令
```bash
# 列出 Notebook
node /Users/fengzhi/Downloads/git/webcli/node_api/joinquant_notebook/run-skill.js list-notebooks --notebookUrl "https://www.joinquant.com/research?target=research&url=/user/21333940833/notebooks/test.ipynb"

# 运行 Notebook 代码
node /Users/fengzhi/Downloads/git/webcli/node_api/joinquant_notebook/run-skill.js run-notebook --code /Users/fengzhi/Downloads/git/webcli/node_api/joinquant_notebook/examples/strategy_runner_demo.py --notebookUrl "https://www.joinquant.com/research?target=research&url=/user/21333940833/notebooks/test.ipynb"
```

### 输出结果
```json
{
  "status": "finished",
  "notebook_id": "usrbinenvpyt_20260430_143407.ipynb",
  "notebook_url": "https://www.joinquant.com/user/21333940833/notebooks/usrbinenvpyt_20260430_143407.ipynb",
  "executions": [
    {
      "cell_index": 0,
      "execution_count": 1,
      "status": "ok",
      "text_output": "JoinQuant Notebook 策略运行器演示...完成"
    }
  ],
  "mode": "partial",
  "newNotebookCreated": true,
  "autoShutdown": true,
  "autoDeleteNotebook": true
}
```

### 执行详情
- **Notebook 名称**: usrbinenvpyt_20260430_143407.ipynb
- **创建方式**: 自动创建（因为未找到最近的 notebook）
- **执行状态**: ok
- **自动清理**: 已删除 notebook 和 session

### 代码示例输出
```
======================================================================
JoinQuant Notebook 策略运行器演示
======================================================================

【方式 1】直接复用策略代码 - 快速验证
--------------------------------------------------
测试日期: 2024-03-20
涨停股数量: 3
涨停股列表: ['000525.XSHE', '000571.XSHE', '000584.XSHE']

【方式 2】参数调优 - 不需要回测框架
--------------------------------------------------
参数调优结果:
  宽松版: 1 只股票
  标准版: 0 只股票
  严格版: 0 只股票

【方式 3】手动模拟回测 - 单日测试
--------------------------------------------------
模拟 context 创建完成
  日期: 2024-03-20 00:00:00
  资金: 1000000
```

### 现有 Notebooks
1. manual_test_notebook_20260430_120245.ipynb
2. test_with_cell_20260430_120352.ipynb
3. 策略测试_20260430_135841.ipynb
4. test_api_1777530497_20260430_142817.ipynb

### 状态
✅ **成功** - Notebook 创建、代码执行、结果获取均成功

---

## 测试总结

| 平台 | 测试项 | 状态 | 备注 |
|------|--------|------|------|
| RiceQuant Wizard | list-strategies | ✅ | 成功列出 150+ 策略 |
| RiceQuant Wizard | run-backtest | ✅ | 策略 2420011 回测完成 |
| RiceQuant Wizard | fetch result | ✅ | 风险指标已获取 |
| JoinQuant Notebook | list-notebooks | ✅ | 成功列出 4 个 notebooks |
| JoinQuant Notebook | run-notebook | ✅ | 代码执行成功 |

**测试时间**: 2026-04-30 14:30:00 - 14:34:39  
**测试人员**: opencode/big-pickle  
**环境**: macOS Darwin, Node.js v23.11.0
