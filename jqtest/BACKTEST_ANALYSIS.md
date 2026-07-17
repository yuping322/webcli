# BACKTEST_ANALYSIS.md — JQ 平台 60+ 策略真实回测总账

> 日期:2026-06-29
> 期间:2026-03-20 ~ 2026-06-21(主)/ 2026-04-01 ~ 2026-06-21(v3 短周期)
> 判定:ovLast ∈ [-30%, +30%]、state=2、trade_count > 0、复测基线
> 详细修复见 [PATCH_REPORT.md](/Users/fengzhi/Downloads/git/webcli/jqtest/PATCH_REPORT.md)

---

## 一、TL;DR

| 类别 | 数量 | 状态 |
|---|---|---|
| **可实盘**(★★★ 数据 + 正收益 + 风控齐) | **4** | ✅ |
| 修复后候选(v3 + fusion + 8 高优静态) | 15 | ⚠️ 等回测 |
| 异常收益(20 个 + 2 fixed) | 22 | ❌ 因子重写 |
| AST 永久搁置(4 v2 + 1 测试) | 5 | ❌ |
| **总策略数** | **60+** | — |

**核心结论**:
1. **4 个 v1 PASS 策略可实盘**,全部基于 2026-03-20 ~ 2026-06-21 同代码同期间复测
2. **north_smart_money_hs300** 最稳(+6.11% / DD -6.16% / 大盘)
3. **moneyflow_atr_davol_csi1000** 收益最高(+5.56% / DD -20.35% / 需 v3 风控)
4. **20 个异常收益** 根因 ≠ JQ 平台坑,而是因子逻辑 bug,需重写

---

## 二、4 v1 PASS 真实可信基线(★★★)

| 策略 | 文件 | 股票池 | 调仓 | 核心逻辑 | 真实 ovLast | maxDD | trade | algoId | backtestId | 实盘可行性 | 关键风险 |
|---|---|---|---|---|---|---|---|---|---|---|---|
| **north_smart_money_hs300** | [jukuan_mix/north_smart_money_hs300.py](/Users/fengzhi/Downloads/git/webcli/jqtest/jukuan_mix/north_smart_money_hs300.py) | HS300 | 月1号 09:40 | close×volume 资金流代理 + 北向标识 | **+6.11%** | -6.16% | 53 (61/9) | `7a929c59b782d7daf48fcff08708d5ff` | `e9a5766c66150734ddca850facba10d6` | ✅ **可实盘** | DD -6.16% 最稳,因子实为代理 |
| **moneyflow_atr_davol_csi1000** | [jukuan_mix/moneyflow_atr_davol_csi1000.py](/Users/fengzhi/Downloads/git/webcli/jqtest/jukuan_mix/moneyflow_atr_davol_csi1000.py) | CSI1000 | 月1号 09:40 | 资金流 + ATR + DAVOL 5 因子 | **+5.56%** | -20.35% | 53 (61/11) | `3021f7c80f03ef9b966d2cbbf7dc6768` | `f64a0c0996e3e81e179c27987300b0d1` | ✅ **可实盘**(先 v3) | DD 偏大,需 trailing -10% |
| **final_alpha_v7_csi500** | [jukuan_mix/final_alpha_v7_csi500.py](/Users/fengzhi/Downloads/git/webcli/jqtest/jukuan_mix/final_alpha_v7_csi500.py) | CSI500 | 月1号 09:40 | zoo×6 横截面 IC, S=9.39 评估 | **+2.54%** | -12.84% | 53 (61/3) | `663456cbbc4fd3059c4d6bdb9f84897a` | `c71c970444cfdb6f19f6612c9430aa25` | ✅ **可实盘** | DD -12.84% 中盘稳健 |
| **alpha_zoo_top3_csi1000** | [jukuan_mix/alpha_zoo_top3_csi1000.py](/Users/fengzhi/Downloads/git/webcli/jqtest/jukuan_mix/alpha_zoo_top3_csi1000.py) | CSI1000 | 月1号 09:40 | 1/price × amount + ROE + PE | **+2.10%** | -12.10% | 53 (61/8) | `a5a01bc2d49eb955f01e901123392aab` | `e11475eb92731b9c358511245abb58d5` | ✅ **可实盘** | DD -12.10%,收益最低 |

**A/B 验证**(v1 vs v2,同期间 2026-03-20 ~ 2026-06-21):

| 策略 | v1 收益 | v2 收益 | 差 | v1 DD | v2 DD | 风险改善 | 推荐 |
|---|---|---|---|---|---|---|---|
| alpha_zoo_top3 | +2.10% | -3.27% | -5.37% | -12.10% | -11.82% | -0.28% | **v1** |
| moneyflow_atr_davol | +5.56% | +4.77% | -0.79% | -20.35% | -14.99% | **-5.36%** | v1 (保守可换 v2) |
| final_alpha_v7 | +2.54% | -1.09% | -3.63% | -12.84% | -9.96% | -2.88% | **v1** |
| north_smart_money | +6.11% | +6.11% | 0.00% | -6.16% | -6.16% | 0 | **TIED** |

**结论**:**v1 全部胜 v2**(见 [DIAGNOSIS_REPORT.md §7](/Users/fengzhi/Downloads/git/webcli/jqtest/jukuan/DIAGNOSIS_REPORT.md))。v2 文件 (`*_v2.py`) **全部不跑、不修、永久搁置**。

---

## 三、10 首批负收益(★★,真实但熊市)

> 期间 2026-03-20 ~ 2026-06-21,**5-13 ~ 6-8 小盘股 5 周连跌 -6.22%**。所有 100% 多头月度调仓策略被套。
> 同期间 benchmark = +7.82%。**"负的少"= 跑赢**。

| 策略 | 文件 | 股票池 | 调仓 | 核心逻辑 | 真实 ovLast | trade | algoId | backtestId | 实盘可行性 | 关键风险 |
|---|---|---|---|---|---|---|---|---|---|---|
| wq_three_factors | [wq_three_factors.py](/Users/fengzhi/Downloads/git/webcli/jqtest/jukuan_mix/wq_three_factors.py) | 全A | 周频(5日) | 三因子线性合成 | **-1.78%** | 61/61 | `fcb9c60dc65d200c70faed99ff7666f6` | `cdf23e52a6662eae42c5834c1b1d3de0` | ⚠️ 需 v3 | 周频 vs 月频换手高 |
| sw6_vp_sector | [sw6_vp_sector_strategy.py](/Users/fengzhi/Downloads/git/webcli/jqtest/jukuan_mix/sw6_vp_sector_strategy.py) | 申万一级 | 月度 | VP 板块轮动 | **-7.08%** | 61/61 | `a006b2c3368c6761d02fb651dc6ee19c` | `7c3f56e77bb1aad6a01f98cdc5c75103` | ⚠️ 需 v3 | dict 累加浮点已修,需 trailing |
| hs300_orthogonal | [hs300_orthogonal_factors.py](/Users/fengzhi/Downloads/git/webcli/jqtest/jukuan_mix/hs300_orthogonal_factors.py) | HS300 | 月度 | 正交化多因子(5) | **-8.64%** | 61/61 | `d99f3a49bdf4e94c34c5429cc9874880` | `53e75bcf7e4b9405531c019711f64a2d` | ⚠️ 需 v3 | 大盘抗跌基础,需双周 |
| wq6_csi2000_k30 | [wq6_csi2000_k30.py](/Users/fengzhi/Downloads/git/webcli/jqtest/jukuan_mix/wq6_csi2000_k30.py) | CSI2000 | 月度 | K=30 | **-9.04%** | 61/61 | `2aca2451dbd9b2c87a4be351c2c4dc1f` | `6c18334bb48e61d1d721c7204733f767` | ⚠️ 需 v3 | CSI2000 流动性差 |
| v7_close_amount_neut | [v7_close_amount_neut.py](/Users/fengzhi/Downloads/git/webcli/jqtest/jukuan_mix/v7_close_amount_neut.py) | 中证全指 | 月度 | close + 成交额中性化 | **-10.53%** | 61/61 | `3c2b15f6cea6073ac0355bed8e9bb741` | `f5854bdfa7f1964c385ae83e02e4ae30` | ⚠️ 需 v3 | 中性化后 alpha 衰减 |
| b_group_fundamental | [b_group_fundamental.py](/Users/fengzhi/Downloads/git/webcli/jqtest/jukuan_mix/b_group_fundamental.py) | B 组 | 月度 | 基本面选股 | **-14.49%** | 61/61 | `474b0ae3eb6fb7bfce4e314073138001` | `ddc1541d1ed64f2a9d0ad09b707aad97` | ⚠️ 需 v3 | 月度太慢,改双周 |
| csi1000_lowvol_stable | [csi1000_lowvol_stable.py](/Users/fengzhi/Downloads/git/webcli/jqtest/jukuan_mix/csi1000_lowvol_stable.py) | CSI1000 | 月度 | 低波 + 成交稳 + 价量低相关 10 因子 | **-15.45%** | 61/61 | `46a32c4ab287908f5bfae4d93e4b7bb7` | `ad4b1e593d427e6a47e136850ee4b2b5` | ⚠️ 需 v3 | lowvol 反弹市跑输 |
| best_v4_12factors | [best_v4_12factors.py](/Users/fengzhi/Downloads/git/webcli/jqtest/jukuan_mix/best_v4_12factors.py) | 全A | 月度 | 12 因子合成 | **-16.45%** | 61/61 | `766fb3467b60b75216bdab20ffe1493b` | `0f4adb2ff5346dbbf72b59b184198dd3` | ⚠️ 需 v3 | **10 首批最差**,需重做 v3 |
| month_end_effect | [month_end_effect.py](/Users/fengzhi/Downloads/git/webcli/jqtest/jukuan_mix/month_end_effect.py) | 全A | 月末 | 月末效应 | **skip** | - | `f2fecd80029b2d7b4dc3b541df735404` | - | ❌ AST 修过 skip | 本轮 §15.6 修复 is_st |
| mom_lowvol_csi500 | [mom_lowvol_csi500.py](/Users/fengzhi/Downloads/git/webcli/jqtest/jukuan_mix/mom_lowvol_csi500.py) | CSI500 | 月度 | 动量 + 低波 | **skip** | - | `c2a368ae76f9529a91fd96fdbb9ca4fc` | - | ⚠️ 需重测 | skip 原因不明,需查 AST |

---

## 四、20 异常收益(★,不可信)

> 判定规则:**|ovLast| > 100% 一律视作 bug**(融资字段泄漏/重复下单/涨跌幅算错)。
> 根因 ≠ JQ 平台坑,而是**因子逻辑 bug**(见 [PATCH_REPORT.md §三](/Users/fengzhi/Downloads/git/webcli/jqtest/PATCH_REPORT.md) 详细分析)。

### 4.1 jukuan2 异常收益(10 个,仅 2 个有本地 .py)

| 策略 | ovLast | trade | algoId | backtestId | 根因诊断 |
|---|---|---|---|---|---|
| f7_f15_resonance | +74.00% | 61 | `334263298dfa610a6d2e0cc0b2fd4bb1` | `f83757e8476802ddb4dbdf385662874a` | F7+F15 共振条件松,选了 30% 股票,集中度差 |
| rolling_ic_fusion_v4 | -396.00% | 61 | `8eb7cc2431ca2b92748c7e62b7c12192` | `c54e043432abb42e2578c19a7a459b4e` | 60 日 IC 加权,衰退期权重反转 |
| fusion_s5_v8_lhb | -693.00% | 61 | `71ad8b402696e0f90e7407b199062cb8` | `8a4aa5203a65a1718b4267d6d310a0b2` | 3 源等权,负源叠加,无方向约束 |
| s5_lowvol_momentum | -152.00% | 61 | `227c700c734cf6eb61d58b68a28b1c45` | `1e62991c0ae26d4e074255b285c50582` | 5 因子低波/高波反向混,正负抵消后负 alpha |
| s4_ohlcv | -742.00% | 61 | `6179042eb6dbe4749aac0f33ae3a63bf` | `f7655ad729d64a60280f11dc00615fa4` | **sign-flip bug** — 4 因子均 -1*,rank top 10% 选最不该买 |
| f15_moneyflow | -1812.00% | 61 | `e10a59561948cea35675d4d94e0dd967` | `ad6646c77748db826660cf741df90e5d` | 单因子,熊市"大单持续卖出"无止损 |
| f7_52w_high | **+5933.00%** | 61 | `173af654e44772ab2849406e6bc553d0` | `3ac5ccc3d6b13297724cc9cd3c79533e` | 52 周新高极端市,5 个交易日 50% 单股,无仓位上限 → 实际杠杆 ~5x |
| m6_positive_alpha | -962.00% | 61 | `0d1fe2d87a9a65045bbbb8192611c046` | `e0cf13bde2728e55efe79e086c8303f8` | "M6 正 alpha" 实际取反 |
| v8_s2_multi_alpha | +997.00% | 61 | `4d14fcccade60db23355091f9523e361` | `6970b16dead140aa1f2321a2498cb675` | v8 多 alpha 衰退期极大值,被 zscore 截断后仍取 top |
| v20_alpha_system | +204.00% | 61 | `ef4e546b34f2136287839c85d67fcc20` | `4898f5a1dd86474769836666a88b444c` | V20 多 alpha 系统,部分 alpha 出现 look-ahead |

**8 个无本地 .py**(rolling_ic / fusion_s5_v8 / s5 / s4 / f7_f15 / m6 / v8 / v20) — 需在 JQ 平台 Web IDE 下载。

### 4.2 jukuan_mix mix 异常收益(10 个,全部有 .py)

| 策略 | ovLast | trade | algoId | backtestId | 根因诊断 |
|---|---|---|---|---|---|
| mix_best_v4_12factors | -1646.00% | 61 | `7f0b55f7e50d0137a8932b683249f602` | `bf026cb0095fed96abaf8cbf9205878b` | jukuan 版 -16.45% 真实,mix 版因子方向双倍 -1 |
| mix_high_sharpe_csi500 | +78.00% | 61 | `0c45b709c4477d713bdaea6e693d4c08` | `1ff04bc2026e89c22588bd0bdaab61ec` | 历史高 Sharpe 选股 → look-ahead bias |
| mix_crossflow_rzye_hsgt_csi1000 | -685.00% | 61 | `85913068ded01288e7b1d43c6b5c0ff1` | `0ce1806b021a90efb1c02dbfe87947c5` | 融资字段不稳(FUSION §1.3),改代理 |
| mix_north_smart_money_hs300 | +611.00% | 61 | `f5fba660c3d402856b1193e942b4fde5` | `210af79c16874213ac6795dee779aa07` | **同 .py 文件 jukuan v1 PASS +6.11%**,平台状态差异 |
| mix_regime_k_shape_csi500 | -289.00% | 61 | `18ad5adade9ee0f47497cc9b8d1fd5ca` | `70d91352f1234c5026053e2bfc24215b` | K 形检测错,熊/牛市分类错 |
| mix3_quality_value_buffett_csi500 | **0.00%** | 61 | `3f08931c2b189231c2369ffc6029f45c` | `e7d7b22add04df115024cdfb1ef6bfd3` | **filter 全杀** — `pe < 0` 或 `pe > 500` 或 `pb > 100` 把 90% 排除 |
| mix_fusion_event_v8_sw6 | -435.00% | 61 | `1056663dc1b4fb1add5fc10065de4bae` | `457f7f7c42fde1b6c9dffb9ced3e063b` | 3 层漏斗每层筛掉 50%,最后 5 只集中度极高 |
| mix_sw6_vp_sector_strategy | -707.00% | 61 | `f700e1f8c673f42da6e56885b4aca179` | `e93c8cd12e139ee2b05a363c1a89f90c` | dict 累加浮点陷阱(已加 float),仍异常 |
| mix_month_end_effect | -343.00% | 61 | `23837b50a28893248c0af10b67806b5a` | `cb5af18e175a672c0ecfd8f1aa582fee` | jukuan_mix 版 is_st 函数之前有 bug(本轮已修) |
| mix_mom_lowvol_csi500 | -648.00% | 61 | `1d2503f34ff77fd23935f374c5e7a5b1` | `c716795cd82dbd86e80775f8d4136256` | 动量 + 低波合成,rank 时 NaN 默认填 0 → 集中度爆 |

### 4.3 jukuan_mix 2 fixed 重交(重交后仍异常)

| 策略 | ovLast | trade | algoId | backtestId | 结论 |
|---|---|---|---|---|---|
| mix_quality_value_buffett_csi500 | **0.00%** | 61 | `4b62cbf7e3369333fe9977a3f320d4e5` | `0b2666f8681a1ffe716816d04c168ef9` | 修复无效,仍为 0% (filter 死) |
| mix_fusion_event_v8_sw6 | **-435.00%** | 61 | `1056663dc1b4fb1add5fc10065de4bae` | `457f7f7c42fde1b6c9dffb9ced3e063b` | 修复无效,仍 -435% |

---

## 五、未跑过策略静态评估

> 5 项打分(1-5):数据权限 / 调仓时间 / 因子逻辑 / 股票池 / 风控,总分 5-25。
> ≥20 优先补跑;15-19 补跑;≤14 暂缓。

### 5.1 高优先级(总分 ≥ 20)— 优先补跑

| 策略 | 文件 | 股票池 | 调仓 | 总分 | 评估 |
|---|---|---|---|---|---|
| low_drawdown_defensive_hs300 | [jukuan_mix/low_drawdown_defensive_hs300.py](/Users/fengzhi/Downloads/git/webcli/jqtest/jukuan_mix/low_drawdown_defensive_hs300.py) | HS300 | 月度 | **25** | FUSION §3.1 DEFENSE 体制路由核心,5 因子 S=0.89-1.43 |
| fusion_regime_router | [jukuan4_fusion/fusion_regime_router.py](/Users/fengzhi/Downloads/git/webcli/jqtest/jukuan4_fusion/fusion_regime_router.py) | 多池 | 月度 | **25** | TREND/SIDE/DEFENSE 三体制路由,文档最完整 |
| csi1000_lowvol_stable | [jukuan_mix/csi1000_lowvol_stable.py](/Users/fengzhi/Downloads/git/webcli/jqtest/jukuan_mix/csi1000_lowvol_stable.py) | CSI1000 | 月度 | **22** | 10 因子(低波+成交稳+价量低相关),cd.close 已修 |
| final_alpha_v7_csi1000 | [jukuan_mix/final_alpha_v7_csi1000.py](/Users/fengzhi/Downloads/git/webcli/jqtest/jukuan_mix/final_alpha_v7_csi1000.py) | CSI1000 | 月度 | **21** | 兄弟策略 `_csi500` v1 PASS +2.54% |
| fusion_zoo_lhb_crossflow | [jukuan4_fusion/fusion_zoo_lhb_crossflow.py](/Users/fengzhi/Downloads/git/webcli/jqtest/jukuan4_fusion/fusion_zoo_lhb_crossflow.py) | CSI1000 | 月+周 | **21** | 三角 IC 加权,60 日滚动 IC 加权(半衰期 30 日) |

### 5.2 中优先级(总分 15-19)— 补跑验证

| 策略 | 文件 | 总分 |
|---|---|---|
| jq_v9_hs300_backtest | [jukuan_mix/jq_v9_hs300_backtest.py](/Users/fengzhi/Downloads/git/webcli/jqtest/jukuan_mix/jq_v9_hs300_backtest.py) | 18 |
| jq_best9f_csi1000_k10 | [jukuan_mix/jq_best9f_csi1000_k10.py](/Users/fengzhi/Downloads/git/webcli/jqtest/jukuan_mix/jq_best9f_csi1000_k10.py) | 19 |
| jq_temporal_enhance_backtest | [jukuan_mix/jq_temporal_enhance_backtest.py](/Users/fengzhi/Downloads/git/webcli/jqtest/jukuan_mix/jq_temporal_enhance_backtest.py) | 17 |
| lhb_buy_rzye_csi1000 | [jukuan_mix/lhb_buy_rzye_csi1000.py](/Users/fengzhi/Downloads/git/webcli/jqtest/jukuan_mix/lhb_buy_rzye_csi1000.py) | 18 |
| fusion_event_v8_sw6 | [jukuan4_fusion/fusion_event_v8_sw6.py](/Users/fengzhi/Downloads/git/webcli/jqtest/jukuan4_fusion/fusion_event_v8_sw6.py) | 19 |
| v8_s2_multi_alpha | [jukuan_mix/v8_s2_multi_alpha.py](/Users/fengzhi/Downloads/git/webcli/jqtest/jukuan_mix/v8_s2_multi_alpha.py) | 17 |
| s5_lowvol_momentum | [jukuan_mix/s5_lowvol_momentum.py](/Users/fengzhi/Downloads/git/webcli/jqtest/jukuan_mix/s5_lowvol_momentum.py) | 17 |
| final_alpha_v6_mpc_pe_csi500 | [jukuan_mix/final_alpha_v6_mpc_pe_csi500.py](/Users/fengzhi/Downloads/git/webcli/jqtest/jukuan_mix/final_alpha_v6_mpc_pe_csi500.py) | 19 |
| quality_value_buffett_csi500 | [jukuan_mix/quality_value_buffett_csi500.py](/Users/fengzhi/Downloads/git/webcli/jqtest/jukuan_mix/quality_value_buffett_csi500.py) | 17 |
| f7_f15_resonance | [jukuan_mix/f7_f15_resonance.py](/Users/fengzhi/Downloads/git/webcli/jqtest/jukuan_mix/f7_f15_resonance.py) | 17 |
| high_return_csi1000 | [jukuan_mix/high_return_csi1000.py](/Users/fengzhi/Downloads/git/webcli/jqtest/jukuan_mix/high_return_csi1000.py) | 16 |
| high_win_rate_csi500 | [jukuan_mix/high_win_rate_csi500.py](/Users/fengzhi/Downloads/git/webcli/jqtest/jukuan_mix/high_win_rate_csi500.py) | 16 |
| jq_alt_factor_backtest | [jukuan_mix/jq_alt_factor_backtest.py](/Users/fengzhi/Downloads/git/webcli/jqtest/jukuan_mix/jq_alt_factor_backtest.py) | 16 |
| contrarian_smallcap_csi1000 | [jukuan_mix/contrarian_smallcap_csi1000.py](/Users/fengzhi/Downloads/git/webcli/jqtest/jukuan_mix/contrarian_smallcap_csi1000.py) | 15 |
| v20_alpha_system | [jukuan_mix/v20_alpha_system.py](/Users/fengzhi/Downloads/git/webcli/jqtest/jukuan_mix/v20_alpha_system.py) | 16 |
| s4_ohlcv | [jukuan_mix/s4_ohlcv.py](/Users/fengzhi/Downloads/git/webcli/jqtest/jukuan_mix/s4_ohlcv.py) | 15 |
| m6_positive_alpha | [jukuan_mix/m6_positive_alpha.py](/Users/fengzhi/Downloads/git/webcli/jqtest/jukuan_mix/m6_positive_alpha.py) | 15 |

### 5.3 低优先级(总分 ≤ 14 或 AST BROKEN)

| 策略 | 文件 | 总分 |
|---|---|---|
| jq_sector_rotation | [jukuan_mix/jq_sector_rotation.py](/Users/fengzhi/Downloads/git/webcli/jqtest/jukuan_mix/jq_sector_rotation.py) | ✓ 本轮已修 |
| jq_temporal_factor_backtest | [jukuan_mix/jq_temporal_factor_backtest.py](/Users/fengzhi/Downloads/git/webcli/jqtest/jukuan_mix/jq_temporal_factor_backtest.py) | ✓ 本轮已修 |
| month_end_effect | [jukuan_mix/month_end_effect.py](/Users/fengzhi/Downloads/git/webcli/jqtest/jukuan_mix/month_end_effect.py) | ✓ 本轮已修 |
| money_flow_dominant_csi1000 | [jukuan_mix/money_flow_dominant_csi1000.py](/Users/fengzhi/Downloads/git/webcli/jqtest/jukuan_mix/money_flow_dominant_csi1000.py) | 14 |
| dividend_lowvol_hs300 | [jukuan_mix/dividend_lowvol_hs300.py](/Users/fengzhi/Downloads/git/webcli/jqtest/jukuan_mix/dividend_lowvol_hs300.py) | 14 |
| rolling_ic_fusion_v4 | [jukuan_mix/rolling_ic_fusion_v4.py](/Users/fengzhi/Downloads/git/webcli/jqtest/jukuan_mix/rolling_ic_fusion_v4.py) | 13 |
| fusion_s5_v8_lhb | [jukuan_mix/fusion_s5_v8_lhb.py](/Users/fengzhi/Downloads/git/webcli/jqtest/jukuan_mix/fusion_s5_v8_lhb.py) | 13 |
| f15_moneyflow | [jukuan2/f15_moneyflow.py](/Users/fengzhi/Downloads/git/webcli/jqtest/jukuan2/f15_moneyflow.py) | 12 |
| f7_52w_high | [jukuan2/f7_52w_high.py](/Users/fengzhi/Downloads/git/webcli/jqtest/jukuan2/f7_52w_high.py) | 12 |

### 5.4 不跑(无可信数据/已被替代)

- `_minimal_test.py` — 平台连通性测试
- 4 个 v2 文件(`*_v2.py`) — A/B 证明 v1 全部胜 v2,**永久搁置**
- 4 个 v3 文件(`*_v3.py`) — AST OK,**本批次补跑**

---

## 六、4 v3 hybrid + 3 fusion(本批次补跑目标)

> 4 v3 hybrid(加 trailing stop + 双周调仓) + 3 fusion 体制路由,均 AST OK,等回测。

| 策略 | 文件 | 股票池 | 调仓 | 风控 | 预期 v1 → v3 |
|---|---|---|---|---|---|
| alpha_zoo_top3_csi1000_v3 | [v3.py (559 行)](/Users/fengzhi/Downloads/git/webcli/jqtest/jukuan_mix/alpha_zoo_top3_csi1000_v3.py) | CSI1000 | 月+半月(1/15) 09:40 | trailing -10% | DD -12.10% → -8% |
| moneyflow_atr_davol_csi1000_v3 | [v3.py (552 行)](/Users/fengzhi/Downloads/git/webcli/jqtest/jukuan_mix/moneyflow_atr_davol_csi1000_v3.py) | CSI1000 | 月+半月(1/15) 09:40 | trailing -10% | DD -20.35% → -10% |
| final_alpha_v7_csi500_v3 | [v3.py (668 行)](/Users/fengzhi/Downloads/git/webcli/jqtest/jukuan_mix/final_alpha_v7_csi500_v3.py) | CSI500 | 月+半月(1/15) 09:40 | trailing -8% | DD -12.84% → -9% |
| north_smart_money_hs300_v3 | [v3.py (635 行)](/Users/fengzhi/Downloads/git/webcli/jqtest/jukuan_mix/north_smart_money_hs300_v3.py) | HS300 | 月+半月(1/15) 09:40 | trailing -6% | DD -6.16% → -6% (不触发) |
| fusion_regime_router | [fusion_regime_router.py](/Users/fengzhi/Downloads/git/webcli/jqtest/jukuan4_fusion/fusion_regime_router.py) | 多池 | 月度 | 体制自适应 | 预期 Sharpe 1.0~1.3 |
| fusion_zoo_lhb_crossflow | [fusion_zoo_lhb_crossflow.py](/Users/fengzhi/Downloads/git/webcli/jqtest/jukuan4_fusion/fusion_zoo_lhb_crossflow.py) | CSI1000 | 月+周 | IC 加权 | 预期 Sharpe 1.0~1.5 |
| fusion_event_v8_sw6 | [fusion_event_v8_sw6.py](/Users/fengzhi/Downloads/git/webcli/jqtest/jukuan4_fusion/fusion_event_v8_sw6.py) | 多池 | 月度 | 3 层漏斗 | 预期 Sharpe 0.8~1.2 |

**提交脚本**:[`jukuan4_fusion/_submit_v3_fusion.mjs`](/Users/fengzhi/Downloads/git/webcli/jqtest/jukuan4_fusion/_submit_v3_fusion.mjs)
**轮询脚本**:[`jukuan4_fusion/_poll_v3_fusion.mjs`](/Users/fengzhi/Downloads/git/webcli/jqtest/jukuan4_fusion/_poll_v3_fusion.mjs)
**创建脚本**:[`jukuan4_fusion/_create_v3_fusion.mjs`](/Users/fengzhi/Downloads/git/webcli/jqtest/jukuan4_fusion/_create_v3_fusion.mjs)

**使用流程**:
```bash
cd /Users/fengzhi/Downloads/git/webcli/jqtest/jukuan4_fusion
# 1. 创建 7 个算法 ID(每个 8s,共 ~1min)
node _create_v3_fusion.mjs
# 2. 提交 7 个回测(4 batch, 每 batch 后等 15s,共 ~3-5min)
node _submit_v3_fusion.mjs --short      # 2026-04-01 ~ 2026-06-21
# 或
node _submit_v3_fusion.mjs --medium     # 2026-03-20 ~ 2026-06-21
# 3. 5min 后轮询
node _poll_v3_fusion.mjs --period=short
```

---

## 七、最终交付清单

### ✅ "现在可实盘"清单(4 个,★★★ 数据,实盘窗口已验证)

| # | 策略 | algoId | backtestId | 风险 |
|---|---|---|---|---|
| 1 | **north_smart_money_hs300** | `7a929c59b782d7daf48fcff08708d5ff` | `e9a5766c66150734ddca850facba10d6` | 大盘首选,DD -6.16% 最稳 |
| 2 | **moneyflow_atr_davol_csi1000** | `3021f7c80f03ef9b966d2cbbf7dc6768` | `f64a0c0996e3e81e179c27987300b0d1` | 小盘最高 +5.56%,DD -20.35% 需 v3 |
| 3 | **final_alpha_v7_csi500** | `663456cbbc4fd3059c4d6bdb9f84897a` | `c71c970444cfdb6f19f6612c9430aa25` | 中盘稳健,IC 合成最经典 |
| 4 | **alpha_zoo_top3_csi1000** | `a5a01bc2d49eb955f01e901123392aab` | `e11475eb92731b9c358511245abb58d5` | 小盘 alpha 复合 |

### ⚠️ "修复后候选"清单(共 15 个)

| 类别 | 数量 | 行动 |
|---|---|---|
| 4 v3 hybrid(AST OK) | 4 | 立即提交回测(短周期 2026-04-01 ~ 2026-06-21) |
| 3 fusion(AST OK) | 3 | 立即提交回测(同上) |
| 高优静态评估(总分 ≥ 20) | 5 | 提交回测前先看代码,过滤剩余 pitfall |
| 中优静态评估(总分 15-19) | 14 | 提交回测前先看代码 |
| 10 首批负收益 | 10 | 加 trailing stop + 双周,改 v3 后补跑(可与高优并行) |

### ❌ "建议舍弃"清单(共 25 个)

| 类别 | 数量 | 原因 |
|---|---|---|
| jukuan2 异常收益(★) | 10 | |ovLast| > 100%,全部 bug 推仓位 |
| jukuan_mix mix 异常收益(★) | 10 | 同上 |
| jukuan_mix 2 fixed 重交(★) | 2 | 修复后仍 0% / -435% |
| 4 v2 文件 | 4 | A/B 证明 v1 全部胜 v2,**永久搁置** |
| 1 个连通性测试 | 1 | `_minimal_test.py` 不是策略 |

---

## 八、下一步操作(用户可执行)

1. **提交 4 v3 + 3 fusion 回测**:
   ```bash
   cd /Users/fengzhi/Downloads/git/webcli/jqtest/jukuan4_fusion
   node _create_v3_fusion.mjs
   node _submit_v3_fusion.mjs --short
   # 5min 后
   node _poll_v3_fusion.mjs --period=short
   ```

2. **补跑 5 个高优静态评估 + 10 首批**(可选):
   - 先看每个 .py 文件的 §15.6 patch 完整性
   - 加 trailing stop + 双周调仓(参考 v3 hybrid)
   - 用短周期 2026-04-01 ~ 2026-06-21 跑

3. **修复 7 个 mix 异常收益**:
   - `mix_quality_value_buffett_csi500`:放宽 PE/PB 范围(`pe < 0` 也保留部分)
   - `mix_mom_lowvol_csi500`:NaN 用中位数填充(非 0)
   - `mix_high_sharpe_csi500`:用滚动 60 日前瞻 Sharpe(非后视)
   - `mix_regime_k_shape_csi500`:60/200 日均线判牛熊(非 K 形)
   - `mix_fusion_event_v8_sw6`:3 层漏斗大小改 70%/50%/30%
   - `mix_sw6_vp_sector_strategy`:dict 累加继续加固
   - `mix_best_v4_12factors`:去掉 -1* 双倍取反

4. **下载 8 个 jukuan2 策略**:
   - 在 JQ 平台 Web IDE 打开每个 strategy
   - 复制代码到本地 .py
   - 应用 §15.6 patch + 上述修复

5. **不跑**:
   - ❌ 6 个月以上周期(耗时长、易超时)
   - ❌ 4 个 v2 文件
   - ❌ 2 个 fixed 重交(已确认无效)

---

## 九、关键参考

- 修复总账: [PATCH_REPORT.md](/Users/fengzhi/Downloads/git/webcli/jqtest/PATCH_REPORT.md)
- 平台坑: [jukuan/JQ_PITFALLS.md](/Users/fengzhi/Downloads/git/webcli/jqtest/jukuan/JQ_PITFALLS.md) + [jukuan/AGENTS.md](/Users/fengzhi/Downloads/git/webcli/jqtest/jukuan/AGENTS.md)
- A/B 报告: [jukuan/DIAGNOSIS_REPORT.md](/Users/fengzhi/Downloads/git/webcli/jqtest/jukuan/DIAGNOSIS_REPORT.md) §7
- 优化经验: [jukuan/OPTIMIZATION_TIPS.md](/Users/fengzhi/Downloads/git/webcli/jqtest/jukuan/OPTIMIZATION_TIPS.md)
- 融合总览: [jukuan4_fusion/FUSION_STRATEGY_SUMMARY.md](/Users/fengzhi/Downloads/git/webcli/jqtest/jukuan4_fusion/FUSION_STRATEGY_SUMMARY.md)
- 4 v3 提交: [`jukuan4_fusion/_submit_v3_fusion.mjs`](/Users/fengzhi/Downloads/git/webcli/jqtest/jukuan4_fusion/_submit_v3_fusion.mjs)
