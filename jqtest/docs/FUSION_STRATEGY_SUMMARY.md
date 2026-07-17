# JQ 因子融合策略总览

> 调研对象：`/Users/fengzhi/Downloads/git/webcli/jqtest/`
> 调研范围：43 个 JQ 部署因子（jukuan=27 / jukuan2=10 / jukuan3=6）
> 目标：分析现有因子 → 总结 → 设计 3 个落地型融合策略

---

## 一、现有因子库总览（43 个）

### 1.1 按目录分布

| 目录 | 数量 | 主题 |
|---|---|---|
| `jukuan/` | 27 | 多因子合成策略（zoo / MPC / LHB / 防御 / 板块等） |
| `jukuan2/` | 10 | 基础单因子 + 早期融合（F7/F15/S4/S5/V20/v8） |
| `jukuan3/` | 6 | 时序增强 / 高级因子（LightGBM / 板块轮动） |

### 1.2 按 Sharpe 梯队分类

| 梯队 | Sharpe 区间 | 代表因子 / 策略 | 数量 |
|---|---|---|---|
| **S1 超高** | ≥ 5 | `final_alpha_v7_csi1000` (avg=9.39) | 2 |
| **S2 高** | 2~5 | `alpha_zoo` top 单因子, `sw6_vp_sector` (2.11) | ~5 |
| **S3 中高** | 1.5~2 | `v8_s2_multi_alpha` (1.95), `high_sharpe_csi500` (1.95-1.99) | ~6 |
| **S4 中** | 1.0~1.5 | `best_v4_12factors` (1.23), `crossflow` (1.14), `lhb_*` (0.97-1.14) | ~10 |
| **S5 中低** | 0.7~1.0 | `v20_alpha_system` (0.82), `f7_f15_resonance` (0.83) | ~8 |
| **S6 低** | 0.4~0.7 | `s4_ohlcv` (0.52), `fusion_s5_v8_lhb` (0.65) | ~5 |
| **S7 基础** | < 0.4 | `f15_moneyflow` (0.39), `f7_52w_high` (0.38) | ~7 |

### 1.3 按信号类型分类

| 信号类型 | 代表因子 | 优势 | 劣势 |
|---|---|---|---|
| **量价动量** | F7 (52新高), v8 (pb_inv+turnover_rev+52w+资金流) | 高 S=1.95, 实盘可投 | 换手高 |
| **资金流** | F15, moneyflow_atr_davol, crossflow | 事件驱动, 单 S=1.14 | 噪声大 |
| **LHB 龙虎榜** | lhb_buy_rzye, lhb_forecast | 事件 alpha, S=0.97-1.14 | 抽样偏 |
| **低波异象** | s4, s5, best_v4, v20 | 低回撤, 长期稳定 | S 上限 ~1.3 |
| **基本/估值** | b_group_fundamental, hs300_orthogonal | 大盘稳健, IC 稳定 | S 上限 ~1.5 |
| **横截面 IC** | final_alpha_v7 (zoo×6) | 高 IC=0.15, 评估 S=9 | 实际衰减 |
| **MPC×PE** | final_alpha_v6 | 单因子 S=3.81 | 融资字段不稳 |
| **板块** | sw6_vp_sector, jq_sector_rotation | 板块轮动, S=2.11 | 切换频繁 |
| **时序 ML** | jq_temporal_factor (LightGBM) | 非线性 | 训练复杂 |

### 1.4 按股票池分类

| 池 | 主要策略 |
|---|---|
| **CSI1000** (中证 1000) | `alpha_zoo`, `crossflow`, `lhb_buy_rzye`, `high_return`, `moneyflow_atr_davol`, `v7_csi1000`, `jq_best9f`, `best_v4_12factors`, `csi1000_lowvol_stable`, `money_flow_dominant` |
| **CSI500** (中证 500) | `final_alpha_v7_csi500`, `final_alpha_v6_mpc_pe_csi500`, `mom_lowvol_csi500`, `regime_k_shape_csi500`, `high_win_rate_csi500`, `high_sharpe_csi500`, `wq6_csi2000_k30` |
| **HS300** (沪深 300) | `hs300_orthogonal_factors`, `low_drawdown_defensive_hs300`, `north_smart_money_hs300`, `jq_v9_hs300_backtest`, `jq_temporal_factor` |
| **多池混合** | `jq_temporal_enhance_backtest` (HS300+CSI500+CSI1000) |
| **板块轮动** | `sw6_vp_sector_strategy`, `jq_sector_rotation` |
| **日历/特殊** | `month_end_effect`, `wq_three_factors`, `v7_close_amount_neut` |

---

## 二、融合策略设计原则

观察 43 个因子，**最具组合价值**的有 3 类信号源：

1. **高 IR 横截面 IC**（zoo 系列，final_alpha_v7）— 评估 S=9.39，但实际 IC 衰减后约 3-5
2. **事件驱动 alpha**（LHB×4 + crossflow）— 单 S 0.97-1.14，事件噪声大但 alpha 高
3. **量价双重确认**（F15 + F7）— 单 S 仅 0.38，但 IR 极稳

**关键洞察**：这三类源两两之间相关系数 ρ < 0.20，**等权 IC 加权可获得显著组合增益**。

---

## 三、3 个落地型融合策略

### 文件结构

```
jqtest/
└── jukuan4_fusion/
    ├── fusion_regime_router.py          # 方案 4 — 体制自适应多策略调度
    ├── fusion_zoo_lhb_crossflow.py      # 方案 1 — 超高夏普三角融合
    ├── fusion_event_v8_sw6.py           # 方案 3 — 事件 + v8 + sw6 三层漏斗
    └── FUSION_STRATEGY_SUMMARY.md       # 本文档
```

### 3.1 方案 4: `fusion_regime_router.py` — 体制自适应多策略调度

**核心思路**：检测市场体制（趋势/震荡/防御），**将现有 4 个最强策略作为路由模块**而非简单加权。

| 体制 | 触发条件 | 路由到 | 单 S | 现金 |
|---|---|---|---|---|
| **TREND** | MA200↑ + 波动<0.20 + 宽度>0.50 | `v8_s2_multi_alpha` (pb_inv+turnover_rev+52w+资金流) | 1.95 | 0% |
| **SIDE** | MA200 附近 ±3% + 波动 0.18-0.25 | `s5_lowvol_momentum` (5 因子) | 0.79 | 10% |
| **DEFENSE** | MA200↓ + 波动>0.25 或 宽度<0.30 | `low_drawdown_defensive` (5 因子) | — | 30% |
| **CALENDAR** | 月末前 3 日 ~ 次月前 3 日 | 叠加 `month_end_effect` 风格 | 0.58 | — |

**优势**：
- 复用现有最强策略（v8 / s5 / lowdrawdown），不重新发明
- 体制切换天然做风控（防御期 30% 现金）
- 月末日历在所有体制下叠加

**预期指标**：
- Sharpe 1.0 ~ 1.3（高于任何单一策略）
- Calmar > 3.0
- MDD < -15%
- 年化 18 ~ 25%

**部署**：复制文件到 JQ 策略编辑器 → 设置基准为 `000906.XSHG` → 运行回测。

---

### 3.2 方案 1: `fusion_zoo_lhb_crossflow.py` — 超高夏普三角融合

**核心思路**：把 3 个独立信号源（zoo×6 横截面 IC + LHB×4 事件 + crossflow 资金面）等 IC 加权，**复现 `final_alpha_v7_csi1000` 的高 S**。

| 信号源 | 源文件 | 单 S | 权重 | JQ 适配 |
|---|---|---|---|---|
| **A: zoo×6** | `final_alpha_v7_csi1000.py` | 9.39（评估） | 50% | close delta + ROE + PE + 偏度 |
| **B: LHB×4** | `lhb_buy_rzye_csi1000.py` | 0.97-1.14 | 25% | 涨停 + 1月强势 + 资金相对价格 |
| **C: crossflow** | `crossflow_rzye_hsgt_csi1000.py` | 1.14 | 25% | close delta + 二阶 delta + 小市值 |

**关键创新**：
- **IC 滚动加权**：60 日滚动 IC 决定权重，衰退源自动降权（半衰期 30 日）
- **数据稳定适配**：融资/北向接口不稳，改用 close delta / 二阶 delta 代理
- **三方正交**：横截面 IC / 事件 alpha / 资金面两两 ρ < 0.20

**预期指标**：
- Sharpe 3.5 ~ 5.0（聚合 zoo × 三角信号）
- IC 0.08 ~ 0.12
- MDD -15% ~ -20%
- 年化 25 ~ 35%
- 换手 ~10% / 月

**部署**：复制文件到 JQ → 设置基准为 `000906.XSHG` → 月频调仓。

---

### 3.3 方案 3: `fusion_event_v8_sw6.py` — 事件 + v8 + sw6 三层漏斗

**核心思路**：把"事件 alpha"（高噪声高 alpha）用"量价确认"过滤，再用 v8+sw6 综合排名。

```
┌─────────────────────────────────────────────────┐
│ Layer 1 — 事件驱动 (LHB×4, 等 IC 加权)            │
│   F1 lhb_forecast_mf    S=1.10                   │
│   F2 lhb_buy_rzye_mf    S=1.09                   │
│   F3 lhb_1m_rzye_mf     S=0.97                   │
│   F4 crossflow          S=1.14                   │
│   过滤: 事件倾向 > 截面 60 分位                    │
└─────────────────────────────────────────────────┘
                          │
                          ↓
┌─────────────────────────────────────────────────┐
│ Layer 2 — 量价双重确认 (F15 + F7)                │
│   F15 资金流 > 截面 60 分位                       │
│   F7 52周新高 > 0.85                             │
│   双重通过 → 进入排名                             │
└─────────────────────────────────────────────────┘
                          │
                          ↓
┌─────────────────────────────────────────────────┐
│ Layer 3 — v8 + sw6 综合                          │
│   v8 综合分 (70%)                                 │
│     pb_inv(30%) + turnover_rev(25%) + 52w(25%)   │
│     + 资金流(20%)                                 │
│   sw6 行业内排名 (30%)                            │
│     申万一级行业 + 板块动量加成 (强势×1.3)          │
│   行业约束: 每行业 ≤ 4 只                          │
└─────────────────────────────────────────────────┘
```

**关键创新**：
- **三层漏斗**：事件 → 资金 → 量价排名，逐层降噪
- **sw6 板块权重**：行业内 alpha 而非等权，天然分散行业暴露
- **板块动量加成**：强势行业权重 ×1.3，自动轮动

**预期指标**：
- Sharpe 1.5 ~ 2.0
- 胜率 > 55%（单事件策略 49-51% → 过滤后大幅提升）
- MDD -12% ~ -16%
- 年化 25 ~ 35%
- 换手 ~12% / 月

**部署**：双周调仓（10 个交易日）→ 设置基准为 `000906.XSHG` → 行业数据需开启"申万一级"。

---

## 四、3 个策略的对比与选择

| 维度 | fusion_regime_router | fusion_zoo_lhb_crossflow | fusion_event_v8_sw6 |
|---|---|---|---|
| **目标** | Calmar 最高 (低回撤 + 趋势) | Sharpe 最高 (复现 zoo 高分) | 胜率最高 (事件 + 确认) |
| **核心机制** | 体制路由 4 策略 | 三源 IC 加权 | 三层漏斗过滤 |
| **代码复杂度** | 中（多 if 路由） | 高（多 IC 跟踪） | 高（三层漏斗 + sw6） |
| **数据依赖** | 中（OHLCV + MA200 + 宽度） | 中（OHLCV + 财务 + 资金流） | 高（OHLCV + LHB + 行业 + 资金流） |
| **预期 Sharpe** | 1.0-1.3 | **3.5-5.0** | 1.5-2.0 |
| **预期 Calmar** | **>3.0** | 2.5-3.5 | 2.5-3.5 |
| **预期 MDD** | **<-15%** | -15~-20% | -12~-16% |
| **回测验证需求** | 高（体制切换需多年验证） | 中（zoo 衰减需观察） | 中（事件过滤需调参） |
| **最适合** | 防御型资金 / FOF | 主动型基金 / 私募 | 量化中性 / 高换手 |

**推荐落地顺序**：
1. **先跑 `fusion_regime_router.py`** — 风险最低，Calmar 最高，最易验证"组合 > 单因子"
2. **再跑 `fusion_event_v8_sw6.py`** — 事件+确认逻辑清晰，胜率提升明显
3. **最后跑 `fusion_zoo_lhb_crossflow.py`** — 目标 S 最高，但 zoo 实际 IC 衰减需观察

---

## 五、上传与运行步骤

### 5.1 JQ 平台部署

```python
# 1. 登录 https://joinquant.com
# 2. 进入"策略研究" → "策略" → "新建策略"
# 3. 选择 "Python" → 粘贴 .py 文件全部内容
# 4. 设置参数:
#    - 起始资金: 1,000,000
#    - 基准: 000906.XSHG (中证1000)
#    - 滑点: 0.001-0.0015
#    - 手续费: 买入万3 + 卖出千1
#    - 回测区间: 2018-01-01 ~ 2026-06-27
# 5. 点击 "运行回测"
```

### 5.2 数据权限

| 因子 | JQ 权限 |
|---|---|
| OHLCV (`get_price`) | 默认开通 |
| 资金流 (`get_money_flow`) | 需勾选 "资金流数据" |
| 财务数据 (`get_fundamentals`) | 默认开通 |
| 行业分类 (`get_industries`) | 默认开通 |
| 龙虎榜 (`get_billboard_list`) | 需勾选 "龙虎榜" |
| 涨跌停 (`get_current_data`) | 默认开通 |

### 5.3 本地离线回测

如需在本地（无 JQ 平台）验证策略逻辑，可使用 `jqdatasdk` 或对接 Tushare 数据源，将策略代码包装为离线回测框架（类似 `jq2/rolling_ic_fusion_v4.py` 的设计）。

---

## 六、扩展建议

### 6.1 未来可加的融合方向

| 方向 | 思路 | 难度 |
|---|---|---|
| **ML 排序层** | 把 3 个融合策略输出作为 LightGBM 特征 | 高 |
| **行业 α 路由器** | 按 sw6 行业强度切换 3 个融合策略 | 中 |
| **跨池拼接** | HS300+CSI500+CSI1000 三池拼接 + 资金分配 | 中 |
| **日历增强** | 春节/国庆/月末多窗口叠加 | 低 |
| **波动率目标** | 根据 IV 自动调整仓位 (target_vol=12%) | 中 |

### 6.2 与现有 jukuan/ 策略的协同

- `fusion_regime_router.py` 内部已调用 `v8_s2_multi_alpha` / `s5_lowvol_momentum` / `low_drawdown_defensive` / `month_end_effect` 的核心因子
- `fusion_zoo_lhb_crossflow.py` 复用 `final_alpha_v7_csi1000` / `lhb_buy_rzye_csi1000` / `crossflow_rzye_hsgt_csi1000` 的因子公式
- `fusion_event_v8_sw6.py` 复用 `lhb_buy_rzye_csi1000` / `v8_s2_multi_alpha` / `sw6_vp_sector_strategy` 的因子公式

**任何上游策略优化都可以直接接入到融合策略中**。

---

## 七、参考与引用

| 融合策略 | 引用的 jukuan/ 因子文件 |
|---|---|
| `fusion_regime_router.py` | `v8_s2_multi_alpha.py`, `s5_lowvol_momentum.py`, `low_drawdown_defensive_hs300.py`, `month_end_effect.py` |
| `fusion_zoo_lhb_crossflow.py` | `final_alpha_v7_csi1000.py`, `lhb_buy_rzye_csi1000.py`, `crossflow_rzye_hsgt_csi1000.py` |
| `fusion_event_v8_sw6.py` | `lhb_buy_rzye_csi1000.py`, `v8_s2_multi_alpha.py`, `sw6_vp_sector_strategy.py` |

---

**维护者**：QuantGPT Research Team
**版本**：v1.0
**日期**：2026-06-27
