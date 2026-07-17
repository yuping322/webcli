# 聚宽回测状态报告 (2026-07-03 09:37 CST)

## 现状
- **已完成**: 32 个版本
- **等待提交(JQ 50001 限制)**: 56 个版本

## 已完成的优质策略
| ✅ | b_group_fundamental | vstrategy | +11.31% | 0.39 | 19.57% |
| ⚪ | alpha_zoo_top3_csi1000 | vstrategy | +0.00% | -0.82 | 47.67% |
| ⚪ | alpha_zoo_top3_csi1000 | vv3 | +0.00% | -0.76 | 44.83% |
| ⚪ | best_v4_12factors | vstrategy | +0.00% | -0.32 | 36.99% |
| ⚪ | contrarian_smallcap_csi1000 | vstrategy | +0.00% | -0.63 | 44.46% |
| ⚪ | crossflow_rzye_hsgt_csi1000 | vstrategy | +0.00% | -0.49 | 34.85% |
| ⚪ | csi1000_lowvol_stable | vstrategy | +0.00% | 0.31 | 23.58% |
| ⚪ | dividend_lowvol_hs300 | vstrategy | +0.00% | 0.13 | 10.02% |
| ⚪ | f15_moneyflow | vstrategy | +0.00% | -3.17 | 87.05% |
| ⚪ | f7_52w_high | vstrategy | +0.00% | -1.18 | 28.20% |
| ⚪ | f7_f15_resonance | vstrategy | +0.00% | -0.27 | 9.07% |
| ⚪ | final_alpha_v6_mpc_pe_csi500 | vstrategy | +0.00% | -0.60 | 31.47% |
| ⚪ | final_alpha_v7_csi1000 | vstrategy | +0.00% | -1.03 | 48.31% |
| ⚪ | final_alpha_v7_csi500 | vstrategy | +0.00% | -0.25 | 25.79% |
| ⚪ | final_alpha_v7_csi500 | vv2 | +0.00% | -2.01 | 9.95% |
| ⚪ | final_alpha_v7_csi500 | vv3 | +0.00% | -0.83 | 22.68% |
| ⚪ | fusion_event_v8_sw6 | vstrategy | +0.00% | 0.34 | 49.82% |
| ⚪ | fusion_regime_router | vstrategy | +0.00% | 0.00 | 0.00% |
| ⚪ | fusion_v4_winners | vstrategy | +0.00% | -0.13 | 50.17% |
| ⚪ | fusion_zoo_lhb_crossflow | vstrategy | +0.00% | 0.00 | 0.00% |
| ⚪ | high_return_csi1000 | vstrategy | +0.00% | -1.10 | 56.11% |
| ⚪ | high_sharpe_csi500 | vstrategy | +0.00% | -0.29 | 31.66% |
| ⚪ | high_win_rate_csi500 | vstrategy | +0.00% | -0.39 | 29.01% |
| ⚪ | hs300_orthogonal_factors | vstrategy | +0.00% | 0.00 | 0.00% |
| ⚪ | jq_alt_factor_backtest | vstrategy | +0.00% | 0.00 | 0.00% |
| ⚪ | jq_best9f_csi1000_k10 | vstrategy | +0.00% | 0.00 | 0.00% |
| ⚪ | jq_sector_rotation | vstrategy | +0.00% | -1.39 | 93.51% |
| ⚪ | north_smart_money_hs300 | vstrategy | +0.00% | -0.25 | 28.07% |
| ⚪ | quantgpt_best_v1_csi1000 | vstrategy | +0.00% | -0.92 | 47.13% |
| ⚪ | quantgpt_v3_real_hs300 | vstrategy | +0.00% | 0.34 | 21.20% |
| ⚪ | rolling_ic_fusion_v4 | vstrategy | +0.00% | -1.49 | 23.49% |
| ⚪ | crossflow_rzye_hsgt_csi1000 | vv3 | -5.33% | -0.49 | 34.85% |

## 50001 限流分析

**原因**: JQ 免费账号每日有 ~50 次回测提交限制。我们已成功提交 32 个回测（加上部分重试提交共 51 次 API 成功调用），达到日限额。

**解决方案**:
1. **等待次日重置**: JQ 的日限额可能在北京时间 00:00 重置。到明早再跑 `run_sequential.mjs`
2. **分批提交**: 每天只跑一批（~40 个），连续 2 天跑完
3. **升级付费账号**: 如果急需全部结果

## 待提交列表 (56)
```
  f15_moneyflow__v3
  f7_52w_high__v3
  f7_f15_resonance__v3
  fusion_event_v8_sw6__v3
  fusion_s5_v8_lhb__strategy
  fusion_s5_v8_lhb__v3
  high_sharpe_csi500__v3
  jq_temporal_enhance_backtest__strategy
  jq_temporal_factor_backtest__strategy
  jq_v9_hs300_backtest__strategy
  lhb_buy_rzye_csi1000__strategy
  low_drawdown_defensive_hs300__strategy
  m6_positive_alpha__strategy
  m6_positive_alpha__v3
  mom_lowvol_csi500__strategy
  mom_lowvol_csi500__v3
  money_flow_dominant_csi1000__strategy
  moneyflow_atr_davol_csi1000__strategy
  moneyflow_atr_davol_csi1000__v2
  moneyflow_atr_davol_csi1000__v3
  month_end_effect__strategy
  north_smart_money_hs300__v3
  pure_52w_high_csi500__strategy
  pure_momentum_csi500__strategy
  pure_moneyflow_csi500__strategy
  pure_reversal_csi1000__strategy
  quality_value_buffett_csi500__strategy
  quality_value_buffett_csi500__v3
  quantgpt_best_v1_hs300__strategy
  quantgpt_v2_real_csi1000__strategy
  quantgpt_v2_real_hs300__strategy
  quantgpt_v3_real_csi1000__strategy
  regime_k_shape_csi500__strategy
  regime_k_shape_csi500__v3
  rolling_ic_fusion_v4__v3
  s4_ohlcv__strategy
  s4_ohlcv__v3
  s5_lowvol_momentum__strategy
  s5_lowvol_momentum__v3
  sw6_vp_sector_strategy__strategy
  sw6_vp_sector_strategy__v3
  v20_alpha_system__strategy
  v20_alpha_system__v3
  v7_close_amount_neut__strategy
  v8_s2_multi_alpha__strategy
  v8_s2_multi_alpha__v3
  quantgpt_v9_alpha_csi1000__strategy
  wq6_csi2000_k30__strategy
  wq_three_factors__strategy
  quantgpt_v7_alpha_csi1000__strategy
  quantgpt_v4_alpha_csi1000__strategy
  quantgpt_v5_alpha_csi1000__strategy
  quantgpt_v6_alpha_csi1000__strategy
  quantgpt_v8_alpha_hs300__strategy
  quantgpt_v12_ultimate_csi1000__strategy
  quantgpt_v13_prime_csi1000__strategy
```
