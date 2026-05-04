# RiceQuant Phase1 全量测试结果

> 测试时间: generated
> 总计: 105 个接口

| # | 接口 | 分类 | 状态 | 返回摘要 | 命令 |
|---|---|---|---|---|---|
| 1 | get_stock_daily | 行情 | unknown | 🔌 使用代理: http://127.0.0.1:7897 | `node ricequant_data_cli.js get_stock_daily '{"symbol":"000001.XSHE","count":5}'` |
| 2 | get_stock_daily_batch | 行情 | unknown | 🔌 使用代理: http://127.0.0.1:7897 | `node ricequant_data_cli.js get_stock_daily_batch '{"symbols":["000001.XSHE","000002.XSHE"],"count":3}'` |
| 3 | get_stock_minute | 行情 | unknown | 🔌 使用代理: http://127.0.0.1:7897 | `node ricequant_data_cli.js get_stock_minute '{"symbol":"000001.XSHE","count":5}'` |
| 4 | get_call_auction | 行情 | unknown | 🔌 使用代理: http://127.0.0.1:7897 | `node ricequant_data_cli.js get_call_auction '{"symbol":"000001.XSHE","start_date":"2024-01-02","end_date":"2024-01-05"}'` |
| 5 | get_valuation | 估值 | unknown | 🔌 使用代理: http://127.0.0.1:7897 | `node ricequant_data_cli.js get_valuation '{"symbol":"000001.XSHE","start_date":"2024-01-02","end_date":"2024-01-05"}'` |
| 6 | get_valuation_batch | 估值 | unknown | 🔌 使用代理: http://127.0.0.1:7897 | `node ricequant_data_cli.js get_valuation_batch '{"symbols":["000001.XSHE","000002.XSHE"],"start_date":"2024-01-02"}'` |
| 7 | get_index_valuation | 估值 | unknown | 🔌 使用代理: http://127.0.0.1:7897 | `node ricequant_data_cli.js get_index_valuation '{"index_symbol":"000001.XSHG","start_date":"2024-01-02","end_date":"2024-01-05"}'` |
| 8 | get_financial | 财务 | unknown | 🔌 使用代理: http://127.0.0.1:7897 | `node ricequant_data_cli.js get_financial '{"symbol":"000001.XSHE","table":"income","period":"quarterly"}'` |
| 9 | get_finance_indicators | 财务 | unknown | 🔌 使用代理: http://127.0.0.1:7897 | `node ricequant_data_cli.js get_finance_indicators '{"symbol":"000001.XSHE","start_date":"2024-01-02","end_date":"2024-01-05"}'` |
| 10 | get_dividend | 财务 | unknown | 🔌 使用代理: http://127.0.0.1:7897 | `node ricequant_data_cli.js get_dividend '{"symbol":"000001.XSHE","start_date":"2024-01-02","end_date":"2024-01-05"}'` |
| 11 | get_index_daily | 指数 | unknown | 🔌 使用代理: http://127.0.0.1:7897 | `node ricequant_data_cli.js get_index_daily '{"symbol":"000001.XSHG","count":5}'` |
| 12 | get_index_components | 指数 | unknown | 🔌 使用代理: http://127.0.0.1:7897 | `node ricequant_data_cli.js get_index_components '{"index_symbol":"000001.XSHG","date":"2024-01-02"}'` |
| 13 | get_index_weights | 指数 | unknown | 🔌 使用代理: http://127.0.0.1:7897 | `node ricequant_data_cli.js get_index_weights '{"index_symbol":"000001.XSHG","date":"2024-01-02"}'` |
| 14 | get_industry_list | 行业 | unknown | 🔌 使用代理: http://127.0.0.1:7897 | `node ricequant_data_cli.js get_industry_list '{"level":"sw_l1"}'` |
| 15 | get_industry_classification | 行业 | unknown | 🔌 使用代理: http://127.0.0.1:7897 | `node ricequant_data_cli.js get_industry_classification '{"symbols":["000001.XSHE"],"level":"sw_l1"}'` |
| 16 | get_stock_industry | 行业 | unknown | 🔌 使用代理: http://127.0.0.1:7897 | `node ricequant_data_cli.js get_stock_industry '{"symbol":"000001.XSHE"}'` |
| 17 | get_industry_daily | 行业 | unknown | { | `node ricequant_data_cli.js get_industry_daily '{"industry_name":"银行","start_date":"2024-01-02","end_date":"2024-01-05"}'` |
| 18 | get_market_spot | 宏观 | unknown | { | `node ricequant_data_cli.js get_market_spot '{"date":"2024-01-02"}'` |
| 19 | get_bond_yield | 宏观 | unknown | { | `node ricequant_data_cli.js get_bond_yield '{"date":"2024-01-02"}'` |
| 20 | get_money_flow | 宏观 | unknown | { | `node ricequant_data_cli.js get_money_flow '{"symbol":"000001.XSHE","start_date":"2024-01-02","end_date":"2024-01-05"}'` |
| 21 | get_north_money | 宏观 | unknown | { | `node ricequant_data_cli.js get_north_money '{"symbols":["000001.XSHE"],"start_date":"2024-01-02","end_date":"2024-01-05"}'` |
| 22 | get_north_money_holdings | 宏观 | unknown | { | `node ricequant_data_cli.js get_north_money_holdings '{"symbol":"000001.XSHE","start_date":"2024-01-02","end_date":"2024-01-05"}'` |
| 23 | get_margin_trading | 宏观 | unknown | { | `node ricequant_data_cli.js get_margin_trading '{"symbol":"000001.XSHE","start_date":"2024-01-02","end_date":"2024-01-05"}'` |
| 24 | get_macro_indicator | 宏观 | unknown | { | `node ricequant_data_cli.js get_macro_indicator '{"indicator_type":"cpi","start_date":"2024-01-01","end_date":"2024-12-31"}'` |
| 25 | get_analyst_forecast | 宏观 | unknown | { | `node ricequant_data_cli.js get_analyst_forecast '{"symbol":"000001.XSHE","start_date":"2024-01-02","end_date":"2024-01-05"}'` |
| 26 | get_shareholder_data | 股东 | unknown | { | `node ricequant_data_cli.js get_shareholder_data '{"symbol":"000001.XSHE","start_date":"2024-01-02","end_date":"2024-01-05"}'` |
| 27 | get_trading_calendar | 辅助 | unknown | { | `node ricequant_data_cli.js get_trading_calendar '{"start_date":"2024-01-01","end_date":"2024-01-31"}'` |
| 28 | get_trade_days | 辅助 | unknown | { | `node ricequant_data_cli.js get_trade_days '{"start_date":"2024-01-01","end_date":"2024-01-31"}'` |
| 29 | get_all_securities | 辅助 | unknown | { | `node ricequant_data_cli.js get_all_securities '{"types":["stock"]}'` |
| 30 | get_stock_info | 辅助 | unknown | { | `node ricequant_data_cli.js get_stock_info '{"symbol":"000001.XSHE"}'` |
| 31 | get_ah_premium | 辅助 | unknown | { | `node ricequant_data_cli.js get_ah_premium '{"symbol":"000001.XSHE"}'` |
| 32 | get_previous_trading_date | 辅助 | unknown | { | `node ricequant_data_cli.js get_previous_trading_date '{"date":"2024-01-02"}'` |
| 33 | get_next_trading_date | 辅助 | unknown | { | `node ricequant_data_cli.js get_next_trading_date '{"date":"2024-01-02"}'` |
| 34 | get_dragon_tiger_list | 交易 | unknown | { | `node ricequant_data_cli.js get_dragon_tiger_list '{"date":"2024-01-02"}'` |
| 35 | get_dragon_tiger_summary | 交易 | unknown | { | `node ricequant_data_cli.js get_dragon_tiger_summary '{"symbol":"000001.XSHE","start_date":"2024-01-02","end_date":"2024-01-05"}'` |
| 36 | get_limit_up_pool | 交易 | unknown | { | `node ricequant_data_cli.js get_limit_up_pool '{"date":"2024-01-02"}'` |
| 37 | get_limit_down_pool | 交易 | unknown | { | `node ricequant_data_cli.js get_limit_down_pool '{"date":"2024-01-02"}'` |
| 38 | get_limit_stats | 交易 | unknown | { | `node ricequant_data_cli.js get_limit_stats '{"start_date":"2024-01-01","end_date":"2024-01-05"}'` |
| 39 | get_limit_list | 交易 | unknown | { | `node ricequant_data_cli.js get_limit_list '{"symbol":"000001.XSHE","start_date":"2024-01-02","end_date":"2024-01-05"}'` |
| 40 | get_block_deal | 交易 | unknown | { | `node ricequant_data_cli.js get_block_deal '{"symbol":"000001.XSHE","start_date":"2024-01-02","end_date":"2024-01-05"}'` |
| 41 | get_block_deal_summary | 交易 | unknown | { | `node ricequant_data_cli.js get_block_deal_summary '{"date":"2024-01-02"}'` |
| 42 | get_equity_pledge | 公司 | unknown | { | `node ricequant_data_cli.js get_equity_pledge '{"symbol":"000001.XSHE","start_date":"2024-01-02","end_date":"2024-12-31"}'` |
| 43 | get_restricted_release | 公司 | unknown | { | `node ricequant_data_cli.js get_restricted_release '{"symbol":"000001.XSHE","start_date":"2024-01-02","end_date":"2024-12-31"}'` |
| 44 | get_goodwill_data | 公司 | unknown | { | `node ricequant_data_cli.js get_goodwill_data '{"symbol":"000001.XSHE","start_date":"2024-01-02","end_date":"2024-12-31"}'` |
| 45 | get_repurchase_data | 公司 | unknown | { | `node ricequant_data_cli.js get_repurchase_data '{"symbol":"000001.XSHE","start_date":"2024-01-02","end_date":"2024-12-31"}'` |
| 46 | get_performance_forecast | 公司 | unknown | { | `node ricequant_data_cli.js get_performance_forecast '{"symbol":"000001.XSHE","start_date":"2024-01-02","end_date":"2024-12-31"}'` |
| 47 | get_performance_express | 公司 | unknown | { | `node ricequant_data_cli.js get_performance_express '{"symbol":"000001.XSHE","start_date":"2024-01-02","end_date":"2024-12-31"}'` |
| 48 | get_institutional_research | 公司 | unknown | { | `node ricequant_data_cli.js get_institutional_research '{"symbol":"000001.XSHE","start_date":"2024-01-02","end_date":"2024-12-31"}'` |
| 49 | get_concept_list | 板块 | unknown | { | `node ricequant_data_cli.js get_concept_list '{}'` |
| 50 | get_concept_constituents | 板块 | unknown | { | `node ricequant_data_cli.js get_concept_constituents '{"concept_code":"C_100000"}'` |
| 51 | get_st_stocks | 板块 | unknown | { | `node ricequant_data_cli.js get_st_stocks '{}'` |
| 52 | get_name_history | 板块 | unknown | { | `node ricequant_data_cli.js get_name_history '{"symbol":"000001.XSHE"}'` |
| 53 | get_etf_list | 基金 | unknown | { | `node ricequant_data_cli.js get_etf_list '{}'` |
| 54 | get_etf_hist | 基金 | unknown | { | `node ricequant_data_cli.js get_etf_hist '{"symbol":"510050.XSHG","count":5}'` |
| 55 | get_fund_nav | 基金 | unknown | 🔌 使用代理: http://127.0.0.1:7897 | `node ricequant_data_cli.js get_fund_nav '{"symbol":"000001.OF","count":5}'` |
| 56 | get_convert_bond_list | 可转债 | unknown | 🔌 使用代理: http://127.0.0.1:7897 | `node ricequant_data_cli.js get_convert_bond_list '{}'` |
| 57 | get_convert_bond_hist | 可转债 | error | Command '['node', '/Users/yuping/Downloads/git/newwebcli/web | `node ricequant_data_cli.js get_convert_bond_hist '{"symbol":"128001.XSHE","count":5}'` |
| 58 | get_fund_portfolio | 基金 | unknown | 🔌 使用代理: http://127.0.0.1:7897 | `node ricequant_data_cli.js get_fund_portfolio '{"fund_code":"000001.OF"}'` |
| 59 | get_lof_list | 基金 | error | Command '['node', '/Users/yuping/Downloads/git/newwebcli/web | `node ricequant_data_cli.js get_lof_list '{}'` |
| 60 | get_cpi_data | 宏观 | unknown | { | `node ricequant_data_cli.js get_cpi_data '{"start_date":"2024-01-01","end_date":"2024-12-31"}'` |
| 61 | get_ppi_data | 宏观 | unknown | { | `node ricequant_data_cli.js get_ppi_data '{"start_date":"2024-01-01","end_date":"2024-12-31"}'` |
| 62 | get_pmi_index | 宏观 | unknown | { | `node ricequant_data_cli.js get_pmi_index '{"start_date":"2024-01-01","end_date":"2024-12-31"}'` |
| 63 | get_m2_supply | 宏观 | unknown | { | `node ricequant_data_cli.js get_m2_supply '{"start_date":"2024-01-01","end_date":"2024-12-31"}'` |
| 64 | get_gdp | 宏观 | unknown | { | `node ricequant_data_cli.js get_gdp '{"start_date":"2024-01-01","end_date":"2024-12-31"}'` |
| 65 | get_gold_price | 宏观 | unknown | { | `node ricequant_data_cli.js get_gold_price '{"start_date":"2024-01-01","end_date":"2024-12-31"}'` |
| 66 | get_crude_oil | 宏观 | unknown | { | `node ricequant_data_cli.js get_crude_oil '{"start_date":"2024-01-01","end_date":"2024-12-31"}'` |
| 67 | get_shibor_rate | 宏观 | unknown | { | `node ricequant_data_cli.js get_shibor_rate '{"start_date":"2024-01-01","end_date":"2024-12-31"}'` |
| 68 | get_social_financing | 宏观 | unknown | { | `node ricequant_data_cli.js get_social_financing '{"start_date":"2024-01-01","end_date":"2024-12-31"}'` |
| 69 | get_foreign_trade | 宏观 | unknown | { | `node ricequant_data_cli.js get_foreign_trade '{"start_date":"2024-01-01","end_date":"2024-12-31"}'` |
| 70 | get_currency_exchange_rate | 宏观 | error | Command '['node', '/Users/yuping/Downloads/git/newwebcli/web | `node ricequant_data_cli.js get_currency_exchange_rate '{"start_date":"2024-01-01","end_date":"2024-12-31"}'` |
| 71 | get_macro_series | 宏观 | unknown | { | `node ricequant_data_cli.js get_macro_series '{"indicators":["cpi","ppi"],"start_date":"2024-01-01","end_date":"2024-12-31"}'` |
| 72 | get_top_shareholders | 股东 | unknown | { | `node ricequant_data_cli.js get_top_shareholders '{"symbol":"000001.XSHE","top":10}'` |
| 73 | get_top10_float_shareholders | 股东 | unknown | { | `node ricequant_data_cli.js get_top10_float_shareholders '{"symbol":"000001.XSHE","top":10}'` |
| 74 | get_institution_holdings | 股东 | unknown | { | `node ricequant_data_cli.js get_institution_holdings '{"symbol":"000001.XSHE","start_date":"2024-01-02","end_date":"2024-01-05"}'` |
| 75 | get_shareholder_changes | 股东 | unknown | { | `node ricequant_data_cli.js get_shareholder_changes '{"symbol":"000001.XSHE","start_date":"2024-01-02","end_date":"2024-01-05"}'` |
| 76 | get_futures_list | 期货 | error | Command '['node', '/Users/yuping/Downloads/git/newwebcli/web | `node ricequant_data_cli.js get_futures_list '{}'` |
| 77 | get_futures_daily | 期货 | error | Command '['node', '/Users/yuping/Downloads/git/newwebcli/web | `node ricequant_data_cli.js get_futures_daily '{"symbol":"IF2401","count":5}'` |
| 78 | get_dominant_futures | 期货 | unknown | { | `node ricequant_data_cli.js get_dominant_futures '{"underlying":"IF"}'` |
| 79 | get_options_list | 期权 | error | Command '['node', '/Users/yuping/Downloads/git/newwebcli/web | `node ricequant_data_cli.js get_options_list '{}'` |
| 80 | get_options_daily | 期权 | unknown | { | `node ricequant_data_cli.js get_options_daily '{"symbol":"10002417.XSHE","count":5}'` |
| 81 | get_tick_data | 行情 | unknown | { | `node ricequant_data_cli.js get_tick_data '{"symbol":"000001.XSHE","start_date":"2024-01-02","end_date":"2024-01-02"}'` |
| 82 | get_current_snapshot | 行情 | unknown | { | `node ricequant_data_cli.js get_current_snapshot '{"symbols":["000001.XSHE"]}'` |
| 83 | get_turnover_rate | 指标 | unknown | { | `node ricequant_data_cli.js get_turnover_rate '{"symbol":"000001.XSHE","start_date":"2024-01-02","end_date":"2024-01-05"}'` |
| 84 | is_suspended | 指标 | unknown | { | `node ricequant_data_cli.js is_suspended '{"symbols":["000001.XSHE"],"date":"2024-01-02"}'` |
| 85 | get_shares | 股本 | unknown | { | `node ricequant_data_cli.js get_shares '{"symbol":"000001.XSHE","start_date":"2024-01-02","end_date":"2024-01-05"}'` |
| 86 | get_share_transformation | 股本 | unknown | { | `node ricequant_data_cli.js get_share_transformation '{"symbol":"000001.XSHE","start_date":"2024-01-02","end_date":"2024-01-05"}'` |
| 87 | get_ex_factor | 股本 | error | Command '['node', '/Users/yuping/Downloads/git/newwebcli/web | `node ricequant_data_cli.js get_ex_factor '{"symbol":"000001.XSHE","start_date":"2024-01-02","end_date":"2024-01-05"}'` |
| 88 | get_st_info | 板块 | unknown | { | `node ricequant_data_cli.js get_st_info '{"symbols":["000001.XSHE"],"date":"2024-01-02"}'` |
| 89 | get_stock_concept | 板块 | unknown | { | `node ricequant_data_cli.js get_stock_concept '{"symbol":"000001.XSHE"}'` |
| 90 | get_sector_stocks | 板块 | unknown | { | `node ricequant_data_cli.js get_sector_stocks '{"sector":"银行","date":"2024-01-02"}'` |
| 91 | get_margin_stocks_list | 板块 | unknown | { | `node ricequant_data_cli.js get_margin_stocks_list '{"date":"2024-01-02"}'` |
| 92 | get_reserve_ratio | 宏观 | unknown | { | `node ricequant_data_cli.js get_reserve_ratio '{"start_date":"2024-01-01","end_date":"2024-12-31"}'` |
| 93 | get_macro_factors | 宏观 | unknown | { | `node ricequant_data_cli.js get_macro_factors '{"indicators":["cpi","ppi","gdp"],"start_date":"2024-01-01","end_date":"2024-12-31"}'` |
| 94 | get_private_placement | 公司 | unknown | { | `node ricequant_data_cli.js get_private_placement '{"symbol":"000001.XSHE","start_date":"2024-01-02","end_date":"2024-12-31"}'` |
| 95 | get_allotment | 公司 | unknown | { | `node ricequant_data_cli.js get_allotment '{"symbol":"000001.XSHE","start_date":"2024-01-02","end_date":"2024-12-31"}'` |
| 96 | get_split | 公司 | unknown | { | `node ricequant_data_cli.js get_split '{"symbol":"000001.XSHE","start_date":"2024-01-02","end_date":"2024-12-31"}'` |
| 97 | get_ma | 指标 | unknown | { | `node ricequant_data_cli.js get_ma '{"symbol":"000001.XSHE","count":30,"window":20}'` |
| 98 | get_macd | 指标 | unknown | { | `node ricequant_data_cli.js get_macd '{"symbol":"000001.XSHE","count":30}'` |
| 99 | get_rsi | 指标 | unknown | { | `node ricequant_data_cli.js get_rsi '{"symbol":"000001.XSHE","count":30,"window":14}'` |
| 100 | get_bollinger | 指标 | unknown | { | `node ricequant_data_cli.js get_bollinger '{"symbol":"000001.XSHE","count":30,"window":20}'` |
| 101 | get_kdj | 指标 | unknown | { | `node ricequant_data_cli.js get_kdj '{"symbol":"000001.XSHE","count":30}'` |
| 102 | get_stock_screener | 筛选 | unknown | { | `node ricequant_data_cli.js get_stock_screener '{"filters":{"min_market_cap":100},"date":"2024-01-02","limit":10}'` |
| 103 | get_factor_exposure | 因子 | unknown | { | `node ricequant_data_cli.js get_factor_exposure '{"symbols":["000001.XSHE"],"factors":["pe_ratio","pb_ratio"],"date":"2024-01-02"}'` |
| 104 | get_futures_continuation | 期货 | unknown | { | `node ricequant_data_cli.js get_futures_continuation '{"underlying":"IF","count":5}'` |
| 105 | get_options_chain | 期权 | unknown | { | `node ricequant_data_cli.js get_options_chain '{"underlying":"510050","option_type":"all","date":"2024-01-02"}'` |
