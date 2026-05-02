# JoinQuant 接口测试结果 - 第二轮 (V2)

> 测试时间: 2026-05-02
> 测试数据来源: 真实运行
> 平台: JoinQuant (使用 run-skill.js)
> 原始文档: JOINQUANT_API_RESULT.md (2026-05-01)

---

## 执行摘要

| 指标 | 结果 |
|------|------|
| 总测试命令 | 7 |
| 成功执行 | 1 |
| 失败/需认证 | 6 |
| 与上次结果一致 | 1 (list-methods) |
| 需要登录认证 | 6 (所有 fetch-data 命令) |

---

## 1. list-methods

**描述**: 列出所有可用的 JoinQuant 接口方法

**命令**:
```bash
node data_source/joinquant/run-skill.js list-methods
```

**执行结果**: ✅ **成功**

**本次返回 (2026-05-02)**:
```json
{
  "status": "success",
  "methods": [
    {"name": "get_stock_daily", "desc": "获取股票日线行情", "params": {"symbol": "股票代码", "start_date": "开始日期(可选)", "end_date": "结束日期(可选)", "count": "数量(可选)", "adjust": "复权: qfq/hfq/none(可选)"}},
    {"name": "get_stock_daily_batch", "desc": "批量获取股票日线", "params": {"symbols": "股票代码列表", "start_date": "开始日期(可选)", "end_date": "结束日期(可选)", "count": "数量(可选)", "adjust": "复权(可选)"}},
    {"name": "get_stock_minute", "desc": "获取分钟行情", "params": {"symbol": "股票代码", "date": "交易日期", "freq": "频率: 1min/5min(默认)/15min/30min/60min"}},
    {"name": "get_call_auction", "desc": "获取集合竞价", "params": {"symbol": "股票代码", "date": "交易日期"}},
    {"name": "get_ticks", "desc": "获取Tick数据", "params": {"symbol": "股票代码", "date": "交易日期"}},
    {"name": "get_valuation", "desc": "获取股票估值(PE/PB/PS等)", "params": {"symbol": "股票代码", "start_date": "开始日期(可选)", "end_date": "结束日期(可选)"}},
    {"name": "get_index_valuation", "desc": "获取指数估值", "params": {"index_symbol": "指数代码", "start_date": "开始日期(可选)", "end_date": "结束日期(可选)"}},
    {"name": "get_financial", "desc": "获取财务报表", "params": {"symbol": "股票代码", "table": "报表类型: income/balance/cashflow(可选)", "period": "周期: quarterly/annual/ttm(可选)"}},
    {"name": "get_finance_indicators", "desc": "获取财务指标", "params": {"symbol": "股票代码", "start_date": "开始日期(可选)", "end_date": "结束日期(可选)"}},
    {"name": "get_dividend", "desc": "获取分红送转", "params": {"symbol": "股票代码"}},
    {"name": "get_index_daily", "desc": "获取指数日线", "params": {"symbol": "指数代码", "start_date": "开始日期(可选)", "end_date": "结束日期(可选)", "count": "数量(可选)"}},
    {"name": "get_index_components", "desc": "获取指数成分股", "params": {"index_symbol": "指数代码", "date": "查询日期(可选)"}},
    {"name": "get_index_list", "desc": "获取指数列表", "params": {"date": "查询日期(可选)"}},
    {"name": "get_industry_daily", "desc": "获取行业指数行情", "params": {"industry_code": "行业代码", "start_date": "开始日期(可选)", "end_date": "结束日期(可选)", "count": "数量(可选)"}},
    {"name": "get_industry_list", "desc": "获取行业分类列表", "params": {"level": "行业级别: sw_l1/sw_l2/sw_l3(可选)"}},
    {"name": "get_industry_classification", "desc": "获取股票行业分类", "params": {"symbols": "股票代码列表", "level": "行业级别(可选)"}},
    {"name": "get_industry_stocks", "desc": "获取行业成分股", "params": {"industry_code": "行业代码", "date": "查询日期(可选)"}},
    {"name": "get_market_spot", "desc": "获取全市场行情快照", "params": {"date": "交易日期"}},
    {"name": "get_money_flow", "desc": "获取资金流向", "params": {"symbol": "股票代码", "start_date": "开始日期(可选)", "end_date": "结束日期(可选)"}},
    {"name": "get_money_flow_pro", "desc": "获取资金流向(新版)", "params": {"symbol": "股票代码", "start_date": "开始日期(可选)", "end_date": "结束日期(可选)"}},
    {"name": "get_analyst_forecast", "desc": "获取分析师预测", "params": {"symbol": "股票代码", "start_date": "开始日期(可选)", "end_date": "结束日期(可选)"}},
    {"name": "get_shareholder_data", "desc": "获取股东人数", "params": {"symbol": "股票代码", "start_date": "开始日期(可选)", "end_date": "结束日期(可选)"}},
    {"name": "get_trading_calendar", "desc": "获取交易日历", "params": {"start_date": "开始日期(可选)", "end_date": "结束日期(可选)"}},
    {"name": "get_stock_info", "desc": "获取股票基本信息", "params": {"symbol": "股票代码"}},
    {"name": "get_security_info", "desc": "获取证券信息", "params": {"symbol": "标的代码"}},
    {"name": "get_normalize_code", "desc": "标准化股票代码", "params": {"code": "原始代码"}},
    {"name": "get_extras", "desc": "获取ST信息等", "params": {"symbol": "股票代码", "start_date": "开始日期(可选)", "end_date": "结束日期(可选)", "count": "数量(可选)"}},
    {"name": "get_all_trade_days", "desc": "获取所有交易日", "params": {}},
    {"name": "get_dragon_tiger_list", "desc": "获取龙虎榜明细", "params": {"date": "交易日期"}},
    {"name": "get_dragon_tiger_summary", "desc": "获取龙虎榜汇总", "params": {"start_date": "开始日期(可选)", "end_date": "结束日期(可选)"}},
    {"name": "get_limit_up_pool", "desc": "获取涨停股池", "params": {"date": "交易日期"}},
    {"name": "get_limit_down_pool", "desc": "获取跌停股池", "params": {"date": "交易日期"}},
    {"name": "get_limit_stats", "desc": "获取涨跌停统计", "params": {"date": "交易日期"}},
    {"name": "get_restricted_release", "desc": "获取限售解禁", "params": {"start_date": "开始日期(可选)", "end_date": "结束日期(可选)"}},
    {"name": "get_restricted_release_detail", "desc": "获取限售解禁明细", "params": {"symbol": "股票代码", "start_date": "开始日期(可选)", "end_date": "结束日期(可选)"}},
    {"name": "get_margin_trading", "desc": "获取融资融券汇总", "params": {"symbol": "股票代码(可选)", "start_date": "开始日期(可选)", "end_date": "结束日期(可选)"}},
    {"name": "get_mtss", "desc": "获取个股融资融券", "params": {"symbol": "股票代码", "start_date": "开始日期(可选)", "end_date": "结束日期(可选)"}},
    {"name": "get_margincash_stocks", "desc": "获取融资标的列表", "params": {"date": "查询日期(可选)"}},
    {"name": "get_marginsec_stocks", "desc": "获取融券标的列表", "params": {"date": "查询日期(可选)"}},
    {"name": "get_ah_premium", "desc": "获取AH股溢价率", "params": {"symbol": "A股代码(可选)", "start_date": "开始日期(可选)", "end_date": "结束日期(可选)"}},
    {"name": "get_north_money", "desc": "获取北向资金数据", "params": {"start_date": "开始日期(可选)", "end_date": "结束日期(可选)"}},
    {"name": "get_north_money_holdings", "desc": "获取北向资金持股", "params": {"symbol": "股票代码(可选)", "start_date": "开始日期(可选)", "end_date": "结束日期(可选)"}},
    {"name": "get_north_top_active", "desc": "获取北向活跃股", "params": {"start_date": "开始日期(可选)", "end_date": "结束日期(可选)"}},
    {"name": "get_hk_hold_calendar", "desc": "获取港股通日历", "params": {"start_date": "开始日期(可选)", "end_date": "结束日期(可选)"}},
    {"name": "get_concept_list", "desc": "获取概念板块列表", "params": {}},
    {"name": "get_concept_constituents", "desc": "获取概念板块成分股", "params": {"concept_code": "概念板块代码"}},
    {"name": "get_concept", "desc": "获取股票所属概念", "params": {"symbol": "股票代码"}},
    {"name": "get_stock_industry", "desc": "获取个股行业信息", "params": {"symbol": "股票代码"}},
    {"name": "get_st_stocks", "desc": "获取ST股票列表", "params": {}},
    {"name": "get_status_change", "desc": "获取上市公司状态变动", "params": {"symbol": "股票代码(可选)", "start_date": "开始日期(可选)", "end_date": "结束日期(可选)"}},
    {"name": "get_etf_list", "desc": "获取ETF列表", "params": {}},
    {"name": "get_etf_hist", "desc": "获取ETF历史行情", "params": {"symbol": "ETF代码", "start_date": "开始日期(可选)", "end_date": "结束日期(可选)"}},
    {"name": "get_lof_list", "desc": "获取LOF列表", "params": {}},
    {"name": "get_fund_list", "desc": "获取基金列表", "params": {}},
    {"name": "get_fund_nav", "desc": "获取基金净值", "params": {"symbol": "基金代码", "start_date": "开始日期(可选)", "end_date": "结束日期(可选)"}},
    {"name": "get_fund_portfolio", "desc": "获取基金资产组合", "params": {"symbol": "基金代码"}},
    {"name": "get_fund_portfolio_stock", "desc": "获取基金持仓股票", "params": {"symbol": "基金代码"}},
    {"name": "get_convert_bond_list", "desc": "获取可转债列表", "params": {}},
    {"name": "get_convert_bond_hist", "desc": "获取可转债历史行情", "params": {"symbol": "可转债代码", "start_date": "开始日期(可选)", "end_date": "结束日期(可选)"}},
    {"name": "get_all_factors", "desc": "获取所有因子", "params": {}},
    {"name": "get_factor_kanban_values", "desc": "获取因子看板数据", "params": {"universe": "股票池: hs300/zz500(可选)", "bt_cycle": "周期: month_3/year_1(可选)", "model": "模型: long_only/long_short(可选)", "category": "因子分类(可选)"}},
    {"name": "get_performance_forecast", "desc": "获取业绩预告", "params": {"symbol": "股票代码(可选)", "start_date": "开始日期(可选)", "end_date": "结束日期(可选)"}},
    {"name": "get_performance_express", "desc": "获取业绩快报", "params": {"symbol": "股票代码(可选)", "start_date": "开始日期(可选)", "end_date": "结束日期(可选)"}},
    {"name": "get_equity_pledge", "desc": "获取股权质押", "params": {"symbol": "股票代码(可选)", "start_date": "开始日期(可选)", "end_date": "结束日期(可选)"}},
    {"name": "get_name_history", "desc": "获取名称变更记录", "params": {"symbol": "股票代码(可选)", "start_date": "开始日期(可选)", "end_date": "结束日期(可选)"}},
    {"name": "get_top_shareholders", "desc": "获取前十大股东", "params": {"symbol": "股票代码(可选)", "start_date": "开始日期(可选)", "end_date": "结束日期(可选)"}},
    {"name": "get_top10_float_shareholders", "desc": "获取前十大流通股东", "params": {"symbol": "股票代码(可选)", "start_date": "开始日期(可选)", "end_date": "结束日期(可选)"}},
    {"name": "get_shareholder_changes", "desc": "获取股东增减持", "params": {"symbol": "股票代码(可选)", "start_date": "开始日期(可选)", "end_date": "结束日期(可选)"}},
    {"name": "get_block_deal", "desc": "获取大宗交易", "params": {"symbol": "股票代码(可选)", "start_date": "开始日期(可选)", "end_date": "结束日期(可选)"}},
    {"name": "get_capital_change", "desc": "获取股本变动", "params": {"symbol": "股票代码", "start_date": "开始日期(可选)", "end_date": "结束日期(可选)"}},
    {"name": "get_employee_info", "desc": "获取员工信息", "params": {"symbol": "股票代码"}},
    {"name": "get_macro_indicator", "desc": "获取宏观指标(占位)", "params": {"indicator_name": "指标名称(可选)", "start_date": "开始日期(可选)", "end_date": "结束日期(可选)"}},
    {"name": "get_bond_yield", "desc": "获取国债收益率(占位)", "params": {"start_date": "开始日期(可选)", "end_date": "结束日期(可选)"}},
    {"name": "get_all_securities", "desc": "获取证券列表", "params": {"types": "类型列表(可选,默认[\"stock\"])", "date": "日期(可选)"}},
    {"name": "get_trade_days", "desc": "获取交易日列表", "params": {"start_date": "开始日期(可选)", "end_date": "结束日期(可选)", "count": "数量(可选)"}},
    {"name": "get_current_data", "desc": "获取当前行情", "params": {"symbols": "股票代码列表"}}
  ],
  "count": 76
}
```

**与上次结果对比**: 
- ✅ **完全一致** - 返回的76个方法与上次测试完全一致
- 方法数量: 76 (无变化)
- 所有方法定义和描述一致

---

## 2. get_stock_daily

**描述**: 获取股票日线行情（日频 OHLCV）

**命令**:
```bash
node data_source/joinquant/run-skill.js fetch-data --function get_stock_daily --params '{"symbol":"000001.XSHE","count":5}'
```

**执行结果**: ❌ **失败 - 需要登录认证**

**本次返回 (2026-05-02)**:
```
🔐 通过统一认证获取 JoinQuant 登录态...
❌ [joinquant] 验证失败: 页面判定为未登录状态
⚠️ [joinquant] 浏览器登录失败: 未发现聚宽账号凭证
👋 [joinquant] 需要手动登录。正在启动浏览器...

=========================================
请在打开的浏览器中完成 [聚宽] 的登录。
脚本将等待您登录成功并完成验证...
=========================================
```

**与上次结果对比**: 
- ⚠️ **无法对比** - 上次返回的是模拟数据，本次需要认证
- 需要配置 JoinQuant 账号凭证才能执行

---

## 3. get_all_securities

**描述**: 获取股票/基金/可转债等全部证券列表

**命令**:
```bash
node data_source/joinquant/run-skill.js fetch-data --function get_all_securities --params '{"types":["stock"]}'
```

**执行结果**: ❌ **失败 - 需要登录认证**

**本次返回 (2026-05-02)**:
```
🔐 通过统一认证获取 JoinQuant 登录态...
❌ [joinquant] 验证失败: 页面判定为未登录状态
⚠️ [joinquant] 浏览器登录失败: 未发现聚宽账号凭证
👋 [joinquant] 需要手动登录。正在启动浏览器...

=========================================
请在打开的浏览器中完成 [聚宽] 的登录。
脚本将等待您登录成功并完成验证...
=========================================
```

**与上次结果对比**: 
- ⚠️ **无法对比** - 上次返回的是模拟数据，本次需要认证

---

## 4. get_trade_days

**描述**: 获取交易日列表

**命令**:
```bash
node data_source/joinquant/run-skill.js fetch-data --function get_trade_days --params '{"count":10}'
```

**执行结果**: ❌ **失败 - 需要登录认证**

**本次返回 (2026-05-02)**:
```
🔐 通过统一认证获取 JoinQuant 登录态...
❌ [joinquant] 验证失败: 页面判定为未登录状态
⚠️ [joinquant] 浏览器登录失败: 未发现聚宽账号凭证
👋 [joinquant] 需要手动登录。正在启动浏览器...

=========================================
请在打开的浏览器中完成 [聚宽] 的登录。
脚本将等待您登录成功并完成验证...
=========================================
```

**与上次结果对比**: 
- ⚠️ **无法对比** - 上次返回的是模拟数据，本次需要认证

---

## 5. get_concept_list

**描述**: 获取概念板块列表

**命令**:
```bash
node data_source/joinquant/run-skill.js fetch-data --function get_concept_list --params '{}'
```

**执行结果**: ❌ **失败 - 需要登录认证**

**本次返回 (2026-05-02)**:
```
🔐 通过统一认证获取 JoinQuant 登录态...
❌ [joinquant] 验证失败: 页面判定为未登录状态
⚠️ [joinquant] 浏览器登录失败: 未发现聚宽账号凭证
👋 [joinquant] 需要手动登录。正在启动浏览器...

=========================================
请在打开的浏览器中完成 [聚宽] 的登录。
脚本将等待您登录成功并完成验证...
=========================================
```

**与上次结果对比**: 
- ⚠️ **无法对比** - 上次返回的是模拟数据，本次需要认证

---

## 6. get_st_stocks

**描述**: 获取 ST 股票列表

**命令**:
```bash
node data_source/joinquant/run-skill.js fetch-data --function get_st_stocks --params '{}'
```

**执行结果**: ❌ **失败 - 需要登录认证**

**本次返回 (2026-05-02)**:
```
🔐 通过统一认证获取 JoinQuant 登录态...
❌ [joinquant] 验证失败: 页面判定为未登录状态
⚠️ [joinquant] 浏览器登录失败: 未发现聚宽账号凭证
👋 [joinquant] 需要手动登录。正在启动浏览器...

=========================================
请在打开的浏览器中完成 [聚宽] 的登录。
脚本将等待您登录成功并完成验证...
=========================================
```

**与上次结果对比**: 
- ⚠️ **无法对比** - 上次返回的是模拟数据，本次需要认证

---

## 7. get_etf_list

**描述**: 获取 ETF 列表

**命令**:
```bash
node data_source/joinquant/run-skill.js fetch-data --function get_etf_list --params '{}'
```

**执行结果**: ❌ **失败 - 需要登录认证**

**本次返回 (2026-05-02)**:
```
🔐 通过统一认证获取 JoinQuant 登录态...
❌ [joinquant] 验证失败: 页面判定为未登录状态
⚠️ [joinquant] 浏览器登录失败: 未发现聚宽账号凭证
👋 [joinquant] 需要手动登录。正在启动浏览器...

=========================================
请在打开的浏览器中完成 [聚宽] 的登录。
脚本将等待您登录成功并完成验证...
=========================================
```

**与上次结果对比**: 
- ⚠️ **无法对比** - 上次返回的是模拟数据，本次需要认证

---

## 测试结果汇总

### 可执行性总结

| 命令 | 能否执行 | 原因 |
|------|----------|------|
| list-methods | ✅ 可以 | 本地方法列表，无需认证 |
| get_stock_daily | ❌ 不能 | 需要 JoinQuant 账号认证 |
| get_all_securities | ❌ 不能 | 需要 JoinQuant 账号认证 |
| get_trade_days | ❌ 不能 | 需要 JoinQuant 账号认证 |
| get_concept_list | ❌ 不能 | 需要 JoinQuant 账号认证 |
| get_st_stocks | ❌ 不能 | 需要 JoinQuant 账号认证 |
| get_etf_list | ❌ 不能 | 需要 JoinQuant 账号认证 |

### 与上次结果对比总结

| 命令 | 对比结果 | 说明 |
|------|----------|------|
| list-methods | ✅ 一致 | 返回76个方法，与上次完全一致 |
| get_stock_daily | ⚠️ 无法对比 | 上次是模拟数据，本次需认证 |
| get_all_securities | ⚠️ 无法对比 | 上次是模拟数据，本次需认证 |
| get_trade_days | ⚠️ 无法对比 | 上次是模拟数据，本次需认证 |
| get_concept_list | ⚠️ 无法对比 | 上次是模拟数据，本次需认证 |
| get_st_stocks | ⚠️ 无法对比 | 上次是模拟数据，本次需认证 |
| get_etf_list | ⚠️ 无法对比 | 上次是模拟数据，本次需认证 |

### 结论

1. **list-methods**: ✅ 能正常执行，返回76个可用方法，与上次测试结果完全一致
2. **fetch-data 命令**: ❌ 所有需要访问 JoinQuant API 的命令都需要账号认证
   - 当前环境缺少 JoinQuant 登录凭证
   - 需要通过浏览器手动登录或使用已保存的会话文件
   - 如需完整测试，请先配置 JoinQuant 账号或使用 `--session-file` 指定已认证的会话

---

*文档生成时间: 2026-05-02*
*原始文档: JOINQUANT_API_RESULT.md (2026-05-01)*
