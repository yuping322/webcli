# jqtest — 聚宽策略目录

## 目录结构

```
jqtest/
├── strategies/           # 59 个策略，每个独立文件夹
│   ├── <策略名>/
│   │   ├── strategy.py   # 原始版本
│   │   ├── v2.py         # 衍生版本（如有）
│   │   └── v3.py
│   ├── _benchmarks/      # 基准指数策略（csi500 / csi1000）
│   └── _utils/           # 辅助工具脚本
├── docs/                 # 文档和参考
│   ├── AGENTS.md
│   ├── JQ_PITFALLS.md    # 聚宽避坑指南
│   ├── OPTIMIZATION_TIPS.md
│   └── ...
├── _archive/             # 已归档的历史文件
│   ├── submit-scripts/   # 旧的提交/轮询脚本
│   ├── dot-files/        # 旧的 .json/.log 状态文件
│   ├── analysis/         # 旧的分析报告
│   └── misc/             # 其他杂项
├── *.md                  # 回测分析报告
└── README.md
```

## 批量提交

统一使用 `node_api/joinquant_strategy/run-skill.js`：

```bash
# 提交单个策略
node run-skill.js run-backtest --id <algorithmId> --code strategies/<name>/strategy.py

# 批量提交一个目录
node run-skill.js batch-dir --dir strategies/<name> --id <algorithmId>

# 批量提交多个策略
node run-skill.js batch-cmd --id <algId> --code strategies/a.py,strategies/b.py
```

详情见 `node_api/joinquant_strategy/README.md`。
