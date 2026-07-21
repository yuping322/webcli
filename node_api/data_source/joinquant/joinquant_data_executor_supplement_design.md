# JoinQuant Executor 接口补充设计

## 现状
已有 14 类 87 个方法。核心缺口：期货/期权/债券完全缺失，宏观数据全部空实现，底层 run_query 未暴露。

## 补充总览（预计新增 ~120+ 接口）

| 类别 | 新增数 | 优先级 |
|------|--------|--------|
| A. 底层通用查询 | 3 | P0 |
| B. 期货数据 | 12 | P0 |
| C. 期权数据 | 10 | P0 |
| D. 债券数据 | 10 | P1 |
| E. 基金增强 | 8 | P1 |
| F. 财务增强 | 10 | P1 |
| G. 指数增强 | 5 | P1 |
| H. 宏观实现 | 14+ | P1 |
| I. 因子/技术指标 | 8 | P2 |
| J. 特色/公司数据 | 10 | P2 |

## 关键设计

### A. 底层通用查询（3个）
- `run_finance_query(table_name, filters, fields, limit)` - 通用 finance 库查询
- `run_macro_query(table_name, filters, fields, limit)` - 通用 macro 库查询
- `run_opt_query(table_name, filters, fields, limit)` - 通用 opt 库查询

CLI 以 `joinquant query --table XXX --filters ...` 暴露。

### B. 期货（12个）
- `get_dominant_future(underlying_symbol, dt)` - 主力合约
- `get_future_price/bars/ticks(symbol, ...)` - 期货行情
- `get_future_member_position_rank(code, rank_type, limit)` - 龙虎榜
- `get_future_warehouse_receipt(underlying_code, limit)` - 仓单
- `get_future_charge(code, limit)` / `get_future_margin(code, limit)` - 手续费/保证金
- `get_future_global_daily(symbol, start_date, end_date)` - 外盘

### C. 期权（10个）
- `get_opt_contract_info(code, limit)` - 合约资料
- `get_opt_daily_price(code, limit)` - 日行情
- `get_opt_risk_indicator(code, limit)` - Delta/Gamma/Vega/Theta/Rho
- `get_opt_trade_rank_stk(underlying_symbol, rank_type, limit)` - 交易持仓排名
- `get_opt_exercise_info(underlying_symbol, limit)` - 行权交收
- `get_opt_price/bars/ticks(symbol, ...)` - 行情

### D. 债券（10个）
- `get_bond_basic_info / get_bond_coupon / get_bond_interest_payment`
- `get_repo_daily_price(code, start_date, end_date)` - 回购行情
- `get_conbond_basic_info / get_conbond_convert_price_adjust / get_conbond_daily_convert`

### E. 基金增强（8个）
- `get_fund_share_daily(code, date, limit)` - 基金份额
- `get_fund_fin_indicator(code, limit)` - 财务指标
- `get_fund_dividend(code, limit)` - 分红拆分
- `get_fund_mf_daily_profit(code, limit)` - 货币基金收益
- `get_fund_portfolio_bond(code, limit)` - 持仓债券
- `get_fund_invest_target(code, limit)` - ETF跟踪指数

### F. 财务增强（10个）
- `get_balance_sheet / get_cash_flow / get_income_statement(symbol, statDate)` - 三大报表
- `get_bank_indicator / get_security_indicator / get_insurance_indicator` - 行业特色指标
- `get_fundamentals_continuously(symbol, fields, end_date, count, frequency)` - 连续财务
- `get_audit_opinion / get_report_disclosure` - 审计意见、预约披露

### G. 指数增强（5个）
- `get_index_weights(index_symbol, date)` - 成分股权重
- `get_index_valuation_direct(index_symbol, date)` - 直接获取指数估值表

### H. 宏观实现（14+）
将现有空实现全部替换为真实查询：
- CPI: `macro.MAC_CPI_MONTH`
- PPI: `macro.MAC_PPI_MONTH`
- PMI: `macro.MAC_PMI_MANUFACTURING_MONTH`
- M2: `macro.MAC_MONEY_SUPPLY_MONTH`
- GDP: `macro.MAC_GDP_YEAR`
- SHIBOR: `macro.MAC_LEND_RATE`
- 汇率: `macro.MAC_RMB_EXCHANGE_RATE`
- 外汇储备: `macro.MAC_GOLD_FOREIGN_RESERVE`
- 社会融资: `macro.MAC_SOCIAL_SCALE_FINANCE`
- 进出口: `macro.MAC_FOREIGN_TRADE_YEAR`

### I. 因子/技术指标（8个）
- `get_alpha101_factors(symbol, date)`
- `get_alpha191_factors(symbol, date)`
- `get_technical_indicator(symbol, indicator_name, start_date, end_date)`
- `get_factor_style_returns` / `get_factor_specific_returns` / `get_factor_cov`

### J. 特色/公司数据（10个）
- `get_stk_shares_frozen / get_stk_limited_shares_unlimit`
- `get_stk_management_info / get_stk_company_info / get_stk_list`
- `get_cctv_news / get_ycj_voice` - 舆情数据

## 实施建议

- **Phase 1（P0）**：底层 query 能力 + 期货 + 期权 + 宏观空实现落地
- **Phase 2（P1）**：债券 + 基金增强 + 财务增强 + 指数增强
- **Phase 3（P2）**：因子/技术指标 + 特色数据

每个新增方法在 `joinquant_data_cli.js` 的 `METHODS` 对象中同步注册，CLI 参数与 Python executor 签名保持一致。

## CLI 通用 query 命令设计

```javascript
query: {
  desc: '通用 JQData 数据表查询',
  params: {
    table: '表名, 如 FUT_MEMBER_POSITION_RANK',
    filters: '筛选条件JSON',
    fields: '字段列表',
    limit: '最大返回条数, 默认4000',
    library: '库名: finance/macro/opt/bond'
  }
}
```

```python
# executor 通用查询示例
def run_finance_query(self, table_name, filters=None, fields=None, limit=4000):
    """通用 finance 库查询"""
    pass
```

---

*本设计基于 JoinQuant 官方 JQData API 文档与现有 executor 全量对比分析。*
