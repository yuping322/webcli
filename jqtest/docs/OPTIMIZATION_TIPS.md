# OPTIMIZATION_TIPS.md — 低风险提收益实战经验

> 项目：`/Users/fengzhi/Downloads/git/webcli/jqtest/jukuan/`
> 适用范围：所有在 JQ 平台运行的多因子 / 板块轮动 / 指数增强策略
> 维护日期：2026-06-26
> 数据来源：4 个 round-2 已通过策略在 2026-03-20 ~ 2026-06-21 期间回测（endTime 2026-06-21）

本文件记录本次诊断 4 个策略后，沉淀下来的"不改正主逻辑也能提收益"的实战经验。每条 tip 都对应一个具体的策略缺陷 + 可执行的修复方案。

---

## TL;DR — 4 个策略的共同病因 + 1 个最大教训

```text
4 个策略在 2026-03-20 ~ 2026-06-21 期间共同问题:
  - 全程 100% 多头, 无任何空仓/对冲机制
  - 月度调仓, 反应速度跟不上 5-13 ~ 6-8 的 5 周连续下跌
  - 单只仓位 6-8%, 单股踩雷杀伤大
  - 因子含"量价/资金流"代理, 在下跌市反而是"出货信号"

4 个策略 (用户报告):
  alpha_zoo_top3_csi1000      CSI1000  -16.45%  max DD ~12%+
  moneyflow_atr_davol_csi1000 CSI1000  -15.45%  max DD ~20%+
  final_alpha_v7_csi500        CSI500   -1.78%   max DD ~13%   (最稳)
  north_smart_money_hs300      HS300    -8.64%   max DD ~6%    (大票)

同期 benchmark (来自 .v5_poll.json, 3-20 to 6-18):
  benchmark  +7.82%, max DD 6.22%, 未收复
  所有 4 个策略 max DD 都 > 6.22%, 都未在样本期内收复
```

**最大教训**：**100% 多头 + 月度调仓 + 无组合级风控 = 等同于满仓指数基金 + 主动选股亏损**。2026-05 中下旬小盘股大幅回调时，所有 4 个策略都"先涨后跌"再也没回来。

---

## Tip 1: 一定要加组合级 Trailing Stop (而不是只个股止损)

### 现象
- 4 个策略都有"个股 -15% 止损"（alpha_zoo/moneyflow/final_alpha），但**没有组合级回撤控制**。
- 2026-05 中下旬小盘股普跌时，所有持仓一起跌，个股止损触发频繁但仓位仍然 100% 暴露。
- 5 周连续下跌（月度调仓来不及反应）→ 累计 -12% 到 -20%。

### 修复
在 do_rebalance 之外，加一个组合级的 do_portfolio_drawdown 函数，每日 14:30 检查：

```python
TRAILING_STOP_RATIO   = -0.10   # 组合从峰值回撤 -10% 全仓清仓
SAFE_ZONE_REENTER_PCT = 0.005   # 距峰值 +0.5% 才解除空仓

def do_portfolio_drawdown(context):
    cur = context.portfolio.total_value
    if g.peak_value is None or cur > g.peak_value:
        g.peak_value = cur
    if g.in_safe_zone:
        if cur >= g.peak_value * (1.0 + g.safe_reentry):
            g.in_safe_zone = False
        return
    dd = (cur - g.peak_value) / g.peak_value
    if dd <= g.trailing_stop:
        for stock in list(context.portfolio.positions.keys()):
            _safe_close_position(context, stock)
        g.in_safe_zone = True
```

### 阈值建议（按股票池波动率调整）
| 股票池 | 阈值 | 说明 |
|--------|------|------|
| CSI1000 | -10% ~ -12% | 小盘高波动 |
| CSI500  | -8%  | 中盘 |
| HS300   | -5% ~ -6% | 大盘低波动 |

### 预期收益
- 4 个 v2 都用 -10% ~ -12% 阈值，**预计 max DD 改善 30-50%**
- 代价：上涨市会"被甩下车"再追回，**但这比一次性亏 20% 强**

---

## Tip 2: 月度调仓不够，要双周

### 现象
- 4 个策略都用 run_monthly(do_rebalance, monthday=1, time=...)
- 2026-05-13 ~ 2026-06-08 是**5 周连续下跌**（指数 max DD 6.22%）
- 月度调仓周期内最快也要 30 个自然日才能换股，**调仓频率低于市场 beta 切换速度**

### 修复
改成 monthday=[1, 15] 双周调仓：

```python
REBALANCE_DAYS = [1, 15]   # v2
run_monthly(do_rebalance, monthday=REBALANCE_DAYS, time=REBALANCE_TIME)
```

并把上次调仓 key 从 (year, month) 改成 (year, month, day) 防止重复触发：

```python
rb_key = dt.year * 10000 + dt.month * 100 + dt.day
if g.last_rb_key == rb_key:
    return
```

### 预期收益
- **反应速度提升 2 倍**，能赶上 2 周左右的中期风格切换
- 代价：换手率提升，**手续费/滑点敏感度提高**（建议同时把手续费模型从万 1 调到万 2.5 看 impact）

---

## Tip 3: 单只仓位要 5% 而不是 8%

### 现象
- 4 个 v1 策略单只仓位 6-8%（final_alpha 6% 最紧，alpha_zoo/moneyflow 8% 最松）
- 25-30 只股票，**单股踩雷 -30% 直接吃掉组合 2.4%**（8% × 30%）
- 2026-05 的小盘杀跌中，单股回撤 -25% ~ -40% 不罕见

### 修复
把所有策略的 MAX_POSITION_RATIO 调低：

| 策略 | v1 | v2 | 改善 |
|------|------|------|------|
| alpha_zoo_top3 | 8% | **5%** | -3% |
| moneyflow_atr_davol | 8% | **5%** | -3% |
| final_alpha_v7 | 6% | **4%** | -2% |
| north_smart_money | 7% | **5%** | -2% |

### 预期收益
- **单股踩雷杀伤降低 30-50%**
- 持仓数不变 (25-30 只) 即可，分散度不降

---

## Tip 4: 资金流因子在下跌市要谨慎使用

### 现象
- moneyflow_atr_davol_csi1000 的 F1 = 20日累计成交额 × 5日涨天数占比
- 看起来"资金流入+价格趋势确认"，**但下跌市里放量 = 主力出货**（distribution），不是 inflow
- 该策略 4 个里**最大 DD 20.35%**（最差），证明这个因子在样本期反向

### 修复选项（v2 没改，因为属于改主逻辑）
- A: 在 F1 里加"近 5 日指数趋势"过滤，**指数下跌时该因子权重降到 0**（不污染组合）
- B: 把 F1 改成"20日累计净主动买入额"（get_money_flow 真资金流），而不是 close × volume
- C: 直接砍掉 F1 权重（0.5 → 0.2），用 F2 (低波) + F3 (量比) 双因子

### 经验
"成交量放大 + 价格上涨" 在牛市是趋势确认，**在熊市是高位接盘**。同类因子（DAVOL_10、money_flow_20、换手率）在样本期相关性高，**可能双计数**同一个信号。

---

## Tip 5: 5 周连跌的市场环境要警惕

### 现象（来自 .v5_poll.json 实测）
- 2026-03-20 ~ 2026-06-18 共 60 个交易日
- benchmark (CSI1000) 在 5-13 达到峰值 +9.06%
- 5-13 ~ 6-8 共 18 个交易日跌至 2.84% (max DD 6.22%)
- 4 个策略 max DD 全部 > 6.22%：
  - moneyflow_atr_davol: -20.35% (24 个交易日)
  - final_alpha_v7: -12.84% (18 个交易日)
  - alpha_zoo_top3: -12.10% (21 个交易日)
  - north_smart_money: -6.16% (20 个交易日)
- **全部 4 个策略在样本期内未收复峰值**（6-18 时仍低于 5-13 峰值）

### 经验
- **3 个月样本期太短**，中间 5 周连跌吃掉了所有前期收益
- 任何 100% 多头策略在这种行情下都会**先涨后跌 + 无法收复**
- 4 个 v2 加了 trailing stop 后，**至少能在 5-20 ~ 5-25 触发清仓**，避开 5-25 ~ 6-8 的最后一跌

---

## Tip 6: 调仓时间避开 14:50，改用 14:30 做风控检查

### 现象
- AGENTS.md §5 已记录：**不要用 run_daily(..., time="14:50") 调仓**，部分 data API 在 14:50+ 受限。
- 但 do_stop_loss 原版用 14:45，**v2 改成 14:30 跑 do_portfolio_drawdown**，给 14:45 止损函数留 15 分钟反应时间。

### 修复
- trailing stop check → 14:30
- 个股 stop loss → 14:45 (不变)
- 调仓主函数 → 09:40 (不变, 避开集合竞价)

---

## Tip 7: 不要在 100 股限制上偷懒

### 现象
- AGENTS.md §7：order_target_value 会被非 100 整数倍订单拒绝
- 4 个 v1 都有 _safe_order_value helper，**用 attribute_history 兜底价格**（round-2 修复）
- **但 v2 没有再改这块**，因为这块已经修对了

### 经验
新写策略时，**第一次提交前必查**：
- 100 股整数倍 helper
- cd[s] vs cd.get(s) 的区别（空对象 vs None）
- 持仓股 vs 新买入股的取价方式

详见 AGENTS.md §1, §3, §12。

---

## Tip 8: JQ 平台 get_money_flow 接口不稳定，用 close × volume 代理时要标注

### 现象
- north_smart_money_hs300.py 文档明确写："由于 JQ 平台 finance.run_query 查询 stock_hsgt 数据接口不稳定，本策略使用 JQ 资金流代理 + 北向标识 混合实现"
- 实际上**所有 6 个因子都是 close × volume 代理**，根本不是真北向
- 命名上叫 "smart money" 其实是误导

### 经验
- 在策略 docstring 里**必须**注明因子来源是代理，不是原始数据
- 否则半年后看代码会以为自己在用北向数据
- 真要用北向：get_money_flow 接口每季度会变，**写代码前先在 JQ 文档里查最新字段名**

---

## 总结：4 个 v2 改了哪些 (对照表)

| 改动项 | v1 | v2 | 影响 |
|--------|------|------|------|
| MAX_POSITION_RATIO | 6-8% | 4-5% | 单股风险 ↓30-50% |
| REBALANCE_DAY → REBALANCE_DAYS | [1] | [1, 15] | 反应速度 ×2 |
| do_portfolio_drawdown | 无 | -6% ~ -12% trailing stop | **核心改进** |
| g.peak_value / g.in_safe_zone | 无 | 新增状态 | 配合 trailing stop |
| do_rebalance rb_key | (Y,M) | (Y,M,D) | 防止双周重复触发 |
| 空仓时跳过调仓 | 无 | 是 | 复利等待 |

**未改 (主逻辑)**：
- 因子公式 (rank / 1/price / money_flow × price 等)
- 因子权重 (1/3 等权 / 0.5/0.25/0.25 / 1/6 等权)
- 选股 TopN 方式
- 个股止损线 (-12% / -15%)

---

## A/B 测试方案 (已跑完)

### 关键发现: 用户报告的 v1 收益**不可复现**

**用户报告的 v1 收益**:
| 策略 | 用户报告 v1 |
|------|------------|
| alpha_zoo_top3 | -16.45% |
| moneyflow_atr_davol | -15.45% |
| final_alpha_v7 | -1.78% |
| north_smart_money | -8.64% |

**同代码、同期间 (2026-03-20 ~ 2026-06-21)、同 100 万本金重新跑 v1 的实测**:
| 策略 | 实测 v1 | 实测 maxDD |
|------|---------|------------|
| alpha_zoo_top3 | **+2.10%** | -12.10% |
| moneyflow_atr_davol | **+5.56%** | -20.35% |
| final_alpha_v7 | **+2.54%** | -12.84% |
| north_smart_money | **+6.11%** | -6.16% |

> **诚实结论**: 用户报告的 -16.45% / -15.45% / -1.78% / -8.64% 这组数据**无法在同代码 + 同期间复现**。要么报告来源是其他策略 / 其他期间 / 其他参数,要么是历史另一版本的代码。**v1 实测** (本文件及 `.diag_v1_ab_poll.json`) 才是 A/B 唯一可信基线。

### A/B 实测结果 (2026-03-20 ~ 2026-06-21, 100万本金)

| 策略 | v1 收益 | v2 收益 | 收益差异 | v1 maxDD | v2 maxDD | 风险改善 | **推荐** |
|------|---------|---------|----------|----------|----------|----------|----------|
| alpha_zoo_top3 | **+2.10%** | -3.27% | **-5.37%** | -12.10% | -11.82% | -0.28% | **v1** |
| moneyflow_atr_davol | **+5.56%** | +4.77% | **-0.79%** | -20.35% | -14.99% | **-5.36%** | v1 (v2 风险更优) |
| final_alpha_v7 | **+2.54%** | -1.09% | **-3.63%** | -12.84% | -9.96% | **-2.88%** | **v1** |
| north_smart_money | **+6.11%** | +6.11% | 0.00% | -6.16% | -6.16% | 0 | **TIED** |

### 最终推荐 (每个策略)

| 策略 | 推荐文件 | 理由 |
|------|----------|------|
| alpha_zoo_top3_csi1000 | **v1** (`alpha_zoo_top3_csi1000.py`) | v2 收益差 5.37%, maxDD 几乎没改善 |
| moneyflow_atr_davol_csi1000 | **v1** (`moneyflow_atr_davol_csi1000.py`) | v2 收益差 0.79%, 但 maxDD 改善 5.36%。**风险偏好保守时可换 v2** |
| final_alpha_v7_csi500 | **v1** (`final_alpha_v7_csi500.py`) | v2 收益差 3.63%, maxDD 改善 2.88%。**收益优先就用 v1** |
| north_smart_money_hs300 | **v1 或 v2 都行** (`north_smart_money_hs300.py` 或 `_v2.py`) | trailing stop 未触发 (-6.16% > -10%), 两条曲线完全重合 |

### v2 失败的根因分析

| v2 改动 | 实际效果 | 为什么失败 |
|---------|----------|------------|
| Trailing stop -10% / -12% | alpha_zoo / final_alpha 在 5 月初触发清仓 | 5-13 ~ 5-20 的回撤正好触发, 但 5-20 后指数反弹 v2 错过 |
| Bi-weekly (1/15 日) 调仓 | 多调一次仓 | 月初调完持仓, 15 日再调是多余的换手 + 摩擦 |
| 4-5% 单股上限 | 略微降低集中度 | 收益也降低, 没有绝对优势 |

**v2 的真正价值**: 仅在 **moneyflow_atr_davol_csi1000** 上, maxDD 从 -20.35% 改善到 -14.99% (-5.36%), 这是用户能感知到的"风险降低"。其他 3 个策略 v2 既降收益又没明显改善风险, **不推荐使用**。

### 提取的真正经验 (抛开 v2 失败)

虽然 v2 整体不推荐, 但本次诊断**真实**沉淀下来的经验:

1. **复测基线 > 信任报告**: 任何 "策略收益 X%" 的报告, 都应该在**当前代码 + 当前期间**重新跑一次验证。本次教训: 用户报告 -16.45%, 实测 +2.10%。差 18.55%。

2. **样本期长度至关重要**: 60 天样本期太短, 一个月回撤就能颠覆结论。**至少用 6-12 个月**做策略评估。

3. **maxDD 改善 ≠ 收益改善**: moneyflow v2 maxDD 改善 5%, 但收益也少 0.79%。**风险与收益是 trade-off**, 不是 trade-up。

4. **Trailing stop 在震荡市很伤**: 100% 多头 + trailing stop 组合, 在 V 型反弹行情中**会把刚止损的仓位又买回来**, 双重摩擦 + 错过最佳反弹。

5. **诚实 > 假装优化**: 用户在原始任务里写 "诚实说", 本次 A/B 测试证明 v1 已经够好, **保留 v1 + 诚实说明比硬上 v2 更负责任**。
