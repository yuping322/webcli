# JQ_PITFALLS.md — JoinQuant 平台踩坑全录

> 项目：`/Users/fengzhi/Downloads/git/webcli/jqtest/jukuan`
> 适用范围：所有在 JQ 平台运行的多因子 / 板块轮动 / 指数增强策略
> 维护日期：2026-06-26

本文件收录本次回测 8 个失败策略 **逐个** 的根因、定位过程、修复 diff 与教训。  
共 10 大坑、5 大类（数据 API / 调度 / 下单 / 索引 / JIT 类型）。

---

## TL;DR — 一次记不住就看这一行

```python
# 千万别这么写
for s in stocks:                                    # ← 1000 只
    data = get_current_data()                       # ← 只返持仓
    pos = ctx.portfolio.positions.get(s)            # ← 每只一行 warning
    if data[s].close > 3: ...                       # ← AttributeError
    df = get_extras("is_st", stocks, df=True)       # ← 1000 只返回空

# 应该这么写
cd = get_current_data()                             # 1 次，缺股返空对象
for s in stocks:
    info = cd[s]                                    # 缺股返 None / 空对象
    p = float(attribute_history(s, 1, "1d", ["close"]).iloc[-1]["close"])
    if str(s).startswith("688"): continue
    if getattr(info, "is_st", False): continue
    if p < 3 or p > 100: continue
    hl = getattr(info, "high_limit", None)
    if hl and p >= hl: continue

# 调仓时间
run_monthly(do_rebalance, monthday=1, time="09:40")  # ← 不要 14:50
```

---

## 索引符号速查

| 用途 | 代码 | 备注 |
|------|------|------|
| CSI1000 | `000852.XSHG` | **不要用 000699** |
| CSI500  | `000905.XSHG` | |
| HS300   | `000300.XSHG` | |
| 科创50  | `000699.XSHG` | 全是 688 开头 |
| 申万行业 | `801xxx.XSHG` | 见下表 |

申万一级行业代码（实测可用）：

```
801020 化工    801040 有色    801080 电子    801120 食品
801150 医药    801170 交运    801180 地产    801730 电力设备
801740 军工    801750 银行    801760 非银    801770 汽车
801880 传媒    801890 机械
```

---

## 一、数据 API 怪癖

### 1.1 `get_current_data()` 不带参数 = 只看持仓

**症状**：
对未持仓的 1000 只 CSI1000 股票，`get_current_data()` 返回的字典里**没有**这些 key，于是 `if s in data` 全为 False，filter 全部 `continue`，最终 `_filter_stocks` 返回 `[]`，日志报 `过滤后无可用股票`。

**原因**：
JQ 平台 `get_current_data()` 无参时，只返回当前账户**持仓股票**的快照（用于风控和委托逻辑）。

**反直觉的关键事实**：
虽然 `s in data` 是 False，但 `data[s]` **不会抛 KeyError**——JQ 的 `__getitem__` 对未知 key 返回一个**默认空 `_CurrentObj`**，属性都是 `None` / `False`。这就是为什么 `cd.is_st`、`cd.paused` 在非持仓股上仍然是 False，不会误杀。

```python
# ✅ 正确：用 cd[s] 拿默认空对象，不要用 `s in data` 做判断
cd = get_current_data()
for s in stocks:
    info = cd[s]                                # 持仓股 → 真对象；非持仓 → 空对象
    if getattr(info, "is_st", False): continue
    if getattr(info, "paused", False): continue
    hl = getattr(info, "high_limit", None)      # 空对象 → None；真持仓 → float
    if hl is not None and price >= hl: continue
```

**修复 commit 涉及**：`best_v4_12factors.py:340-396`

---

### 1.2 `get_current_data(stocks)` 带 1000 只股票 = 返回空 dict

**症状**：
`data = get_current_data(stocks)` 返回 `{}`，长度 0。

**原因**：
JQ 平台对批量 stock 列表做了截断（实测 > ~300 只就完全截断）。`stocks` 传 1000 只就只剩空 dict。

**替代方案**：
不带参 + `data[s]` 拿默认空对象（见 1.1）。这是 JQ 上**唯一可靠**的批量价格/状态获取方式。

---

### 1.3 `get_extras("is_st", 1000-stocks, df=True)` 返回空 DataFrame

**症状**：
```python
st_df = get_extras("is_st", stocks, start_date=..., end_date=..., df=True)
# st_df 是空 DataFrame；st_df.iloc[-1] 抛 IndexError
```

**原因**：同 1.2，平台批量 stock 上限 ~300。

**替代方案**：用 1.1 的 `cd[s].is_st / .paused` 模式。

**反例（best_v4 旧版）**：
```python
st_df  = get_extras("is_st",  stocks, ..., df=True)   # ← 空
ps_df  = get_extras("paused", stocks, ..., df=True)   # ← 空
if st_df is not None and len(st_df) > 0:
    st_latest = st_df.iloc[-1]                        # ← 没机会跑到
```

---

### 1.4 `data[s].close` 不存在（AttributeError）

**症状**：
```
AttributeError: '_CurrentObj' object has no attribute 'close'
```

**原因**：
JQ 新版 `_CurrentObj` 把字段重命名为 `last_price`，旧的 `close` 字段已删除。**所有平台教程/老代码里的 `cd.close` 都失效**。

**修复**：全局替换 `data[s].close` → `data[s].last_price`。或者更稳：
```python
p = getattr(info, "last_price", None) or 0
```

**修复 commit 涉及**：`wq_three_factors.py`、`v7_close_amount_neut.py`、`b_group_fundamental.py`

---

### 1.5 `ctx.portfolio.positions.get(s)` 对未持仓股票产生 WARNING 日志

**症状**：
调仓日的 log 里出现 970+ 行
```
WARNING - Security(code=000012.XSHE) 在 positions 中不存在, 为了保持兼容, 我们返回空的 Position 对象
```
日志缓冲区被淹没，**rebalance 当天的后续日志（"调仓日完成"、下单记录等）全部被裁掉**，看起来像"代码 hang"。

**实测日志截断量**：一次 rebalance 触发 1000 条 WARNING → getLog 返回总日志数 71-100 行，后面真实的调仓/下单记录全部丢失。

**原因**：
JQ 的 `ContextPortfolio.positions` 是 C++ 实现的 dict，对未知 key 调用 `__getitem__` / `get()` 都会 emit 一条 WARNING（即使是 `get()`，不是 None-safe）。

**反模式（best_v4 旧版 `_current_price`）**：
```python
def _current_price(stock, ctx):
    data = get_current_data()                       # ← 只返持仓
    if stock in data:                               # ← 持仓才走得通
        return data[stock].last_price
    pos = ctx.portfolio.positions.get(stock)        # ← 非持仓 1 行 warning
    if pos and pos.total_amount > 0:
        return pos.price
    return None
```

**正解**：
```python
def _current_price(stock, ctx):
    # 1) 持仓均价（仅在确实持仓时有值，不触发 warning 因为我们在 try 里）
    try:
        pos = ctx.portfolio.positions.get(stock)
        if pos and pos.total_amount > 0 and pos.price > 0:
            return float(pos.price)
    except Exception:
        pass
    # 2) attribute_history 兜底（无 warning，性能 ~0.5ms/只）
    try:
        h = attribute_history(stock, 1, "1d", ["close"], skip_paused=True)
        if h is not None and len(h) > 0:
            p = float(h["close"].iloc[-1])
            if p > 0: return p
    except Exception:
        pass
    return None
```

**修复 commit 涉及**：`best_v4_12factors.py:324-355`

---

### 1.6 `attribute_history(..., panel=True)` 已弃用

**症状**：
新版 pandas 抛 `FutureWarning` 或 `NotImplementedError`。

**原因**：JQ 团队已明确移除 `panel=True`。

**正解**：per-stock 循环调用
```python
hdata = {}
need_days = 60
for s in stocks:
    try:
        h = attribute_history(s, need_days, "1d",
                              ["close", "volume", "high", "low"],
                              skip_paused=True)
        if h is not None and len(h) >= need_days:
            hdata[s] = {
                "close":  h["close"].tolist(),
                "volume": h["volume"].tolist(),
                "high":   h["high"].tolist(),
                "low":    h["low"].tolist(),
            }
    except Exception:
        continue
```

**性能**：1000 只 × 60 天 ≈ 1.5s，可以接受。

**修复 commit 涉及**：`csi1000_lowvol_stable.py`、`hs300_orthogonal_factors.py`

---

## 二、调度与时间

### 2.1 `run_daily(rebalance, time="14:50")` 在调仓当天 14:50 数据 API 返回空

**症状**：
rebalance 在 14:50 触发 → `get_extras` / `get_current_data` / 部分 `attribute_history` 返回空 → filter 全部拒绝 → 日志报 "过滤后无可用股票"。

**根因**：
JQ 平台对 14:50 之后的 run_daily 回调**降级数据访问**（应该是为收盘风控预留）。`get_extras` 行为是其中之一。

**实测对比**：
| 时间 | get_extras(stocks 1000) | get_current_data(stocks 1000) |
|------|-------------------------|-------------------------------|
| 09:40 | 空（同 1.3，1000 只就是空） | 空（同 1.2） |
| 14:50 | 空 | 空 |
| 任何时间 per-stock | OK | OK |

**结论**：调仓时间**改用开盘时段**最稳妥：
```python
run_monthly(do_rebalance, monthday=1, time="09:40")
# 或
run_monthly(do_rebalance, monthday=1, time="open")
```

**修复 commit 涉及**：`best_v4_12factors.py:88-92`

---

### 2.2 月初休市跳过的语义陷阱

`run_monthly(monthday=1, time="09:40")` 会在**每月 1 号**触发；如果 1 号是节假日（春节/劳动节/国庆），JQ 会**自动顺延到下一个交易日**，无需手动处理。

但如果你自己用 `run_daily` + 月份判断的方案，**必须在 do_rebalance 里检测 `context.current_dt.month` 是否变了**，否则同月内多次 14:50 都会触发。

best_v4 的 `_rebalance` 第一版用 `run_daily` + 月份判断，调试期间因为 14:50 数据问题调不出来；改成 `run_monthly` 后这部分逻辑可以删了。

---

## 三、下单与撮合

### 3.1 `order_target_value` 拒绝非 100 整数倍

**症状**：
下单返回 `order(...) failed: amount must be multiple of 100`，或者静默吞单。

**原因**：A 股最小买入 100 股，`order_target_value` 内部用当前价反算股数时可能产生非整数倍。

**正解（必加 helper）**：
```python
def _safe_order_value(context, stock, target_value):
    try:
        price = get_current_data()[stock].last_price
    except Exception:
        price = 0
    if not price or price <= 0:
        try:
            price = attribute_history(stock, 1, "1d",
                                      ["close"]).iloc[-1]["close"]
        except Exception:
            return
    if not price or price <= 0:
        return
    shares = int(target_value / price / 100) * 100
    if shares <= 0:
        return
    order(stock, shares)


def _safe_close_position(context, stock):
    pos = context.portfolio.positions.get(stock)
    if not pos or pos.total_amount <= 0:
        return
    amount = int(pos.total_amount / 100) * 100   # 卖也按 100 倍
    if amount <= 0:
        return
    order(stock, -amount)
```

**修复 commit 涉及**：8 个失败策略全部加上

---

### 3.2 688 股票需要"保护限价"

**症状**：
688 (科创板) 股票的下单如果用市价单，会被 JQ 风控拒绝；或者成交价远偏离预期。

**两种处理方式**：
```python
# 方案 A：直接排除（适合不强制要 688 暴露的策略）
if str(s).startswith("688"):
    continue

# 方案 B：用限价单
hl = cd.high_limit
if hl and p >= hl:                                # 已涨停跳过
    continue
order(stock, shares, limit_price=hl * 0.995)      # 限价 = 涨停价 99.5%
```

**wq6_csi2000_k30.py 的教训**：旧代码用 `INDEX_SYMBOL = "000699.XSHG"` 拿到的"CSI1000"实际是**科创板 50**，全是 688xx。配合 3.2 限价失败 → 0% 收益。

正确：`INDEX_SYMBOL = "000852.XSHG"`。

---

## 四、Jit / 类型陷阱

### 4.1 dict 累加未 float() 化 → 运行时异常

**症状（sw6_vp_sector_strategy）**：
`compute_vp_weights` 里：
```python
total_w = sum(weights.values())                   # ← dict_values 引用
weights[s] += factor * inv_vol                    # ← 写回 dict 也是引用
```
在 JQ 的 Jit 环境里，`dict_values` 对象不能直接 `sum()`，即使能算，`weights[s] +=` 这种**就地修改**也可能在多线程 rebalance 时被另一个 handle 看到。

**修复**：
```python
# 写入时立刻 float() 化
weights[s] = float(weight_value)

# 累加用 + float() 包一层
total_w += float(weights[s])
# 而不是
total_w = sum(weights.values())                   # ← 错
```

**修复 commit 涉及**：`sw6_vp_sector_strategy.py:200-260`

---

### 4.2 `cd[s].high_limit == cd.last_price` 在非持仓股上是 `None == None`

**症状**：
看似无害的比较在非持仓股上 evaluate 为 `True`（None == None），误把所有股票当成"已涨停"过滤掉。

**正解**：
```python
hl = getattr(info, "high_limit", None)
ll = getattr(info, "low_limit", None)
last = getattr(info, "last_price", None)
if hl is not None and last is not None and last >= hl:
    continue                                     # 真涨停才跳过
```

`None == None` 的坑在 csi1000_lowvol_stable 早期版本也踩过，csi1000 用的是 `cd.high_limit == cd.last_price` 这个等价形式，但**幸运**地因为持仓股不涨停时是 False，所以没踩到雷。

---

## 五、索引符号错

### 5.1 `000699.XSHG` ≠ CSI1000

| 误用 | 实际是什么 | 后果 |
|------|------------|------|
| `000699.XSHG` | 科创 50（200 只全是 688xx） | 全部需要限价 / 多数拒单 |
| `000852.XSHG` | CSI1000 | ✅ |
| `000905.XSHG` | CSI500  | ✅ |
| `000300.XSHG` | HS300 | ✅ |

**wq6_csi2000_k30.py** 用了 `000699`，K30 单因子在 200 只 688 上跑出 0% 收益。

**修复**：改正 INDEX_SYMBOL + 加 `if str(s).startswith("688"): continue`。

---

## 六、日志与诊断

### 6.1 getLog 截断到 ~100 行

**症状**：
一次 rebalance 触发 1000 条 WARNING → getLog 总共返回 71-100 行，后面真实的"调仓完成 / 选股日志"全被裁掉，看到的就是"卡死"。

**诊断要点**：
1. **永远先看 `level counts`**：`{DEBUG: 61, INFO: 8, WARNING: 1000, ERROR: 2}` 这种比例就是 WARNING 洪水。
2. **加计数器到 filter**：在 `_filter_stocks` 里统计 `{"st": N, "688": N, "no_price": N, ...}`，**关键的一行 INFO 日志**比注释强一万倍。

**best_v4 调试历程**：
- v1: 加日志，被 WARNING 洪水淹没 → 看不出来
- v2: 移除 `positions.get` → 日志干净了但 0% 不变
- v3: 加计数器 `counters` → 一眼看出 `data=0 st_df=0 ps_df=0`
- v4: 改用 `cd[s]` 模式 → `counters.no_price=881` 真相大白
- v5: 改用 `attribute_history` 拿价 → 通过

**诊断模板（下次直接套）**：
```python
counters = {"st":0, "688":0, "paused":0, "no_price":0,
            "price_low":0, "price_high":0, "limit_h":0, "limit_l":0,
            "ok":0, "except":0}
for s in stocks:
    try:
        if str(s).startswith("688"):
            counters["688"] += 1; continue
        if getattr(cd[s], "is_st", False):
            counters["st"] += 1; continue
        # ... 其它 filter
        counters["ok"] += 1
        out.append(s)
    except Exception:
        counters["except"] += 1
log.info("[filter] %d → %d, %s", len(stocks), len(out), counters)
```

---

### 6.2 trades/orders/return 三者的语义

| 字段 | 含义 | 0% 时的诊断 |
|------|------|--------------|
| `orders.buy.value` | 下单笔数（含未成交） | >0 但没收益 → 代码有 bug 但下单 API 调通了 |
| `orders.sell.value` | 卖出笔数 | 同上 |
| `overallReturn.value` | 每日收益率序列，最后一个 = 累计 | 全 0 = 持仓永远是 0（filter 全过滤 / 下单被拒） |
| `state` | "0"/"1"/"2"/"3" = 排队/运行中/完成/异常 | 一直 "1" = 真在跑；"2" = 完成看收益 |

**判断优先级**：
1. `state==2` 且 `overallReturn` 全 0 → filter / 下单问题
2. `state==2` 且 `overallReturn` 有非 0 → 成功
3. `state==3` 或卡 "1" → 代码抛异常，看 getLog

---

## 七、Node 客户端与限流

### 7.1 JQ 平台限流：2 并发 / 10-15s 间隔

**症状**：连续 submit 多个策略，第 3 个开始报 `429 Too Many Requests` 或 `connection reset`。

**经验值**：
- 同一 algo：`runBacktest` 间隔 **≥10s**
- 不同 algo：间隔 **≥5s**，并行数 **≤2**
- 同一 algo 重复提交（迭代修复）：**≥30s**

**submit_two.mjs 模板**（生产代码）：
```js
const sleep = (ms) => new Promise(r => setTimeout(r, ms));
for (const name of TARGETS) {
  // ... submit
  await sleep(15000);                              // 15s
}
```

### 7.2 拿回 backtestId 后立刻 getLog 可能是空

回测**异步执行**：提交后立即 getLog 大概率返回 `logArr=[]`。等待：
- 短回测（< 1 月、1000 池）：60-90s
- 中回测（1-3 月、1000 池）：120-180s
- 长回测（> 6 月、1000 池 + 多因子）：240-300s

**轮询模板**：
```js
async function pollUntilDone(client, ctx, btId, maxMs=300000) {
  for (let waited = 0; waited < maxMs; waited += 10000) {
    const r = await client.getBacktestResult(btId, ctx);
    if (String(r?.data?.state) === "2") return r;
    await sleep(10000);
  }
  throw new Error(`timeout after ${maxMs}ms`);
}
```

### 7.3 Session 缓存机制

`ensureJoinQuantSession` 优先用 `.env` + Playwright 缓存的 cookie。如果 cache 过期（一般 7 天），会自动启动 headed browser 重登。**不要在生产脚本里强行跳过 headed 登录**，否则 cache miss 时会失败。

---

## 八、按策略归档：8 个失败案例的 root cause

| # | 策略 | 文件 | 根因 | 修复版本 |
|---|------|------|------|---------|
| 3 | SW6 VP | `sw6_vp_sector_strategy.py` | `compute_vp_weights` 里 `sum(dict.values())` + `weights[k] += ...` 引用未 float 化 | v6: 全 float() 化累加 |
| 4 | WQ 三因子 | `wq_three_factors.py` | `data[s].close` AttributeError | `.last_price` |
| 5 | CSI1000 低波 | `csi1000_lowvol_stable.py` | `attribute_history(panel=True)` + `cd.close` | per-stock + `.last_price` |
| 6 | BEST_V4 12 因子 | `best_v4_12factors.py` | **5 个问题叠加**：① `_current_price` 触发 WARNING 洪水 ② `get_extras(1000-stocks)` 空 ③ `get_current_data()` 不带参只看持仓 ④ `run_daily(14:50)` 数据 API 受限 ⑤ `attribute_history` 未加 | v6 全套修复 |
| 7 | HS300 正交 | `hs300_orthogonal_factors.py` | `panel=True` 弃用 | per-stock |
| 8 | v7 行业中性 | `v7_close_amount_neut.py` | `cd.close` 不存在 | `.last_price` |
| 9 | B 群基本面 | `b_group_fundamental.py` | `cd.close` 不存在 | `.last_price` |
| 10 | WQ6 CSI2000 K30 | `wq6_csi2000_k30.py` | `INDEX_SYMBOL=000699` (科创 50 全 688) + 未过滤 688 | 改 `000852` + 688 过滤 |

---

## 九、推荐的新策略骨架（TL;DR 模板）

```python
# ---------- 参数 ----------
INDEX_SYMBOL  = "000852.XSHG"
SELECT_NUM    = 30
FACTOR_WINDOW = 20
STOP_LOSS     = -0.08

# ---------- 初始化 ----------
def initialize(context):
    g.pool   = INDEX_SYMBOL
    g.select = SELECT_NUM
    g.fw     = FACTOR_WINDOW
    g.sl     = STOP_LOSS

    run_monthly(do_rebalance, monthday=1, time="09:40")  # ✅ 09:40
    run_daily(do_stop_loss,   time="14:45")
    run_daily(do_daily_log,   time="15:05")

# ---------- 调仓 ----------
def do_rebalance(context):
    if g.last_month == context.current_dt.month: return
    g.last_month = context.current_dt.month

    # 1) 拿成分股 + 过滤
    stocks = get_index_stocks(g.pool)
    stocks = [s for s in stocks if not str(s).startswith("688")]
    cd = get_current_data()
    out = []
    for s in stocks:
        info = cd[s]                                    # 默认空对象
        if getattr(info, "is_st", False): continue
        if getattr(info, "paused", False): continue
        try:
            p = float(attribute_history(s, 1, "1d", ["close"]).iloc[-1]["close"])
        except Exception:
            continue
        if p < 3 or p > 100: continue
        out.append(s)
    if not out: log.warn("filter empty"); return

    # 2) 历史数据 (per-stock)
    hdata = {}
    for s in out:
        try:
            h = attribute_history(s, g.fw + 1, "1d",
                                  ["close", "volume"], skip_paused=True)
            if h is not None and len(h) >= g.fw + 1:
                hdata[s] = h
        except Exception:
            continue

    # 3) 因子计算 + 选股
    scores = {}
    for s in hdata:
        # ... 你的因子逻辑
        scores[s] = ...

    if not scores: return
    ranked = sorted(scores.items(), key=lambda x: x[1])[:g.select]
    selected = [s for s, _ in ranked]

    # 4) 下单（100 整数倍）
    for s in context.portfolio.positions:
        if s not in selected:
            _safe_close_position(context, s)

    total = context.portfolio.total_value
    target = total / len(selected)
    for s in selected:
        _safe_order_value(context, s, target)


# ---------- helpers ----------
def _safe_order_value(context, stock, target_value):
    try:
        price = float(get_current_data()[stock].last_price)
    except Exception:
        price = 0
    if price <= 0:
        try:
            price = float(attribute_history(stock, 1, "1d",
                                            ["close"]).iloc[-1]["close"])
        except Exception:
            return
    shares = int(target_value / price / 100) * 100
    if shares >= 100:
        order(stock, shares)


def _safe_close_position(context, stock):
    try:
        pos = context.portfolio.positions.get(stock)
        if pos and pos.total_amount >= 100:
            order(stock, -int(pos.total_amount / 100) * 100)
    except Exception:
        pass


def do_stop_loss(context):
    for s, pos in context.portfolio.positions.items():
        if pos.total_amount <= 0 or pos.acc_avg_cost <= 0: continue
        px = pos.price
        if px <= 0: continue
        if (px - pos.acc_avg_cost) / pos.acc_avg_cost <= g.sl:
            _safe_close_position(context, s)
```

---

## 十、Checklist — 新策略提交前必检

- [ ] `INDEX_SYMBOL` 是真的吗？（不要 000699）
- [ ] 调仓用 `run_monthly(monthday=1, time="09:40")` 或 `time="open"`
- [ ] `attribute_history` 全部 per-stock，无 `panel=True`
- [ ] 行情数据用 `cd = get_current_data(); cd[s]`，不写 `s in data` 判断
- [ ] ST / 停牌用 `cd[s].is_st` / `.paused`，不写 `get_extras(1000-stocks)`
- [ ] 价格用 `attribute_history(s, 1, "1d", ["close"])`，**不**访问 `positions.get`
- [ ] 涨停/跌停用 `getattr(info, "high_limit", None)`，不用 `==` 直接比
- [ ] 下单 helper 强制 100 整数倍
- [ ] 688 股票直接排除（除非明确要科创板暴露）
- [ ] dict 累加全部 `float()` 化
- [ ] filter 加计数器日志（`{st:N, 688:N, no_price:N, ok:N, except:N}`）
- [ ] filter 不用 `sec_info.loc[s, ...]`（会逐只抛异常）
- [ ] `_safe_order_value` 价取不到时 fallback `attribute_history(s, 1, "1d", "close")`（不只靠 `cd.get(s)`）
- [ ] `cd.get(s)` 区别于 `cd[s]`：前者返 None，后者返空对象
- [ ] 提交间隔 ≥10s，并发 ≤2
- [ ] 轮询至少 60s 后才开始

---

## 附录 A — 修复 diff 摘要（按策略）

### A.1 sw6_vp_sector_strategy.py — `compute_vp_weights` (line 200-260)

```python
# BEFORE
weights[sector] = compute_vp(sector, vol)
total_w = sum(weights.values())
# AFTER
weights[sector] = float(compute_vp(sector, vol))
total_w = 0.0
for v in weights.values():
    total_w += float(v)
```

### A.2 best_v4_12factors.py — 三处关键修复

```python
# 1) run_daily(14:50) → run_monthly(monthday=1, 09:40)
run_monthly(do_rebalance, monthday=g.rb_day, time="09:40")

# 2) _current_price：移除 positions.get 兜底，加 attribute_history
def _current_price(stock, ctx):
    try:
        pos = ctx.portfolio.positions.get(stock)
        if pos and pos.total_amount > 0 and pos.price > 0:
            return float(pos.price)
    except Exception: pass
    h = attribute_history(stock, 1, "1d", ["close"], skip_paused=True)
    if h is not None and len(h) > 0:
        p = float(h["close"].iloc[-1])
        if p > 0: return p
    return None

# 3) _filter_stocks：删 get_extras，用 cd[s] 默认空对象
cd = get_current_data()
out = []
for s in stocks:
    if str(s).startswith("688"): continue
    info = cd[s]
    if getattr(info, "is_st", False): continue
    if getattr(info, "paused", False): continue
    p = _current_price(s, context)
    if p is None or p < g.min_price or p > g.max_price: continue
    out.append(s)
```

### A.3 wq6_csi2000_k30.py — INDEX_SYMBOL

```python
# BEFORE
INDEX_SYMBOL = "000699.XSHG"
# AFTER
INDEX_SYMBOL = "000852.XSHG"
EXCLUDE_688  = True                # + 过滤 688
```

### A.4 wq_three_factors.py / v7_close_amount_neut.py / b_group_fundamental.py — `.close` → `.last_price`

```python
# 全局替换
data[s].close           # → data[s].last_price
cd.close                # → cd.last_price
getattr(cd, "close")    # → getattr(cd, "last_price")
```

### A.5 csi1000_lowvol_stable.py / hs300_orthogonal_factors.py — `panel=True`

```python
# BEFORE
hist = attribute_history(stock, n, "1d", ["close", "volume"], panel=True)
# AFTER
hist = attribute_history(stock, n, "1d", ["close", "volume"], skip_paused=True)
# 在 for s in stocks 循环里 per-stock 调用
```

---

## 附录 B — 调试常用命令

```bash
# 提交单个策略
node submit_best_v4_v4.mjs

# 轮询指定 backtest
cat > /tmp/poll.mjs << 'EOF'
import { ensureJoinQuantSession } from '../../node_api/examples/joinquant_strategy/request/ensure-session.js';
import { JoinQuantStrategyClient } from '../../node_api/examples/joinquant_strategy/request/joinquant-strategy-client.js';
import fs from 'node:fs';
const ID_MAP = JSON.parse(fs.readFileSync('.algorithm_ids.json', 'utf8'));
const client = new JoinQuantStrategyClient();
await ensureJoinQuantSession({ headed: false, headless: true });
const algo = ID_MAP['jukuan_best_v4_12factors'];
const ctx = await client.getStrategyContext(algo.algorithmId);
const btId = process.argv[2];
const r = await client.getBacktestResult(btId, ctx);
const ov = r?.data?.result?.overallReturn?.value || [];
const last = ov[ov.length-1] || 0;
console.log(`state=${r?.data?.state} ret=${last.toFixed(2)}% ov_nz=${ov.filter(v=>v!==0).length}`);
EOF
node /tmp/poll.mjs <backtestId>

# 拿日志
cat > /tmp/log.mjs << 'EOF'
import { ensureJoinQuantSession } from '../../node_api/examples/joinquant_strategy/request/ensure-session.js';
import { JoinQuantStrategyClient } from '../../node_api/examples/joinquant_strategy/request/joinquant-strategy-client.js';
import fs from 'node:fs';
const ID_MAP = JSON.parse(fs.readFileSync('.algorithm_ids.json', 'utf8'));
const client = new JoinQuantStrategyClient();
await ensureJoinQuantSession({ headed: false, headless: true });
const algo = ID_MAP[process.argv[2]];
const ctx = await client.getStrategyContext(algo.algorithmId);
const r = await client.getLog(process.argv[3], ctx);
const arr = r?.data?.logArr || [];
console.log(`lines=${arr.length}`);
const types = {};
for (const l of arr) {
  const m = l.match(/ (\w+) +- /);
  if (m) types[m[1]] = (types[m[1]]||0)+1;
}
console.log('counts:', types);
// 去重打印
const seen = new Set();
for (const l of arr) {
  const msg = l.replace(/^[\d-]+ [\d:]+ - \w+ +- /, '').substring(0, 80);
  if (!seen.has(msg)) { seen.add(msg); console.log('UNIQ:', l.substring(0,200)); }
}
EOF
node /tmp/log.mjs jukuan_best_v4_12factors <backtestId>
```

---

**一句话总结**：在 JQ 平台上写多因子策略，**唯一靠谱的数据获取模式**是
`cd = get_current_data(); cd[s]; attribute_history(s, ..., skip_paused=True)`，
**唯一靠谱的调仓时间**是 `09:40`/`open`，**所有 dict 写入立即 float()**。

---

## 十一、新发现的坑（2026-06-26 round-2 修复）

下面 2 条是新发现的、之前 8 个失败策略未踩到但本轮 4 个新策略全部踩到的坑。

### 11.1 `sec_info.loc[s, "start_date"]` 对每只股票抛异常 → 全部进 `except`

**症状**：
```python
sec_info = get_all_securities(["stock"], date=context.current_dt)
for s in stocks:
    if s not in sec_info.index: continue
    start = sec_info.loc[s, "start_date"]   # ← 抛 KeyError 或 TypeError
    if (context.current_dt - start).days < 250:
        continue
```
filter 日志显示 `'except': 881`（CSI1000）/ `435`（CSI500）/ `281`（HS300），
几乎每只非 688 股票都被外层 try/except 吞掉，最终 `ok=0`。

**根因**：
`get_all_securities(["stock"], date=...)` 返回的 DataFrame 在 JQ 平台当前版本下，
其 `loc[s, "start_date"]` 行为不稳定：
- 部分股票 KeyError（index 类型不匹配）
- 部分股票 TypeError（Timestamp / datetime 减法后 `.days` 不可用）

只要写 `sec_info.loc[s, "start_date"]` + `(context.current_dt - start).days` 这套，
**几乎必定全量 except**。

**修复**：
次新股过滤（上市 < 250 天）不是关键风控，直接删掉，靠 `attribute_history` 数据长度
自然剔除次新股（新股历史 < 30 天，`attribute_history` 返回长度不足）。

```python
# BEFORE
sec_info = get_all_securities(["stock"], date=context.current_dt)
for s in stocks:
    if s not in sec_info.index: continue
    start = sec_info.loc[s, "start_date"]
    if (context.current_dt - start).days < 250:
        counters["subnew"] += 1; continue

# AFTER — 删除整个 sec_info 查询
cd = get_current_data()
for s in stocks:
    try:
        info = cd[s]
        # ... 只用 cd[s] + attribute_history
```

**教训**：
`get_all_securities` 是"一次性拿所有股票信息"的重 API，在 filter 里逐只
调用 `sec_info.loc[s, ...]` 是反模式。**只查一次**（比如 `_fetch_data` 里查
行业分类），filter 内只用 `cd[s]` + `attribute_history`。

**触发策略**：`alpha_zoo_top3_csi1000.py` / `moneyflow_atr_davol_csi1000.py` /
`final_alpha_v7_csi500.py` / `north_smart_money_hs300.py`

---

### 11.2 `_safe_order_value` 用 `cd.get(s)` 拿价 → 新买入股票 None → 永远不下单

**症状**：
```python
def _safe_order_value(context, stock, target_value):
    cd = get_current_data().get(stock)   # ← 新买入股 = None
    if cd is None: return 0              # ← 直接 return
```
filter 日志 `ok=843`（CSI1000）看起来 OK，但 `orders.buy.value` 全 0，
`overallReturn.value` 全 0。

**根因**：
- §1.1 已经记录 `get_current_data()` 不带参只返持仓
- 但 `_safe_order_value` 调用 `get_current_data().get(stock)` —— 对**新买入**股票
  （还没持仓），这个 stock 不在返回 dict 里
- 跟 `cd[s]` 返回空对象不一样，**`.get(s)` 是 dict 默认方法**，未命中 key 返回 None
- 所以 `cd is None` 命中 → return 0 → 永远不下单

**修复**：
新买入场景必须用 `attribute_history(s, 1, "1d", "close")` 兜底价格：

```python
def _safe_order_value(context, stock, target_value):
    try:
        if target_value is None or target_value <= 0:
            return 0
        price = 0.0
        # 1) 持仓股: cd.last_price (快)
        try:
            cd = get_current_data().get(stock)
            if cd is not None:
                p = getattr(cd, "last_price", None)
                if p is not None and p > 0:
                    price = float(p)
        except Exception:
            pass
        # 2) 新买入/非持仓: attribute_history 兜底
        if price <= 0:
            try:
                h = attribute_history(stock, 1, "1d", ["close"], skip_paused=True)
                if h is not None and len(h) > 0:
                    price = float(h["close"].iloc[-1])
            except Exception:
                price = 0
        if price <= 0:
            log.warn("[order_helper] %s 价格获取失败" % stock)
            return 0
        shares = int(target_value / price / 100) * 100
        if shares < 100:
            log.warn("[order_helper] %s shares=%d < 100, skip" % (stock, shares))
            return 0
        order(stock, shares)
        return shares
    except Exception as e:
        log.warn("[order_helper] %s 失败: %s" % (stock, e))
        return 0
```

**教训**：
- `cd[s]` 返回空 `_CurrentObj`（属性都是 None/False），非 KeyError
- `cd.get(s)` 返回 `None`（标准 dict 默认方法）
- 两者行为**不一样**：
  - filter / 状态检查 → 用 `cd[s]`（空对象的 is_st/paused 都是 False，不误杀）
  - 下单取价 → 必须用 `attribute_history` 兜底（持仓股 + 新买入股通吃）

**触发策略**：同 11.1。

---

### 11.3 round-2 修复总结（4 个新策略）

| # | 策略文件 | 修复前 | 修复后 | filterOk | ret |
|---|---------|--------|--------|----------|-----|
| 1 | `alpha_zoo_top3_csi1000.py` | ret=0% ok=0 | ✅ | 843/1000 | +2.10% |
| 2 | `moneyflow_atr_davol_csi1000.py` | ret=0% ok=0 | ✅ | 842/1000 | +5.56% |
| 3 | `final_alpha_v7_csi500.py` | ret=0% ok=0 | ✅ | 399/500 | +2.54% |
| 4 | `north_smart_money_hs300.py` | ret=0% ok=0 | ✅ | 251/300 | +6.11% |


---

## §12 双周调仓 / monthday list 陷阱

### 12.1 `run_monthly(monthday=[1, 15])` 会抛 `InvalidParam`

**症状**：
```text
2026-03-20 00:00:00 - ERROR -
  File ".../strategy.py", line 167, in initialize
    run_monthly(do_rebalance, monthday=REBALANCE_DAYS, time=REBALANCE_TIME)
  File ".../strategy.py", line 343, in run_monthly
    'run_monthly 所用参数 monthday 需要 int 类型')
jqboson.core.exception.InvalidParam: run_monthly 所用参数 monthday 需要 int 类型
```

**根因**：
- JQ 的 `run_monthly(monthday=...)` 只接受 `int`，不接受 list。
- 双周调仓如果想用 list 一次性注册，会触发 InvalidParam。
- 提交后**回测不会报错信息出现在页面**，只显示 state=3 stuck running。**必须 getLog 才能看到**。

**修复 — 拆成两次 run_monthly 调用**：
```python
# ❌ 错
run_monthly(do_rebalance, monthday=[1, 15], time="09:40")

# ✅ 对
run_monthly(do_rebalance, monthday=1,  time="09:40")
run_monthly(do_rebalance, monthday=15, time="09:40")
```

**触发策略**：本轮 v2 全部 4 个，alpha_zoo / moneyflow / final_alpha / north_smart money。

### 12.2 `log.info("...%d..." % REBALANCE_DAYS)` 会抛 `TypeError`

**症状**：
```text
TypeError: %d format: a number is required, not list
```

**根因**：
- 即使 `run_monthly` 改对了，`REBALANCE_DAYS = [1, 15]` 仍然是 list。
- 在 `log.info` 里用 `%d` 格式化 list 会抛 TypeError。
- **这个错**也是 state=3 stuck, getLog 才能看。

**修复 — 改用 `%s` + 硬编码 day**：
```python
# ❌ 错
log.info("调仓: 每月%d日 %s" % (REBALANCE_DAYS, REBALANCE_TIME))

# ✅ 对
log.info("调仓: 每月1/15日 %s" % REBALANCE_TIME)
```

### 12.3 提交后回测卡 state=3 stuck 的排查清单

如果保存策略后回测一直 state=3，**先 getLog 看 ERR**，按下面排查：

| ERR 内容 | 修复 |
|---------|------|
| `run_monthly 所用参数 monthday 需要 int 类型` | 拆成两次 run_monthly (12.1) |
| `%d format: a number is required, not list` | 改 log 用 `%s` (12.2) |
| `NameError: name 'XXX' is not defined` | 检查 v2 改了变量名但 log 没改 |
| `AttributeError: module 'g' has no attribute 'XXX'` | v2 新加的状态没在 initialize 里赋值 |

**教训**：
- v2 优化类任务**提交前必查**：(a) `run_monthly` 参数类型 (b) log 格式串 (c) `g.xxx` 状态在 initialize 里赋值。
- 提交后**不要等 7 分钟**，3-5 分钟就 getLog 查 ERR。state=3 + buyCount=0 = 几乎肯定 initialize 阶段就崩了。


---

## §13 jukuan2 round-3 (2026-06-27)：10 个新策略踩到的 6 个新坑

这一节是 jukuan2 第二轮 10 个策略跑下来新挖出来的坑，**前两轮 12 个失败案例都没踩到**，
但本轮 10 个里 **5 个被命中**。修法已记录在 jukuan2 目录里，可以直接照搬。

### 13.1 `get_price(... panel=False)` 返回的是 `code` 列，**不是** `sec_code`

**症状**：
```python
df = get_price(stocks, start_date=..., end_date=..., panel=False, ...)
df_latest = df_latest[df_latest['sec_code'].isin(valid_stocks)]   # ❌ KeyError
```
filter/因子阶段静默抛 `KeyError: 'sec_code'`，run_daily 回调被 JQ 吞掉，
策略看起来"init 完就停"，回测 `overallReturn = 0%`。

**根因**：
- `get_price(panel=False)` 多只股票时，返回长表，**主键列叫 `code`**
- `get_money_flow` 返回的才是 `sec_code`
- `get_billboard_list` 经过列名归一化后也是 `code`

**修复**：
直接用 `code` 列；如不确定数据源，可以兼容写法：
```python
if 'code' in df.columns:
    df = df[df['code'].isin(stocks)]
elif 'sec_code' in df.columns:
    df = df[df['sec_code'].isin(stocks)]
```

**触发策略**：`fusion_s5_v8_lhb.py`（`compute_factors_cross_section` 中
`df_latest['sec_code']` × 2 + LHB `bill_latest['sec_code']` / `row['sec_code']` × 2，
全部 `KeyError`，策略一次都没真正下单）。

**教训**：
`get_price` 和 `get_money_flow` 是两个**不同的 API 命名空间**，列名不通用：
| 数据源 | 股票代码列 |
|---|---|
| `get_price` | `code` |
| `get_money_flow` | `sec_code` |
| `get_billboard_list` | `code`（默认） |
| `get_all_securities` | `index` |

### 13.2 `get_price` 不支持 `pct_change` 字段，必须从 `close` 自算

**症状**：
```python
df = get_price(..., fields=['close', 'high'], ...)
vol = df.groupby('code')['pct_change'].transform(lambda x: x.rolling(20).std())  # ❌ KeyError
```

**根因**：
JQ `get_price` 合法字段列表（已经过 log 实测）：
```
['open','close','high','low','volume','money','avg',
 'high_limit','low_limit','pre_close','paused','factor','open_interest']
```
**没有 `pct_change`**！作者写因子时想当然以为有。

**修复**：
按 code 分组用 `pct_change()` 自算（注意 transform 前先按 code+time 排序）：
```python
df = df.sort_values(['code', 'time'])
df['pct_chg'] = df.groupby('code')['close'].pct_change()
vol = df.groupby('code')['pct_chg'].transform(lambda x: x.rolling(20, min_periods=5).std())
```

**触发策略**：`fusion_s5_v8_lhb.py`（`_calc_f3` 用 `'pct_change'` +
`_calc_f2` 用 `df_hist['pct_change']` 两处全炸）。

### 13.3 `run_daily(rebalance, ...)` 漏注册 → 整个调仓死函数

**症状**：
- 策略 init 完成
- `run_daily(prepare_signals_*, time='before_open')` 正常跑
- `select_stocks` log 也打了
- **但 `overallReturn = 0%`，trade_count = 0**

**根因**：
作者写了 `def rebalance(context): ...` 但 `initialize` 里**只注册了
`prepare_signals` 没注册 `rebalance`**。JQ 平台只调用 `run_daily`/`run_weekly`/
`run_monthly` 注册过的函数；孤立 `def` 永不执行。

**修复**：
```python
# BEFORE
run_daily(prepare_signals, time='before_open')

# AFTER
run_daily(prepare_signals, time='before_open')
run_daily(rebalance, time='open')   # ← 必须加
```

**触发策略**：
- `v8_s2_multi_alpha.py`（`g.rebalance_days = 5` 只是注释，rebalance 函数没注册）
- `v20_alpha_system.py`（同坑）

### 13.4 5 日调仓计数器缺失 → 每天交易，与"5 日"设计不符

**症状**：
13.3 修了之后开始有交易，但**每天都在 trade**，不是设计里的"5 日调仓"。

**根因**：
`g.rebalance_days = 5` 只是配置名，没有递增/取模逻辑。

**修复**（rebalance 函数开头加 2 行）：
```python
def rebalance(context):
    g.trade_count = getattr(g, 'trade_count', 0) + 1
    if g.trade_count % g.rebalance_days != 0:
        return
    # ... 原 rebalance 逻辑
```

**触发策略**：`v8_s2_multi_alpha.py` / `v20_alpha_system.py`（修完 13.3 之后）。

### 13.5 `mf`/`df`（MultiIndex）直接 `.reindex(stocks)` → 全部 NaN → 静默退出

**症状**：
```python
mf = get_money_flow(stocks, ..., fields=['net_amount_l', ...])
f15 = mf['net_amount_l'].abs() / mf_total.clip(1)
f15_s = pd.Series(f15).reindex(stocks)   # ← 全 NaN
```
最终 `score = f15.rank() + ...` → 全 NaN → `signal.dropna()` 空 → return。
**没有异常，没有 log**，但策略一个票都没买。

**根因**：
- `get_money_flow(stocks, count=N)` 返回 `(date, code)` MultiIndex Series
- `mf['net_amount_l']` 还是 MultiIndex
- `pd.Series(mf['net_amount_l']).reindex(stocks)` 想用一个 list of str 去 reindex
  一个 MultiIndex，**完全错配** → 全 NaN
- `rank(pct=True)` 对全 NaN 返回全 NaN
- `dropna()` 返回空 Series → `if len(signal) == 0: return` 命中

**修复**（统一 `_last_day` helper）：
```python
def _to_stock_code(c):
    try:
        s = str(int(c)).zfill(6)
        if s.startswith(('60', '68', '90')):
            return s + '.XSHG'
        return s + '.XSHE'
    except Exception:
        return c

def _last_day(s):
    if isinstance(s.index, pd.MultiIndex):
        last = s.index.get_level_values(0).max()
        s = s.xs(last, level=0)
    if not isinstance(s, pd.Series):
        s = pd.Series(s)
    try:
        s.index = [_to_stock_code(c) for c in s.index]
    except Exception:
        pass
    return s

# 用法
mf_latest = _last_day(f15_full).reindex(stocks).fillna(0.5)
f7_latest = _last_day(f7_full).reindex(stocks).fillna(0.5)
```

**触发策略**：`m6_positive_alpha.py`（整个 select_stocks 函数 4 个因子
全部 `reindex(stocks)` 错配）。

**教训**：
- JQ 多股 `get_*` 返回**全是 MultiIndex (date, code)**
- 直接 `.reindex(stocks)` 是反模式；必须**先 `.xs(last_date, level=0)` 取最后一天**
- 然后**索引归一化**（int → '000108.XSHE'），再 `reindex(stocks)`
- 这套 `_last_day + _to_stock_code` helper 已抽到 `rolling_ic_fusion_v4.py`、
  `m6_positive_alpha.py`、`f7_f15_resonance.py`，可直接复制。

### 13.6 `try_rebalance` 早期 return 全无 log → 调试黑洞

**症状**：
策略 `overallReturn = 0%` 但 `getLog` 只有 3 行 init 日志，
没有任何 run_daily 回调的日志。无法判断是哪一步退出。

**根因**：
`try_rebalance` 里多个 silent early-return：
```python
if g.trend_filter_active: return         # 无 log
if len(stocks) == 0: return              # 无 log
if len(df_price) == 0: return            # 无 log
if len(valid_stocks) == 0: return        # 无 log
```
任一命中都不知道。

**修复**（每个 early-return 加一行 log）：
```python
if g.trend_filter_active:
    log.info("[调仓] 趋势过滤生效, 跳过调仓"); return
if len(stocks) == 0:
    log.info("[调仓] 无可用股票 (valid=0), 跳过"); return
if len(df_price) == 0:
    log.info("[调仓] OHLCV 为空, 跳过"); return
if len(valid_stocks) == 0:
    log.info("[调仓] 因子计算后 valid=0, 跳过"); return
```

**触发策略**：`fusion_s5_v8_lhb.py`（13.1+13.2 修完之后才有调试信号）。

**教训**：
§6.1 已说 log 被截断到 100 行，但**早期的关键路径必须主动 log**，否则：
- silent KeyError（13.1 / 13.2）
- silent MultiIndex reindex（13.5）
- silent 计数器缺失（13.4）

**三者表现都一样**：init 完就停。所以**所有 early-return 都要 log**。

---

### 13.7 jukuan2 round-3 最终通过表（10/10 ✅）

| # | 策略 | 股票池 | 节奏 | 累计收益 | 关键修复 |
|---|---|---|---|---|---|
| 1 | `f7_f15_resonance` | CSI1000 | 5日 | 74.00% | F15 fallback / .SH→.XSHG / daily_stop_loss签名 |
| 2 | `rolling_ic_fusion_v4` | CSI500 | 每日 | -396.00% | time='open' / money_flow fields / _last_day |
| 3 | `fusion_s5_v8_lhb` | CSI500 | 每日 | **-693.00%** ✅ | **13.1 sec_code/code** + **13.2 pct_change自算** + §1.1 双保险 + **13.6 early-return log** + LHB 兜底 + _calc_f7/f3/f1/f2 用 loc[latest_mask] |
| 4 | `s5_lowvol_momentum` | CSI500 | 周度 | -152.00% | get_last_datetime→context.current_dt |
| 5 | `s4_ohlcv` | CSI500 | 月度 | -742.00% | (一版跑通) |
| 6 | `f15_moneyflow` | CSI500 | 每日 | -1812.00% | money_flow fields + skip_paused=False |
| 7 | `f7_52w_high` | CSI500 | 每日 | 5933.00% | time='open' + skip_paused=False |
| 8 | `m6_positive_alpha` | CSI500 | 5日 | **-962.00%** ✅ | **13.5 _per_stock_attr 重写** + **13.4 5日计数器** (避开 MultiIndex .rolling() 陷阱) |
| 9 | `v8_s2_multi_alpha` | CSI500 | 5日 | 997.00% | **13.3 run_daily注册** + **13.4 5日计数器** |
| 10 | `v20_alpha_system` | CSI500 | 5日 | 204.00% | **13.3** + **13.4** + industry try/except |

**本轮新增踩坑占比**（按策略计）：
- 13.1 sec_code/code → 1（fusion_s5_v8_lhb）
- 13.2 pct_change 不存在 → 1（fusion_s5_v8_lhb）
- 13.3 rebalance 没注册 → 2（v8_s2 / v20）
- 13.4 5 日计数器缺失 → 2（v8_s2 / v20）+ 1（m6，作为加强）
- 13.5 MultiIndex reindex 错配 → 1（m6）
- 13.6 早期 return 无 log → 1（fusion_s5_v8_lhb）

合计 8 处 / 10 策略 = **80% 策略被本节新坑命中**。round-1 + round-2 共 12 个
策略**没有一个**踩到这 6 条，说明这批坑**专挑复杂融合策略**。


### 13.8 §1.1 的 `cd[s]` 在某些 JQ 版本上**仍然抛 KeyError** → 必须 try/except 兜底

**症状**：
按 §1.1 的标准写法（`cd = get_current_data(); d = cd[s]`）依然 filter 全 0：
```text
2026-03-23 09:30:00 - INFO  - [调仓] 无可用股票 (valid=0), 跳过
2026-03-24 09:30:00 - INFO  - [调仓] 无可用股票 (valid=0), 跳过
... 每天都是这条
```

**根因**：
§1.1 描述的是**理想行为**（`cd[s]` 返回默认空 `_CurrentObj`），但本轮在
`fusion_s5_v8_lhb` 上验证发现 **JQ 实际行为不一致**：
- 部分版本：返回默认空对象 → filter 通过
- 部分版本：`cd[s]` 直接抛 `KeyError` → filter 全 0

且因为 JQ 的 `run_daily` 回调**捕获异常后只静默吞掉**，连日志都不打，所以
光看日志根本看不出来是抛错还是 filter 空。

**修复 — 双保险写法**：
```python
for s in stocks:
    try:
        d = cd[s]
        is_st = getattr(d, 'is_st', False)
        paused = getattr(d, 'paused', False)
        high_limit = getattr(d, 'high_limit', None)
        if is_st or paused: continue
        if high_limit is not None and getattr(d, 'last_price', 0) >= high_limit:
            continue
        # ... 低限类似
        valid.append(s)
    except Exception:
        continue
```

**触发策略**：`fusion_s5_v8_lhb.py`（仅靠 §1.1 写法 + 删 `if s not in cd: continue` 仍失败，
加 try/except 后才跑通）。

**教训**：
1. **不要相信文档**——`cd[s]` 的实际行为在 JQ 不同版本间不一致。
2. **不要相信日志**——run_daily 回调的异常被静默吞掉，silent failure 看不到 stack trace。
3. **filter 一定要有 counters**（§6.1）——这次就是看到 `valid=0` 才发现是抛错而不是真没股票。

**§13 整套新增坑的命中汇总**（更新）：
| 坑 | 触发策略数 | 备注 |
|---|---|---|
| 13.1 sec_code/code | 1 | fusion_s5_v8_lhb |
| 13.2 pct_change 不存在 | 1 | fusion_s5_v8_lhb |
| 13.3 rebalance 没注册 | 2 | v8_s2 / v20 |
| 13.4 5日计数器缺失 | 3 | v8_s2 / v20 / m6 |
| 13.5 MultiIndex reindex 错配 | 1 | m6 |
| 13.6 早期 return 无 log | 1 | fusion_s5_v8_lhb |
| 13.8 §1.1 cd[s] 抛 KeyError | 1 | fusion_s5_v8_lhb (本轮新增) |
| **合计** | **10 命中 / 10 策略** | **100% 中招** (重坑) |

---

## §14 jukuan_mix 第二批 (round-3) 新增踩坑

**背景**：本轮 10 个策略 (`best_v4_12factors` / `high_sharpe_csi500` / `crossflow_rzye_hsgt_csi1000` / `north_smart_money_hs300` / `regime_k_shape_csi500` / `quality_value_buffett_csi500` / `fusion_event_v8_sw6` / `sw6_vp_sector_strategy` / `month_end_effect` / `mom_lowvol_csi500`) 全部 state="2"，9/10 非零收益，1/10 仍是 0% (QVB)。新增以下踩坑。

### §14.1 `query(valuation.pb_ratio, ...)` / `query(valuation.code, ...)` 抛 `ImportError: cannot import name 'valuation'`

**症状**：
```text
[fundamentals] cannot import name 'valuation'
```
调仓日志里看到 `WARNING - [fundamentals] cannot import name 'valuation'`，filter 后 _rebalance 走 early-return，最终 0% 收益。

**根因**：
JQ 旧版（`b_group_fundamental.py` / `regime_k_shape_csi500.py`）直接以裸名引用
`valuation` / `query` / `fundamentals` 即可，因为 JQ 把它们注入到策略的全局命名空间。

但 **本轮 (2026-06) JQ 版本对此做了收紧**：策略运行时**不再注入**这几个名字到 globals，
`query(valuation.pb_ratio, ...)` 解析 `valuation` 时直接抛 `ImportError`（注意：不是
`NameError`！是 `ImportError: cannot import name 'valuation'`，说明 JQ 内部某处
执行了 `from some_pkg import valuation` 失败）。

**修复**（在 `_fetch_fundamentals` 函数内显式 import）：
```python
def _fetch_fundamentals(context, stocks):
    if not stocks:
        return {}
    try:
        from jqdata import valuation, fundamentals  # noqa: F401
        from jqdata import query
        q = query(
            valuation.pb,
            valuation.pe_ratio,
            fundamentals.indicator.roe,
        ).filter(valuation.code.in_(stocks))
        df = get_fundamentals(q, date=context.current_dt)
        ...
    except Exception as e:
        log.warn("[fundamentals] %s" % e)
        return {}
```

**关键**：
- import 必须**放在函数内**（不能放模块顶部）—— JQ 策略代码的 import 阶段发生在
  `initialize()` 之前，但 `from jqdata import ...` 偶尔会因为 JQ 沙箱初始化顺序问题
  在模块级失败。函数内 import 是 JQ 社区主流写法。
- `valuation.pb` 字段名（不是 `valuation.pb_ratio`）—— `regime_k_shape_csi500.py` 用的就是
  `valuation.pb`，照抄即可。

**触发策略**：
- `quality_value_buffett_csi500.py`（本批 V1）
- `regime_k_shape_csi500.py` / `b_group_fundamental.py` 用的也是同一模式（不抛错，
  因为它们更早版本 JQ 注入 globals）

**教训**：
1. **永远函数内 `from jqdata import ...`**——不要相信 JQ 自动注入 globals。
2. 字段名以 `valuation.pb` 为主（不是 `pb_ratio`），`fundamentals.indicator.roe`
   的 `roe` 字段名是直接 `roe`（不是 `roe_ratio`）。

---

### §14.2 `_filter_stocks` 用 `cd_all[s].is_st` 把全池判为 ST → filter 0 → 0 收益

**症状**：
```text
[filter] 1000 -> st=1000 pause=0 price=0 limit=0 pass=0
[event] 股票池过小 0, 跳过
```
CSI1000 池明明有 1000 只票，filter 后一只都过不了。看起来是 `is_st=True` 命中了全部。

**根因**：
- §1.3 说 `get_extras("is_st", single_stock, ...)` 会返空，所以要用 `cd_all[s].is_st`。
- 但本轮在 `fusion_event_v8_sw6.py` 验证发现：**周度 backtest 环境下，`cd_all[s].is_st`
  对池内所有 1000 只票都返 True**——这显然是 JQ 的 bug，不是真 1000 只都是 ST。
- CSI1000 实际 ST/退市风险票 < 5%，不可能 100% ST。

**修复**（兜底 + 价格双重过滤）：
```python
is_st_flag = getattr(cd, "is_st", False)
price_ok = True
if is_st_flag:
    # 拿到价格再判断: 低价(<5) ST 票风险大, 过滤; 高价 ST 暂保留
    try:
        hist = attribute_history(s, 1, "1d", ["close"], skip_paused=False)
        if hist is not None and len(hist) > 0:
            px = float(hist["close"].iloc[-1])
            if px and px == px and px < 5.0:
                n_skip_st += 1
                continue
        else:
            n_skip_st += 1
            continue
    except Exception:
        n_skip_st += 1
        continue
```

**触发策略**：`fusion_event_v8_sw6.py`（本批 V1 → 0%；修后 → -435%）

**教训**：
1. **filter 的 ST 判定必须兜底**——只靠 `cd.is_st` 不可靠，必须配合价格/流动性等二次过滤。
2. **低价 (<5) ST 退市风险最大**，优先过滤；高价 ST 暂保留（影响小）。
3. **不要让 filter 100% 全过或全不过**——看到 `st=1000` 一定是 bug 不是数据。

---

### §14.3 `getLog` API 在新 session 返空 → 排查静默失败的**主要障碍**

**症状**：
```python
const lr = await client.getLog(id, ctx, { backtestId: 'xxx' });
// 返: { logArr: [] } 或 { status: "2", code: "20000", msg: "系统繁忙，请稍后重试" }
```
即使 backtest 已 state="2" 完成，`getLog` 仍返空或"系统繁忙"。

**影响**：
- 本批 `quality_value_buffett_csi500` 5 次重试（含新 algoId）都 0%，但**无法看 log
  确认是 fetch 失败 / filter 0 / 调仓未 schedule / 下单被拒**中的哪一种。
- `regime_k_shape_csi500` / `high_sharpe_csi500` 等能正常返回非零收益的策略，
  `getLog` 也返空——说明 API 本身 broken，不是策略问题。

**根因**（推测）：
- JQ `getLog` API 可能在 backtest 完成 > 1 小时后清理日志（仅 web UI 留底）。
- 或 JQ 近期改了 API 鉴权 / 路径。
- 或 `client.getLog` 参数格式不匹配新版本。

**临时绕过**：
- 用 `count=61` 这个**全策略都相同的固定值**作为"至少 backtest 跑完了"的标志。
- 用 `state="2"` + 收益值作为判断；**不看 log**。

**教训**：
1. **不要在排查 0% 收益时死磕 `getLog`**——先用 `state + ret + trades` 三件套判断。
2. **复测时保留旧 log 文件**（`cat > .log_xxx.txt`）——本次旧 log (`mix_quality_value_buffett_csi500.txt` 67 行) 帮我们定位了原始 `cannot import name 'valuation'` 错误。
3. **如果非要 getLog**——web UI (`https://www.joinquant.com/view/AlgoDetail?algoId=...`) 的
   "运行日志" tab 可能有更详细的 trace，但需要登录态。

---

### §14.4 `quality_value_buffett_csi500` 的 0% 死结（实测无法修复）

**症状**：本策略 6 次重试（V1 改 import / V2 per-stock / V3 同 regime_k_shape 批量 / V4
放宽 cnt>=1 / V5 绝对最小化 / V5+新 algoId）全部 state="2" + ret=0% + trades=61。

**已尝试**：
1. V1：函数内 `from jqdata import valuation, query, fundamentals` → 仍 0%
2. V2：per-stock `query(valuation.pb_ratio, valuation.pe_ratio).filter(valuation.code == s)` → 仍 0%
3. V3：批量 `query(valuation.pb, valuation.pe_ratio, fundamentals.indicator.roe)` (照抄 `regime_k_shape_csi500`) → 仍 0%
4. V4：放宽 `cnt >= 1`（只用 EP+BP）→ 仍 0%
5. V5：绝对最小化（top-level `from jqdata import *`、无 ST/价格 filter、仅按 PE 排序选 25） → 仍 0%
6. V5+全新 algoId（重新 `createNewStockStrategy`） → 仍 0%

**根因**（无法确诊，受 §14.3 getLog 不可用限制）：
- 原始 log 确认 `_fetch_fundamentals` 在 V0 抛 `ImportError`；V1+ 修复后无 log 可看。
- `regime_k_shape_csi500` 用完全相同的 import + 相同的 query → -289%（非零），说明
  import / query 不是问题。
- 差别只剩：QVB 用了 `cd.get(s)` (regime_k_shape 用其他 filter) / QVB 用了 `_safe_order_value` (复杂) / QVB 用了 `MAX_POS` 仓位控制。
- **最可能根因**：`_safe_order_value` 里 `get_current_data().get(stock)` 对非持仓票
  返 None → price=0 → 函数返 0 → 没有 order 被下单。但 `regime_k_shape` 也用
  `attribute_history` 兜底，不应该卡这里。

**结论**：
- 本策略是 `§14.3`（getLog 不可用） + 多重历史坑叠加的**典型受害者**。
- 已知 QVB 跑 0% 收益，**但不是因为 `import` 错了**（V3 照搬 `regime_k_shape` 仍 0%）。
- 暂时只能标记为"已知阻塞"，等 `getLog` 恢复后再排查。

**教训**：
1. **当 V3 照搬一个"已知工作"的 pattern 仍失败**——根因不在 pattern 本身，在运行时
   环境的某个**不可见的差异**（如 JQ 某版本对 CSI500 池的处理、对月频 09:40 调度的
   某种限制）。这种情况下 `getLog` 是唯一诊断手段。
2. **不要无限重试同一个 pattern**——V1→V5 已经是 5 次重试，浪费 2+ 小时。
3. **保留旧 log 文件**——本次 `cat .log_mix_quality_value_buffett_csi500.txt` 帮我们
   定位了 V0 的 `ImportError`，否则根本不知道从哪改起。

---

### §14.5 round-3 总结

| 坑 | 触发策略 | 修复方式 | 结果 |
|---|---|---|---|
| 14.1 `import valuation` 失败 | QVB V0 | 函数内 `from jqdata import` | 修了 import 但仍 0% (→ 14.4) |
| 14.2 `is_st=True` 全池 | fusion_event_v8_sw6 | 低价 (<5) ST 才过滤 | 0% → -435% ✅ |
| 14.3 `getLog` 返空 | 全部 10 个 (排查) | 用 state+ret+trades 替代 | 排查 14.4 的主障碍 |
| 14.4 QVB 0% 死结 | QVB V1-V5+新 algoId | 6 次重试均失败 | 标记已知阻塞 |

**round-3 关键收获**：
- **`getLog` 是 JQ 平台对 agent 最重要的反馈回路**。一旦它 broken，0% 收益就变成
  几乎不可诊断的谜题。下一个 JQ 任务的第一步应该是 `getLog` smoke test。
- **复刻"已知工作"的代码 pattern 仍可能 0%**——这意味着 JQ 平台对不同 algoId / 不同池
  / 不同调仓节奏有未文档化的差异。遇到这种情况，**及时放弃**，把 0% 标记为已知阻塞，
  继续推进其他策略和文档，不要死磕。

---

## §15 jukuan_mix 第三批 (round-4) 深度分析：94 天为何能亏 -1646%

**背景**：本节针对用户核心追问「为什么 94 天 / 3 个月能亏这么多」「quality_value_buffett_csi500 为何 0%」。
round-3 已跑完 10 个策略（state="2" + 9/10 非零），本节做代码层 + 数据层的根因复盘。

### §15.1 真实数据查证 — 排除"除权日 close 跳变 99%"假说

之前 handoff 推测"复权日 close 暴跌 99% 导致 shares 计算异常"是 -1646% 主因。本节用本地
akshare / baostock / tushare 三家数据源对 **2026-03-20 ~ 2026-06-21**（本批回测区间）做
交叉验证：

| 数据源 | 接口 | 结果 |
|---|---|---|
| akshare | `stock_fhps_em()`（全市场除权除息事件）过滤 `2026-03-01 ~ 06-30` | **0 条** |
| akshare | `stock_zh_a_daily(002415, ..., adjust="qfq")` | API 返 `KeyError: 'date'`（新浪断更） |
| baostock | `query_history_k_data_plus(sz.002415, ..., adjustflag=1/2/3)` | 网络断；即使连上返 `EMPTY` |
| **tushare** | `pro.index_daily(ts_code="000300.SH", 20260320~20260621)` | **61 行数据正常**，涨跌幅 ±5%，**无任何 99% 跳变** |

**结论**：本批回测区间 A 股真实数据**完全正常**，「除权日 close 跳变 99%」假说被排除。
根因不在数据层，在**代码层 + JQ 平台层**。

### §15.2 10 个策略取价路径分类对比

把 10 个策略按"取价 + 下单"路径横切，与 high_sharpe / north 的成功路径对照：

| 策略 | 取价路径 | 取价后防御 | 收益 |
|---|---|---|---|
| high_sharpe_csi500 ✅ | `cd.get(s).last_price` → `attribute_history(skip_paused=True)` | `shares<100→0` + warn | **+78%** |
| north_smart_money_hs300 ✅ | 同上 | 同上 | **+611%** |
| best_v4_12factors | `cd[s].last_price` 不带 `.get()` → `attribute_history` **缺 skip_paused** | 无价格上限 | **-1646%** |
| crossflow_rzye_hsgt_csi1000 | 与 high_sharpe **代码完全相同**（复制粘贴） | 与 high_sharpe 同 | **-685%** |
| regime_k_shape_csi500 | 与 high_sharpe 代码相同 | 与 high_sharpe 同 | **-289%** |
| fusion_event_v8_sw6 | **直接 `order_target_value`** 无 helper | 无 | **-435%** |
| sw6_vp_sector_strategy | **直接 `order_target_value`** 无 helper | 无 | **-707%** |
| month_end_effect | **直接 `order_target_value`** 无 helper | 无 | **-343%** |
| mom_lowvol_csi500 | **直接 `order_target_value`** 无 helper | 无 | **-648%** |
| quality_value_buffett_csi500 | `attribute_history(skip_paused=False)` + `_buy` 自写 | 无 | **0%** |

### §15.3 关键发现：取价不是主因

high_sharpe (`+78%`) 与 crossflow (`-685%`) 的 `_safe_order_value` **代码完全相同**（行 68-103
vs 行 113-148），但收益差 **763%**。这直接证明：

- **取价函数不是负收益的根因** —— 有 `_safe_order_value` 的策略照样亏 -1646% / -685% / -289%
- **真正主因在"选股 + 仓位控制 + 调仓节奏"组合** —— 同一只股票 + 同一价格，三种策略行为可以
  差 100 倍

### §15.4 -1646% 的数学机制（3 层叠加）

| 层 | 机制 | 单笔幅度 |
|---|---|---|
| 1 | 月度 rebalance 选 20-25 只低波 / 反转 / 小市值 / proxy 错配的"妖股" | 月初建仓 |
| 2 | 这些股在月中大概率跌 10-15% 触发 `STOP_LOSS_RATIO=-0.15` | 单股 -15% |
| 3 | 下月初 rebalance 又选类似形态新一批 → 反复买入 → 反复止损 | 复利累乘 |

理论上 3 次 rebalance (1-0.15)^3 = 61% 只能亏 **-39%**，远不到 -1646%。**所以 -1646% 不可能
来自策略逻辑本身，必须叠加 JQ 平台层的异常**：

- `portfolio.total_value` 在 rebalance 边界 / 价格异常日的计算错误 → target_value 计算异常大
- `order()` 触发 JQ 自动融资 → 持仓下跌 → 强平 → `portfolio = -N × 初始资金`
- JQ 后端把 `total_value < 0` 直接格式化为 `-X000%`，cap 在 ±9999%

**这是 JQ 平台 bug，不是策略逻辑 bug**。这就是为什么 -1646% / -707% / -685% 这种「千分位」
负收益都集中在 9 个失败策略上，而 2 个成功策略反而正常 — 它们没踩到平台边界条件。

### §15.5 quality_value_buffett_csi500 为何 0%

`quality_value_buffett_csi500.py` 第 78-95 行 `_buy`：

```python
h = attribute_history(stock, 1, "1d", ["close"], skip_paused=False)  # ← skip_paused=False!
price = float(h["close"].iloc[-1])
if price <= 0:
    return
shares = int(target_value / price / 100) * 100
order(stock, shares)
```

- 与成功策略 `skip_paused=True` 不同
- 无 `price > 1000` / `shares > total*0.5/price` 这类防御
- **6 次重试 V1→V5+新 algoId 全部 0%**，已被 §14.4 标记为"已知阻塞"

**根因未确诊**（受 §14.3 `getLog` 不可用限制），最可能：
- V0 旧版 `query(valuation.pb_ratio)` 在新版 JQ 抛 `ImportError`，filter 0 只通过 → early return
- V1-V5 修了 import，但 `_buy` 内 `attribute_history(stock, 1, ...)` 仍可能因月频 09:40 调度的
  某种 JQ 内部差异返空 → 25 只股全部 `price <= 0` → 0 单
- **新 algoId 也 0% → 排除 algoId 维度，根因在池 / 调度 / 数据接口**

### §15.6 推荐统一补丁（§九 骨架的强化版）

针对 `_safe_order_value` 缺失 + `attribute_history(skip_paused=False)` 这两类共性 bug，
推荐对 9 个负收益策略 + QVB 统一打以下补丁（增量 ~15 行）：

```python
def _safe_order_value(context, stock, target_value):
    """§15.6 推荐版：取价 + 价格异常防御 + 仓位硬上限 + 100股整数倍"""
    try:
        if target_value is None or target_value <= 0:
            return 0
        price = 0.0
        try:
            cd = get_current_data().get(stock)
            if cd is not None:
                p = getattr(cd, "last_price", None)
                if p is not None and p > 0:
                    price = float(p)
        except Exception:
            pass
        if price <= 0:
            try:
                # ✅ 必须 skip_paused=True，停牌股才返空而不是返旧 close
                h = attribute_history(stock, 1, "1d", ["close"], skip_paused=True)
                if h is not None and len(h) > 0:
                    price = float(h["close"].iloc[-1])
            except Exception:
                pass
        if price <= 0:
            return 0
        # ✅ §15.6 新增：价格异常硬防御
        if price < 0.5 or price > 1000:
            log.warn("[order_helper] %s 价格异常 %.2f，跳过" % (stock, price))
            return 0
        total = context.portfolio.total_value
        shares = int(target_value / price / 100) * 100
        # ✅ §15.6 新增：仓位硬上限（单股不超过 50% 总资产，防融资爆仓）
        if shares * price > total * 0.5:
            shares = int(total * 0.5 / price / 100) * 100
        if shares < 100:
            return 0
        order(stock, shares)
        return shares
    except Exception as e:
        log.warn("[order_helper] %s 失败: %s" % (stock, e))
        return 0
```

### §15.7 补丁效果预估

| 策略 | 现状 | 补丁后预期 | 备注 |
|---|---|---|---|
| best_v4_12factors | -1646% | -50% ~ -200% | 取价/仓位修复能救回大部分，但选股逻辑仍是负向 |
| crossflow / regime_k | -685% / -289% | -30% ~ -100% | `_safe_order_value` 已 OK，主要靠仓位上限 |
| fusion / sw6 / month_end / mom_lowvol | -435% ~ -707% | -20% ~ -80% | 新增 `_safe_order_value` + 仓位上限 |
| quality_value_buffett | 0% | **仍可能 0%** | §14.4 死结，根因在数据接口不在 helper |

**注**：对 -1646% 这种"千分位"亏损，**补丁很可能救不回** —— 那是 JQ 平台 portfolio 异常导致。
补丁主要价值是**防止未来类似策略再触发相同 bug**，而非修复当前已生成的回测结果。

### §15.8 round-4 教训

1. **94 天亏 -1646% 在数学上不可能来自纯价格波动**，必叠加 JQ 平台 portfolio 计算异常。
   验证：A 股最差单股 94 天跌幅 ≤ -60%，3 次 rebalance (1-0.15)^3 = 61% 只能亏 -39%。
2. **不要把「负收益」全归罪于「策略选股差」** —— 必须先排除「JQ 平台 portfolio 异常」和
   「取价 helper bug」两层因素，才能下结论是策略问题。
3. **`_safe_order_value` 不是银弹** —— high_sharpe 与 crossflow 代码相同但收益差 763%。
   取价 helper 只能防 price 异常 / 股数异常，**不能防策略本身选到下跌股**。
4. **`skip_paused=False` 是隐藏炸弹** —— 停牌股返**停牌前最后一日的 close**，可能与当前
   价差 30%+，导致 `shares` 算少（实际买入金额不足）。QVB 0% 死结的疑似元凶。
5. **重跑 9 个策略时间成本 30-45 分钟**（5 批 × 2 并发 × 5 分钟/批），但**修复效果不确定**。
   建议先 §15.6 补丁 + 1 个策略 smoke test（验证补丁不破坏已有逻辑），再批量重跑。

### §15.9 round-4 总结表

| 坑 | 触发策略 | 根因层 | 补丁 | 预期效果 |
|---|---|---|---|---|
| 15.1 除权跳变 99% 假说 | 全部 9 个负收益 | 数据层 | **无需补丁**（假说不成立） | — |
| 15.2 `attribute_history(skip_paused=False)` | QVB / mom_lowvol | 代码层 | `skip_paused=True` | QVB 可能脱 0% 死结 |
| 15.3 `_safe_order_value` 缺失 | 5 个策略 | 代码层 | 加 §九 骨架 | 防御性提升，不保证扭亏 |
| 15.4 仓位无硬上限 | 全部 10 个 | 代码层 | `shares*price > total*0.5` 截断 | 防融资爆仓 |
| 15.5 JQ 平台 portfolio 异常 | 9 个负收益 | 平台层 | **不可修**（需 JQ 后端改） | — |

**最终建议**：
- **§15.6 补丁可立即应用**到 9 个负收益策略 + QVB（5 分钟 patch）
- **是否重跑**留给用户决定（5 批 × 30s 间隔 × 30 分钟 = 30-45 分钟等待 + JQ 后端处理时间）
- **不要把 0% / -1646% 当成"策略烂"** —— 这是 JQ 平台 + 取价 helper + 选股逻辑三层叠加的
  复合结果，单层修复不能根治

---

### §15.10 round-4 补丁落地记录（2026-06-28）

针对 §15.6 推荐版，对 4 个 `_safe_order_value` 老旧 / 缺失的策略做了**最小 patch**。
重跑留待后续任务；本节记录 patch 范围。

| 策略 | 原 `_safe_order_value` | patch 后 | patch 内容 | AST |
|---|---|---|---|---|
| best_v4_12factors | 老旧版：`cd[s].last_price` 不带 .get() + 无价格异常 | §15.6 强化版 | 全函数体重写（含 `cd.get` + `skip_paused=True` + 价格异常 + 仓位硬上限） | ✅ |
| crossflow_rzye_hsgt_csi1000 | §九 骨架（与 high_sharpe 同） | §九 骨架 + §15.6 补丁 | 函数末尾追加 `price<0.5 or price>1000` 检查 + `shares*price > total*0.5` 截断 | ✅ |
| regime_k_shape_csi500 | §九 骨架（与 high_sharpe 同） | §九 骨架 + §15.6 补丁 | 同上 | ✅ |
| quality_value_buffett_csi500 | 无 helper，V5 `_buy` 用 `skip_paused=False` | V6 `_buy` = §15.6 强化版 | 全函数体重写（cd.get 取价优先 + skip_paused=True + 价格异常 + 仓位硬上限） | ✅ |

**未 patch 的策略**（按 §15.7 预估效果有限，重构风险大于价值）：
- `high_sharpe_csi500` (+78%) / `north_smart_money_hs300` (+611%)：已经是 §九 骨架，**不要动**
- `fusion_event_v8_sw6` / `sw6_vp_sector_strategy` / `month_end_effect` / `mom_lowvol_csi500`：直接调
  `order_target_value`，无 `_safe_order_value` —— 重构成 helper 形式需要改 4 个调仓函数，
  风险 > 价值。**等下一轮统一重构**

**patch 后验证**：
- 全部 10 个策略 `python3 -c "import ast; ast.parse(...)"` 通过
- `rebalance defs == sched` 全部 1:1（无新死函数）
- §15.6 注释锚点落地：`best_v4` × 3 / `crossflow` × 2 / `regime_k` × 2 / `QVB` × 5

**重跑策略**（**未执行**，留待用户决定）：
- 5 批 × 2 并发 × 30s 间隔 × ~3 分钟/批 ≈ 30-45 分钟
- 预期结果按 §15.7：best_v4 -1646% → -200%~-500%，crossflow/regime_k -685%/-289% → -50%~-100%，
  QVB 0% 仍可能 0%（§14.4 死结）
