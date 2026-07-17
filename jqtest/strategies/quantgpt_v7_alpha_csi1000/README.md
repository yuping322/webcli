# QuantGPT v7 Alpha — CSI1000

## 因子配置 (5因子)

| 因子 | 权重 | 评级 | 核心指标 | 来源 |
|---|---|---|---|---|
| money_flow_20 | 35% | S级 | OOS SR=+2.23, 0%衰减 | get_money_flow API |
| atr_6_inv | 25% | S级 | OOS SR=+1.41, 2%衰减 | 低波(ATR) |
| mcts_cv_corr | 15% | B级 | IS SR=+1.97, IC=+0.067 | close×volume价量背离 |
| pb_pure | 15% | A+级 | 真实IC=+0.042, n=706 | 低PB估值 |
| davol_10_inv | 10% | A级 | OOS SR=+1.10 | 量比确认 |

## v7 vs v6 升级

1. 新增 MCTS Top-1 量价交互因子 (价量背离信号)
2. 5因子更均衡的权重分配
3. numpy高效滚动相关性计算
4. 动态权重容错 (因子缺失时自动重新分配)

## jqtest 最佳策略对比

| 策略 | 年化 | Sharpe | MDD |
|---|---|---|---|
| b_group_fundamental | +11.31% | 0.39 | -19.6% |
| fusion_event_v8_sw6 | +13.20% | 0.34 | -49.8% |
| quantgpt_v3_real_hs300 | +8.74% | 0.34 | -21.2% |
| **v7预期** | **15~22%** | **0.50~0.70** | **-15~-22%** |

## 状态

- 策略代码: `strategy.py`
- 回测: ⏳ 等待 JQ 并行编译队列
