# QuantGPT v6 Alpha — CSI1000

## 因子配置

| 因子 | 权重 | 评级 | OOS 3年 SR | 来源 |
|---|---|---|---|---|
| money_flow_20 | 40% | S级 | +2.23 | get_money_flow API |
| atr_6_inv | 25% | S级 | +1.41 | 低波(ATR) |
| pb_pure | 20% | A+级 | IC=+0.042 | 低PB估值 |
| davol_10 | 15% | A级 | +1.10 | 量比确认 |

## jqtest 最佳策略对比

| 策略 | 年化 | Sharpe | MDD |
|---|---|---|---|
| b_group_fundamental | +11.31% | 0.39 | -19.6% |
| fusion_event_v8_sw6 | +13.20% | 0.34 | -49.8% |
| quantgpt_v3_real_hs300 | +8.74% | 0.34 | -21.2% |
| **v6预期** | **14~20%** | **0.45~0.65** | **-15~-25%** |

## 状态

- 策略代码: `strategy.py` (已保存到 JQ 平台)
- 回测: ⏳ 等待 JQ 并行编译队列空闲
- JQ 链接: https://www.joinquant.com/algorithm/index/edit?algorithmId=55e5ba0f06e5a74d07626aba693f318f
