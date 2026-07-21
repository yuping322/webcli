# RSRS择时ETF策略

## 来源
基于聚宽社区 #67 策略"RSRS择时改进-【成交量加权-钝化-右偏】"(作者: uuyue)

## 策略逻辑
1. 计算HS300指数的RSRS指标 (WLS右偏变体, N=18, M=200)
2. RSRS > 0.85 → 全仓买入510300.XSHG
3. RSRS < -0.85 → 空仓
4. 14:00执行, 每日判断

## 部署步骤
1. 登录 joinquant.com
2. 新建策略 → 复制粘贴 strategy.py 内容
3. 将 `_utils/rsrs_lib.py` 内容复制到同一策略目录 (或创建一个新文件)
4. 修改回测参数:
   - 起始日期: 2024-01-01 (样本外)
   - 结束日期: 最近交易日
   - 初始资金: 100万
5. 点击"运行回测"

## RSRS变体参数
- `vol_rsrs_right`: WLS+右偏 (默认, #67推荐)
- `vol_rsrs`: WLS无偏
- `vol_rsrs_right_dun`: WLS+钝化+右偏
- `vol_rsrs_dun`: WLS+钝化无偏
- `standard`: 标准RSRS

## 风险提示
- 该策略在单边牛市中表现好, 震荡市中信号频繁
- RSRS正确用法是市场择时(非选股因子) — 已在analysis_v2验证
- ETF交易费用低, 滑点影响小(盈亏平衡约25bps)
