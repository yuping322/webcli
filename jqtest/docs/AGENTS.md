# AGENTS.md — `/Users/fengzhi/Downloads/git/webcli/jqtest/jukuan`

本目录是 **JoinQuant（聚宽）平台策略回测** 的 Python 策略代码集合。涉及 JQ 平台 RPC 客户端、JQ SDK 怪癖、以及多策略批量回测/轮询的 Node 脚本。

## ⚠️ 必读 — JQ 平台高频踩坑

完整案例、修复 diff 见同目录 `JQ_PITFALLS.md`。**改任何策略前先扫一遍**，下面是最致命的几条：

1. **`get_current_data()` 不带参 = 仅持仓股票**。对未持仓股票返回空 `_CurrentData`，`.last_price=None`。要做 1000 池过滤直接 `cd = data[s]`（拿到默认空对象，属性都是 None/False），价格走 `attribute_history(s, 1, "1d", "close")`。

2. **`get_extras("is_st"/"paused", 1000-stocks, df=True)` 会返回空 DataFrame**。批量 stock 数超 ~300 时 JQ 平台截断。每只股票单独判：用 `cd = get_current_data()[s]; cd.is_st / cd.paused`（默认空对象属性 = False）。

3. **`get_current_data()[s].close` 不存在**。只能用 `.last_price`（或 `getattr(info, "last_price", None)`）。

4. **不要对未持仓股票遍历访问 `ctx.portfolio.positions.get(s)`**。每访问一只就触发 `WARNING Security(code=...) 在 positions 中不存在`，1000 只 → 日志缓冲区爆炸 → rebalance 当日 14:50 之前的所有日志被裁掉 → 调仓函数永远没机会跑完。**替代**：用 `cd.is_st / cd.paused / cd.high_limit / cd.low_limit` 拿元数据，价格走 `attribute_history`。

5. **调仓时间用 `run_monthly(monthday=1, time="09:40")` 或 `time="open"`**。**不要用 `run_daily(..., time="14:50")`**——14:50 之后 `get_extras` / 部分 data API 在 JQ 平台受限，会返回空。

6. **`attribute_history(..., panel=True)` 已弃用**。新版 pandas 报错，全部改成 per-stock 调用：
   ```python
   for s in stocks:
       hist = attribute_history(s, n, "1d", ["close", "volume"], skip_paused=True)
   ```

7. **`order_target_value` 会被非 100 整数倍订单拒绝**。自己写 helper：
   ```python
   shares = int(target_value / price / 100) * 100
   if shares >= 100:
       order(stock, shares)
   ```

8. **`INDEX_SYMBOL` 易错**：
   - CSI1000 = `000852.XSHG`
   - CSI500 = `000905.XSHG`
   - HS300 = `000300.XSHG`
   - **不要用 `000699.XSHG`**——那是科创板 50 (200 只全是 688xx)。

9. **688 股票需要"保护限价"**。两种选择：
   - 直接过滤：`if str(s).startswith("688"): continue`
   - 或用限价单：`order(stock, shares, limit_price=cd.high_limit*0.99)`

10. **dict 累加陷阱**（SW6 VP 案例）：在 JQ 的 Jit 环境里，`sum(dict.values())` 或者 `weights[k] += dict[k]` 这种引用未即时 `float()` 化时会上抛运行时异常。**强制 `total_w += float(v)`，所有写入 weights 的值都用 `float()` 包一层**。

11. **`sec_info.loc[s, ...]` 在 filter 循环里必爆**（round-2 发现）：`get_all_securities(["stock"], date=...)` + `sec_info.loc[s, "start_date"]` 对几乎每只股票抛 KeyError/TypeError，被外层 try/except 吞掉，filter 全过滤。**不要在 filter 里用 sec_info.loc**，次新股过滤靠 `attribute_history` 数据长度自然剔除。

12. **`cd.get(s)` ≠ `cd[s]`**（round-2 发现）：
    - `cd[s]` 返回**空 `_CurrentObj`**（属性 None/False，不抛 KeyError）→ 适合 filter / 状态检查
    - `cd.get(s)` 返回 **`None`**（标准 dict 默认方法）→ 适合"如果不存在就跳过"模式
    - **下单取价不能用 `cd.get(s).last_price`**，因为新买入的股票还没持仓，`cd.get(s)` → None → 永远不下单。`_safe_order_value` 必须用 `attribute_history(s, 1, "1d", "close")` 兜底。

## 项目工作流

- 策略代码：`*.py`
- 算法 ID（algorithmId）映射：`.algorithm_ids.json`
- 提交回测：`node submit_*.mjs`（间隔 ≥10s，并发 ≤2）
- 轮询结果：`node poll_*.mjs`
- 取运行日志：`node fetch_*_log.mjs`（getLog API）

## 环境

- 代理：`http://127.0.0.1:7897`（自动注入）
- Node API 客户端：`../../node_api/examples/joinquant_strategy/request/`
  - `ensure-session.js`（cookie auth）
  - `joinquant-strategy-client.js`（`runBacktest` / `getBacktestResult` / `getLog`）
- JQ 限制：2 个并行回测，提交间隔 10-15s

## ⚠️ 诊断 / 优化类任务的强制前置步骤

13. **跑任何 "优化" / "诊断" / "提收益" 任务前, 必须先复测 v1 基线**。
    - 用户报告的"策略收益 X%"不能直接当成 v1 baseline。
    - 用同样的 `algorithmId` + 同样的 `startTime` / `endTime` / `capital` 重跑一次 v1, 拿到真实 baseline 再做 A/B。
    - **本次教训**: 4 个策略用户报告的 v1 收益 (-16.45% / -15.45% / -1.78% / -8.64%) 在同代码 + 同期间重跑后, 实测全部为正 (+2.10% / +5.56% / +2.54% / +6.11%)。差 18%+。**没有这步, 整个 v2 "优化" 都是假命题**。

14. **A/B 测试中 v1 vs v2 收益下降时, 优先诚实记录, 不要硬上 v2**。
    - 风险 (maxDD) 改善但收益也下降, 大多数场景应该保留 v1。
    - "为了让优化看起来有效" 而强行推荐 v2 是 anti-pattern。
    - **本次教训**: alpha_zoo / final_alpha / moneyflow v2 全部比 v1 收益低, maxDD 改善在大多数场景也不明显。**最终推荐: 全部保留 v1**, 只在 moneyflow 上因 maxDD 改善 -5.36% 而标注 "保守风险偏好可换 v2"。
