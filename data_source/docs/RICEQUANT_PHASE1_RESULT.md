# RiceQuant Phase1 全量测试结果

> 测试时间: generated
> 总计: 39 个接口

| # | 接口 | 分类 | 状态 | 返回摘要 | 命令 |
|---|---|---|---|---|---|
| 1 | get_stock_daily | 行情 | unknown | 🔌 使用代理: http://127.0.0.1:7897 | `node ricequant_data_cli.js get_stock_daily '{"symbol":"000001.XSHE","count":5}'` |
| 2 | get_call_auction | 行情(修复) | success | count=- shape=[4, 29] | `node ricequant_data_cli.js get_call_auction '{"symbol":"000001.XSHE","start_date":"2024-01-02","end_date":"2024-01-05"}'` |
| 3 | get_money_flow | 宏观(修复) | unsupported | RiceQuant 不支持资金流向 | `node ricequant_data_cli.js get_money_flow '{"symbol":"000001.XSHE","start_date":"2024-01-02","end_date":"2024-01-05"}'` |
| 4 | get_north_money | 宏观(修复) | unknown |   warnings.warn("invalid order_book_id: {}".format(ob)) | `node ricequant_data_cli.js get_north_money '{"symbols":["shanghai_connect"],"start_date":"2024-01-02","end_date":"2024-01-05"}'` |
| 5 | get_north_money_holdings | 宏观(修复) | success | count=- shape=[4, 3] | `node ricequant_data_cli.js get_north_money_holdings '{"symbol":"000001.XSHE","start_date":"2024-01-02","end_date":"2024-01-05"}'` |
| 6 | get_margin_trading | 宏观(修复) | success | count=- shape=[4, 8] | `node ricequant_data_cli.js get_margin_trading '{"symbol":"000001.XSHE","start_date":"2024-01-02","end_date":"2024-01-05"}'` |
| 7 | get_dragon_tiger_list | 交易(修复) | unsupported | RiceQuant 不支持龙虎榜 | `node ricequant_data_cli.js get_dragon_tiger_list '{"date":"2024-01-02"}'` |
| 8 | get_dragon_tiger_summary | 交易(修复) | unsupported | RiceQuant 不支持龙虎榜 | `node ricequant_data_cli.js get_dragon_tiger_summary '{"symbol":"000001.XSHE","start_date":"2024-01-02","end_date":"2024-01-05"}'` |
| 9 | get_block_deal | 交易(修复) | success | count=- shape=[0, 0] | `node ricequant_data_cli.js get_block_deal '{"symbol":"000001.XSHE","start_date":"2024-01-02","end_date":"2024-01-05"}'` |
| 10 | get_block_deal_summary | 交易(修复) | unsupported | RiceQuant 不支持大宗交易汇总 | `node ricequant_data_cli.js get_block_deal_summary '{"date":"2024-01-02"}'` |
| 11 | get_equity_pledge | 公司(修复) | unsupported | RiceQuant 不支持股权质押 | `node ricequant_data_cli.js get_equity_pledge '{"symbol":"000001.XSHE","start_date":"2024-01-02","end_date":"2024-01-05"}'` |
| 12 | get_restricted_release | 公司(修复) | unsupported | RiceQuant 不支持限售解禁 | `node ricequant_data_cli.js get_restricted_release '{"symbol":"000001.XSHE","start_date":"2024-01-02","end_date":"2024-12-31"}'` |
| 13 | get_goodwill_data | 公司(修复) | unsupported | RiceQuant 不支持商誉数据 | `node ricequant_data_cli.js get_goodwill_data '{"symbol":"000001.XSHE","start_date":"2024-01-02","end_date":"2024-12-31"}'` |
| 14 | get_repurchase_data | 公司(修复) | unsupported | RiceQuant 不支持回购数据 | `node ricequant_data_cli.js get_repurchase_data '{"symbol":"000001.XSHE","start_date":"2024-01-02","end_date":"2024-12-31"}'` |
| 15 | get_performance_forecast | 公司(修复) | unsupported | RiceQuant 不支持业绩预告 | `node ricequant_data_cli.js get_performance_forecast '{"symbol":"000001.XSHE","start_date":"2024-01-02","end_date":"2024-12-31"}'` |
| 16 | get_performance_express | 公司(修复) | unsupported | RiceQuant 不支持业绩快报 | `node ricequant_data_cli.js get_performance_express '{"symbol":"000001.XSHE","start_date":"2024-01-02","end_date":"2024-12-31"}'` |
| 17 | get_institutional_research | 公司(修复) | success | count=- shape=[10, 3] | `node ricequant_data_cli.js get_institutional_research '{"symbol":"000001.XSHE","start_date":"2024-01-02","end_date":"2024-12-31"}'` |
| 18 | get_concept_list | 板块(修复) | unsupported | RiceQuant 不支持概念板块 | `node ricequant_data_cli.js get_concept_list '{}'` |
| 19 | get_concept_constituents | 板块(修复) | unsupported | RiceQuant 不支持概念板块成分股 | `node ricequant_data_cli.js get_concept_constituents '{"concept_code":"C_100000"}'` |
| 20 | get_shareholder_data | 股东(修复) | unsupported | RiceQuant 不支持股东数据 | `node ricequant_data_cli.js get_shareholder_data '{"symbol":"000001.XSHE","start_date":"2024-01-02","end_date":"2024-12-31"}'` |
| 21 | get_name_history | 板块(修复) | unsupported | RiceQuant 不支持股票更名历史 | `node ricequant_data_cli.js get_name_history '{"symbol":"000001.XSHE"}'` |
| 22 | get_institution_holdings | 股东(修复) | unsupported | RiceQuant 不支持机构持仓 | `node ricequant_data_cli.js get_institution_holdings '{"symbol":"000001.XSHE","start_date":"2024-01-02","end_date":"2024-12-31"}'` |
| 23 | get_shareholder_changes | 股东(修复) | unsupported | RiceQuant 不支持股东增减持 | `node ricequant_data_cli.js get_shareholder_changes '{"symbol":"000001.XSHE","start_date":"2024-01-02","end_date":"2024-12-31"}'` |
| 24 | get_tick_data | 行情(新增) | unsupported | RiceQuant 不支持Tick数据 | `node ricequant_data_cli.js get_tick_data '{"symbol":"000001.XSHE","start_date":"2024-01-02","end_date":"2024-01-05"}'` |
| 25 | get_current_snapshot | 行情(新增) | unsupported | RiceQuant 不支持实时快照 | `node ricequant_data_cli.js get_current_snapshot '{"symbols":["000001.XSHE"]}'` |
| 26 | get_turnover_rate | 指标(新增) | success | count=- shape=[4, 5] | `node ricequant_data_cli.js get_turnover_rate '{"symbol":"000001.XSHE","start_date":"2024-01-02","end_date":"2024-01-05"}'` |
| 27 | is_suspended | 指标(新增) | success | count=- shape=- | `node ricequant_data_cli.js is_suspended '{"symbols":["000001.XSHE"],"date":"2024-01-02"}'` |
| 28 | get_shares | 股本(新增) | success | count=- shape=[4, 6] | `node ricequant_data_cli.js get_shares '{"symbol":"000001.XSHE","start_date":"2024-01-02","end_date":"2024-01-05"}'` |
| 29 | get_share_transformation | 股本(新增) | unsupported | RiceQuant 不支持股本变动 | `node ricequant_data_cli.js get_share_transformation '{"symbol":"000001.XSHE","start_date":"2024-01-02","end_date":"2024-01-05"}'` |
| 30 | get_ex_factor | 股本(新增) | success | count=- shape=[0, 0] | `node ricequant_data_cli.js get_ex_factor '{"symbol":"000001.XSHE","start_date":"2024-01-02","end_date":"2024-01-05"}'` |
| 31 | get_st_info | 板块(新增) | success | count=- shape=- | `node ricequant_data_cli.js get_st_info '{"symbols":["000001.XSHE"],"date":"2024-01-02"}'` |
| 32 | get_stock_concept | 板块(新增) | success | count=- shape=- | `node ricequant_data_cli.js get_stock_concept '{"symbol":"000001.XSHE"}'` |
| 33 | get_sector_stocks | 板块(新增) | unsupported | RiceQuant 不支持板块成分股 | `node ricequant_data_cli.js get_sector_stocks '{"sector":"银行","date":"2024-01-02"}'` |
| 34 | get_margin_stocks_list | 板块(新增) | success | count=3624 shape=- | `node ricequant_data_cli.js get_margin_stocks_list '{"date":"2024-01-02"}'` |
| 35 | get_reserve_ratio | 宏观(新增) | unsupported | RiceQuant 不支持存款准备金率 | `node ricequant_data_cli.js get_reserve_ratio '{"start_date":"2024-01-01","end_date":"2024-12-31"}'` |
| 36 | get_macro_factors | 宏观(新增) | unknown | {"cpi": {"error": "Failed"}, "ppi": {"error": "Failed"}, "gd | `node ricequant_data_cli.js get_macro_factors '{"indicators":["cpi","ppi","gdp"],"start_date":"2024-01-01","end_date":"2024-12-31"}'` |
| 37 | get_private_placement | 公司(新增) | success | count=- shape=[0, 0] | `node ricequant_data_cli.js get_private_placement '{"symbol":"000001.XSHE","start_date":"2024-01-02","end_date":"2024-12-31"}'` |
| 38 | get_allotment | 公司(新增) | success | count=- shape=[0, 0] | `node ricequant_data_cli.js get_allotment '{"symbol":"000001.XSHE","start_date":"2024-01-02","end_date":"2024-12-31"}'` |
| 39 | get_split | 公司(新增) | success | count=- shape=[0, 0] | `node ricequant_data_cli.js get_split '{"symbol":"000001.XSHE","start_date":"2024-01-02","end_date":"2024-12-31"}'` |
