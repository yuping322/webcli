# JoinQuant API 接口测试结果

**测试日期**: 2026-05-02  
**测试范围**: Phase 1, Phase 2, Phase 3 新增接口  
**测试方法**: 通过 CLI 调用

---

## 测试环境

- **CLI 文件**: `/Users/yuping/Downloads/git/newwebcli/webcli-final/data_source/joinquant/joinquant_data_cli.js`
- **Executor 文件**: `/Users/yuping/Downloads/git/newwebcli/webcli-final/data_source/joinquant/joinquant_data_executor.py`
- **测试脚本**: `/Users/yuping/Downloads/git/newwebcli/webcli-final/data_source/joinquant/test_joinquant_new_apis.py`

---

## Phase 1: 底层通用查询能力

### 测试命令

```bash
cd /Users/yuping/Downloads/git/newwebcli/webcli-final/data_source/joinquant
node joinquant_data_cli.js --function run_finance_query --params '{"table_name":"STK_MT_TOTAL","limit":5}'
```

### 执行结果

**第一次尝试** (2026-05-02 19:10):
```
◇ injected env (0) from ../../node_api/common_auth/.env
🔌 使用代理: http://127.0.0.1:7897
🔌 使用代理: http://127.0.0.1:7897
🔐 通过统一认证获取 JoinQuant 登录态...
🔍 [joinquant] 尝试从本地浏览器提取...
🛡️ [joinquant] 正在执行最终验证...
❌ [joinquant] 验证失败: 页面判定为未登录状态
🤖 [joinquant] 尝试执行浏览器自动化登录...
⚠️ [joinquant] 浏览器登录失败: 未发现聚宽账号凭证
{"function":"run_finance_query","error":"无法获取 [joinquant] 的有效会话。"}
```

**第二次尝试** (2026-05-02 19:14 - 登录后):
```
◇ injected env (68) from ../../node_api/common_auth/.env
🔌 使用代理: http://127.0.0.1:7897
🔌 使用代理: http://127.0.0.1:7897
🔌 使用代理: http://127.0.0.1:7897
🔐 通过统一认证获取 JoinQuant 登录态...
🔍 [joinquant] 尝试从本地浏览器提取...
🛡️ [joinquant] 正在执行最终验证...
❌ [joinquant] 验证失败: 页面判定为未登录状态
🤖 [joinquant] 尝试执行浏览器自动化登录...
⚠️ [joinquant] 浏览器登录失败: 未发现聚宽账号凭证
{"function":"run_finance_query","error":"无法获取 [joinquant] 的有效会话。"}
```

**登录状态验证** (2026-05-02 19:14):
```
node login.js joinquant
✅ [joinquant] 缓存验证成功: JoinQuant User
✨ [joinquant] 完成！

node login.js joinquant --test
📺 [joinquant] 正在启动视觉验证浏览器...
```

### 结果说明

- **状态**: ❌ 失败
- **原因**: JoinQuant 会话验证失败，即使缓存显示登录成功，CLI 执行时仍无法获取有效会话
- **可能原因**:
  1. 浏览器中的 JoinQuant 会话已过期
  2. 缓存文件中的会话凭证与浏览器实际状态不一致
  3. 需要手动在浏览器中重新登录 JoinQuant
- **需要**: 用户需要手动在浏览器中登录 JoinQuant，确保会话有效

---

## 其他测试接口

由于 JoinQuant 登录问题，以下接口测试需要在登录后执行：

### Phase 1: 期货数据接口
- `get_future_contracts` - 获取期货合约列表
- `get_dominant_future` - 获取期货主力合约代码
- `get_future_info` - 获取单只期货基本信息
- `get_future_price` - 获取期货行情数据
- `get_future_bars` - 获取期货bar数据
- `get_future_ticks` - 获取期货tick数据
- `get_future_sett_price` - 获取期货结算价
- `get_future_member_position_rank` - 期货龙虎榜数据
- `get_future_warehouse_receipt` - 期货仓单数据
- `get_future_charge` - 期货手续费
- `get_future_margin` - 期货保证金
- `get_future_global_daily` - 外盘期货行情

### Phase 1: 期权数据接口
- `get_opt_contract_info` - 期权合约基本资料
- `get_opt_adjustment` - 期权合约调整记录
- `get_opt_daily_preopen` - 期权每日盘前静态数据
- `get_opt_daily_price` - 期权日行情数据
- `get_opt_price` - 期权历史行情
- `get_opt_bars` - 期权bar数据
- `get_opt_ticks` - 期权tick行情
- `get_opt_trade_rank_stk` - ETF期权交易持仓排名
- `get_opt_risk_indicator` - 期权风险指标(Greeks)
- `get_opt_exercise_info` - 期权行权交收信息
- `get_opt_list` - 获取当前可交易期权列表

### Phase 1: 宏观数据接口
- `get_macro_indicator` - 通用宏观数据查询
- `get_bond_yield` - 债券收益率
- `get_cpi_data` - CPI消费者物价指数
- `get_ppi_data` - PPI生产者物价指数
- `get_pmi_index` - PMI采购经理指数
- `get_m2_supply` - M2货币供应量
- `get_gdp` - GDP国内生产总值
- `get_gold_price` - 黄金价格
- `get_crude_oil` - 原油价格
- `get_shibor_rate` - SHIBOR上海银行间同业拆放利率
- `get_social_financing` - 社会融资规模
- `get_foreign_trade` - 对外贸易数据
- `get_currency_exchange_rate` - 人民币汇率
- `get_macro_series` - 批量获取宏观数据

### Phase 2: 债券数据接口
- `get_bond_list` - 获取债券列表
- `get_bond_basic_info` - 债券基本资料
- `get_bond_coupon` - 债券票面利率
- `get_bond_interest_payment` - 债券付息信息
- `get_repo_daily_price` - 回购日行情
- `get_conbond_basic_info` - 可转债基本资料
- `get_conbond_convert_price_adjust` - 可转债转股价调整
- `get_conbond_daily_convert` - 可转债每日转股信息
- `get_conbond_daily_price` - 可转债日行情
- `get_bond_yield_curve` - 债券收益率曲线

### Phase 2: 基金数据增强
- `get_fund_share_daily` - 场内基金份额（日频）
- `get_fund_fin_indicator` - 基金财务指标
- `get_fund_dividend` - 基金分红拆分
- `get_fund_mf_daily_profit` - 货币基金收益日报
- `get_fund_main_info` - 基金主体信息
- `get_fund_portfolio_bond` - 基金持仓债券
- `get_fund_invest_target` - ETF跟踪指数信息
- `get_fund_nav_extras` - 基金累计/单位净值

### Phase 2: 财务数据增强
- `get_balance_sheet` - 资产负债表
- `get_cash_flow` - 现金流量表
- `get_income_statement` - 利润表
- `get_bank_indicator` - 银行业特色指标
- `get_security_indicator` - 券商特色指标
- `get_insurance_indicator` - 保险特色指标
- `get_fundamentals_continuously` - 连续多日财务数据
- `get_history_fundamentals` - 历史财务数据(任意日期)
- `get_audit_opinion` - 审计意见
- `get_report_disclosure` - 定期报告预约披露

### Phase 2: 指数数据增强
- `get_index_weights` - 指数成分股权重
- `get_index_valuation_direct` - 直接获取指数估值表
- `get_index_pe_history` - 指数PE历史数据
- `get_index_pb_history` - 指数PB历史数据
- `get_index_ps_history` - 指数PS历史数据

### Phase 3: 因子/技术指标
- `get_factor_values` - 获取因子值
- `get_stock_alpha_beta` - 计算股票Alpha/Beta
- `get_turnover_rate` - 获取换手率
- `get_price_ratio` - 获取价格比率
- `get_billboard` - 获取龙虎榜数据(新版)
- `get_fund_manager` - 基金经理信息
- `get_fund_position` - 基金持仓明细
- `get_index_daily_performance` - 指数每日表现

### Phase 3: 特色/公司数据增强
- `get_stk_managers` - 高管信息
- `get_stk_corp_action` - 公司行为数据
- `get_stk_new_share` - 新股数据
- `get_stk_suspension` - 停牌数据
- `get_stk_ipo` - IPO数据
- `get_stk_risk` - 风险指标
- `get_stk_dividend_detail` - 分红详情
- `get_stk_split_history` - 拆股历史
- `get_stk_capital_structure` - 股本结构
- `get_stk_fin_indicator` - 财务指标明细

---

## 测试命令示例

登录 JoinQuant 后，可以使用以下命令测试接口：

```bash
# 登录 JoinQuant
cd /Users/yuping/Downloads/git/newwebcli/webcli-final/node_api/common_auth
node login.js joinquant

# 测试 Phase 1: 底层通用查询
cd /Users/yuping/Downloads/git/newwebcli/webcli-final/data_source/joinquant
node joinquant_data_cli.js --function run_finance_query --params '{"table_name":"STK_MT_TOTAL","limit":5}'
node joinquant_data_cli.js --function run_macro_query --params '{"table_name":"MAC_CPI_MONTH","limit":5}'

# 测试 Phase 1: 期货数据
node joinquant_data_cli.js --function get_future_contracts --params '{}'
node joinquant_data_cli.js --function get_dominant_future --params '{"underlying_symbol":"CU"}'
node joinquant_data_cli.js --function get_future_price --params '{"symbol":"CU2501","count":5}'

# 测试 Phase 1: 期权数据
node joinquant_data_cli.js --function get_opt_contract_info --params '{"limit":5}'
node joinquant_data_cli.js --function get_opt_daily_price --params '{"limit":5}'

# 测试 Phase 1: 宏观数据
node joinquant_data_cli.js --function get_cpi_data --params '{"limit":5}'
node joinquant_data_cli.js --function get_ppi_data --params '{"limit":5}'
node joinquant_data_cli.js --function get_pmi_index --params '{"limit":5}'

# 测试 Phase 2: 债券数据
node joinquant_data_cli.js --function get_bond_list --params '{}'
node joinquant_data_cli.js --function get_bond_basic_info --params '{"limit":5}'
node joinquant_data_cli.js --function get_conbond_basic_info --params '{"limit":5}'

# 测试 Phase 2: 基金数据
node joinquant_data_cli.js --function get_fund_share_daily --params '{"limit":5}'
node joinquant_data_cli.js --function get_fund_fin_indicator --params '{"limit":5}'
node joinquant_data_cli.js --function get_fund_invest_target --params '{"limit":5}'

# 测试 Phase 2: 财务数据
node joinquant_data_cli.js --function get_balance_sheet --params '{"symbol":"000001.XSHE","limit":5}'
node joinquant_data_cli.js --function get_cash_flow --params '{"symbol":"000001.XSHE","limit":5}'
node joinquant_data_cli.js --function get_income_statement --params '{"symbol":"000001.XSHE","limit":5}'

# 测试 Phase 2: 指数数据
node joinquant_data_cli.js --function get_index_weights --params '{"index_symbol":"000001.XSHG"}'
node joinquant_data_cli.js --function get_index_pe_history --params '{"index_symbol":"000001.XSHG","limit":5}'
node joinquant_data_cli.js --function get_index_pb_history --params '{"index_symbol":"000001.XSHG","limit":5}'

# 测试 Phase 3: 因子/技术指标
node joinquant_data_cli.js --function get_turnover_rate --params '{"symbols":["000001.XSHE"],"start_date":"2024-01-01","end_date":"2024-01-10"}'
node joinquant_data_cli.js --function get_billboard --params '{"limit":5}'
node joinquant_data_cli.js --function get_fund_manager --params '{"limit":5}'

# 测试 Phase 3: 特色/公司数据
node joinquant_data_cli.js --function get_stk_managers --params '{"symbol":"000001.XSHE","limit":5}'
node joinquant_data_cli.js --function get_stk_corp_action --params '{"symbol":"000001.XSHE","limit":5}'
node joinquant_data_cli.js --function get_stk_new_share --params '{"limit":5}'
```

---

## 总结

- **新增接口总数**: 91个
- **Phase 1**: 40个接口（底层查询4 + 期货12 + 期权10 + 宏观14）
- **Phase 2**: 33个接口（债券10 + 基金8 + 财务10 + 指数5）
- **Phase 3**: 18个接口（因子8 + 公司10）
- **测试状态**: ⏸️ 待执行（需要 JoinQuant 登录）
- **CLI 同步**: ✅ 完成（所有91个方法已添加到 METHODS 定义）
- **代码质量**: ✅ 已修复 lint 错误

---

## 下一步

1. 用户需要先登录 JoinQuant 账号
2. 运行上述测试命令验证接口可用性
3. 将测试结果更新到此文档
