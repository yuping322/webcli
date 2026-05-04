#!/usr/bin/env python3
"""RiceQuant Phase1 新接口批量测试 - 记录真实返回"""
import json, subprocess, os, sys

CLI = "/Users/yuping/Downloads/git/newwebcli/webcli-final/data_source/ricequant/ricequant_data_cli.js"
OUT_MD = "/Users/yuping/Downloads/git/newwebcli/webcli-final/data_source/docs/RICEQUANT_PHASE1_RESULT.md"
OUT_JSON = "/Users/yuping/Downloads/git/newwebcli/webcli-final/data_source/docs/RICEQUANT_PHASE1_RESULT.json"
os.environ["RICEQUANT_SESSION_FILE"] = "/Users/yuping/Downloads/git/newwebcli/webcli-final/node_api/.sessions/ricequant.json"
os.environ["RICEQUANT_NOTEBOOK_URL"] = "https://www.ricequant.com/research/user/user_497381"

TESTS = [
  # 行情数据
  ("get_stock_daily", '{"symbol":"000001.XSHE","count":5}', "行情"),
  ("get_stock_daily_batch", '{"symbols":["000001.XSHE","000002.XSHE"],"count":3}', "行情"),
  ("get_stock_minute", '{"symbol":"000001.XSHE","count":5}', "行情"),
  ("get_call_auction", '{"symbol":"000001.XSHE","start_date":"2024-01-02","end_date":"2024-01-05"}', "行情"),

  # 估值数据
  ("get_valuation", '{"symbol":"000001.XSHE","start_date":"2024-01-02","end_date":"2024-01-05"}', "估值"),
  ("get_valuation_batch", '{"symbols":["000001.XSHE","000002.XSHE"],"start_date":"2024-01-02"}', "估值"),
  ("get_index_valuation", '{"index_symbol":"000001.XSHG","start_date":"2024-01-02","end_date":"2024-01-05"}', "估值"),

  # 财务数据
  ("get_financial", '{"symbol":"000001.XSHE","table":"income","period":"quarterly"}', "财务"),
  ("get_finance_indicators", '{"symbol":"000001.XSHE","start_date":"2024-01-02","end_date":"2024-01-05"}', "财务"),
  ("get_dividend", '{"symbol":"000001.XSHE","start_date":"2024-01-02","end_date":"2024-01-05"}', "财务"),

  # 指数与行业
  ("get_index_daily", '{"symbol":"000001.XSHG","count":5}', "指数"),
  ("get_index_components", '{"index_symbol":"000001.XSHG","date":"2024-01-02"}', "指数"),
  ("get_index_weights", '{"index_symbol":"000001.XSHG","date":"2024-01-02"}', "指数"),
  ("get_industry_list", '{"level":"sw_l1"}', "行业"),
  ("get_industry_classification", '{"symbols":["000001.XSHE"],"level":"sw_l1"}', "行业"),
  ("get_stock_industry", '{"symbol":"000001.XSHE"}', "行业"),
  ("get_industry_daily", '{"industry_name":"银行","start_date":"2024-01-02","end_date":"2024-01-05"}', "行业"),

  # 宏观与情绪
  ("get_market_spot", '{"date":"2024-01-02"}', "宏观"),
  ("get_bond_yield", '{"date":"2024-01-02"}', "宏观"),
  ("get_money_flow", '{"symbol":"000001.XSHE","start_date":"2024-01-02","end_date":"2024-01-05"}', "宏观"),
  ("get_north_money", '{"symbols":["000001.XSHE"],"start_date":"2024-01-02","end_date":"2024-01-05"}', "宏观"),
  ("get_north_money_holdings", '{"symbol":"000001.XSHE","start_date":"2024-01-02","end_date":"2024-01-05"}', "宏观"),
  ("get_margin_trading", '{"symbol":"000001.XSHE","start_date":"2024-01-02","end_date":"2024-01-05"}', "宏观"),
  ("get_macro_indicator", '{"indicator_type":"cpi","start_date":"2024-01-01","end_date":"2024-12-31"}', "宏观"),
  ("get_analyst_forecast", '{"symbol":"000001.XSHE","start_date":"2024-01-02","end_date":"2024-01-05"}', "宏观"),
  ("get_shareholder_data", '{"symbol":"000001.XSHE","start_date":"2024-01-02","end_date":"2024-01-05"}', "股东"),

  # 辅助数据
  ("get_trading_calendar", '{"start_date":"2024-01-01","end_date":"2024-01-31"}', "辅助"),
  ("get_trade_days", '{"start_date":"2024-01-01","end_date":"2024-01-31"}', "辅助"),
  ("get_all_securities", '{"types":["stock"]}', "辅助"),
  ("get_stock_info", '{"symbol":"000001.XSHE"}', "辅助"),
  ("get_ah_premium", '{"symbol":"000001.XSHE"}', "辅助"),
  ("get_previous_trading_date", '{"date":"2024-01-02"}', "辅助"),
  ("get_next_trading_date", '{"date":"2024-01-02"}', "辅助"),

  # 交易事件
  ("get_dragon_tiger_list", '{"date":"2024-01-02"}', "交易"),
  ("get_dragon_tiger_summary", '{"symbol":"000001.XSHE","start_date":"2024-01-02","end_date":"2024-01-05"}', "交易"),
  ("get_limit_up_pool", '{"date":"2024-01-02"}', "交易"),
  ("get_limit_down_pool", '{"date":"2024-01-02"}', "交易"),
  ("get_limit_stats", '{"start_date":"2024-01-01","end_date":"2024-01-05"}', "交易"),
  ("get_limit_list", '{"symbol":"000001.XSHE","start_date":"2024-01-02","end_date":"2024-01-05"}', "交易"),
  ("get_block_deal", '{"symbol":"000001.XSHE","start_date":"2024-01-02","end_date":"2024-01-05"}', "交易"),
  ("get_block_deal_summary", '{"date":"2024-01-02"}', "交易"),

  # 公司事件
  ("get_equity_pledge", '{"symbol":"000001.XSHE","start_date":"2024-01-02","end_date":"2024-12-31"}', "公司"),
  ("get_restricted_release", '{"symbol":"000001.XSHE","start_date":"2024-01-02","end_date":"2024-12-31"}', "公司"),
  ("get_goodwill_data", '{"symbol":"000001.XSHE","start_date":"2024-01-02","end_date":"2024-12-31"}', "公司"),
  ("get_repurchase_data", '{"symbol":"000001.XSHE","start_date":"2024-01-02","end_date":"2024-12-31"}', "公司"),
  ("get_performance_forecast", '{"symbol":"000001.XSHE","start_date":"2024-01-02","end_date":"2024-12-31"}', "公司"),
  ("get_performance_express", '{"symbol":"000001.XSHE","start_date":"2024-01-02","end_date":"2024-12-31"}', "公司"),
  ("get_institutional_research", '{"symbol":"000001.XSHE","start_date":"2024-01-02","end_date":"2024-12-31"}', "公司"),

  # 板块与概念
  ("get_concept_list", '{}', "板块"),
  ("get_concept_constituents", '{"concept_code":"C_100000"}', "板块"),
  ("get_st_stocks", '{}', "板块"),
  ("get_name_history", '{"symbol":"000001.XSHE"}', "板块"),

  # 基金与可转债
  ("get_etf_list", '{}', "基金"),
  ("get_etf_hist", '{"symbol":"510050.XSHG","count":5}', "基金"),
  ("get_fund_nav", '{"symbol":"000001.OF","count":5}', "基金"),
  ("get_convert_bond_list", '{}', "可转债"),
  ("get_convert_bond_hist", '{"symbol":"128001.XSHE","count":5}', "可转债"),
  ("get_fund_portfolio", '{"fund_code":"000001.OF"}', "基金"),
  ("get_lof_list", '{}', "基金"),

  # 宏观扩展
  ("get_cpi_data", '{"start_date":"2024-01-01","end_date":"2024-12-31"}', "宏观"),
  ("get_ppi_data", '{"start_date":"2024-01-01","end_date":"2024-12-31"}', "宏观"),
  ("get_pmi_index", '{"start_date":"2024-01-01","end_date":"2024-12-31"}', "宏观"),
  ("get_m2_supply", '{"start_date":"2024-01-01","end_date":"2024-12-31"}', "宏观"),
  ("get_gdp", '{"start_date":"2024-01-01","end_date":"2024-12-31"}', "宏观"),
  ("get_gold_price", '{"start_date":"2024-01-01","end_date":"2024-12-31"}', "宏观"),
  ("get_crude_oil", '{"start_date":"2024-01-01","end_date":"2024-12-31"}', "宏观"),
  ("get_shibor_rate", '{"start_date":"2024-01-01","end_date":"2024-12-31"}', "宏观"),
  ("get_social_financing", '{"start_date":"2024-01-01","end_date":"2024-12-31"}', "宏观"),
  ("get_foreign_trade", '{"start_date":"2024-01-01","end_date":"2024-12-31"}', "宏观"),
  ("get_currency_exchange_rate", '{"start_date":"2024-01-01","end_date":"2024-12-31"}', "宏观"),
  ("get_macro_series", '{"indicators":["cpi","ppi"],"start_date":"2024-01-01","end_date":"2024-12-31"}', "宏观"),

  # 股东深度
  ("get_top_shareholders", '{"symbol":"000001.XSHE","top":10}', "股东"),
  ("get_top10_float_shareholders", '{"symbol":"000001.XSHE","top":10}', "股东"),
  ("get_institution_holdings", '{"symbol":"000001.XSHE","start_date":"2024-01-02","end_date":"2024-01-05"}', "股东"),
  ("get_shareholder_changes", '{"symbol":"000001.XSHE","start_date":"2024-01-02","end_date":"2024-01-05"}', "股东"),

  # 期货
  ("get_futures_list", '{}', "期货"),
  ("get_futures_daily", '{"symbol":"IF2401","count":5}', "期货"),
  ("get_dominant_futures", '{"underlying":"IF"}', "期货"),

  # 期权
  ("get_options_list", '{}', "期权"),
  ("get_options_daily", '{"symbol":"10002417.XSHE","count":5}', "期权"),

  # Tick与快照
  ("get_tick_data", '{"symbol":"000001.XSHE","start_date":"2024-01-02","end_date":"2024-01-02"}', "行情"),
  ("get_current_snapshot", '{"symbols":["000001.XSHE"]}', "行情"),

  # 换手率与停牌
  ("get_turnover_rate", '{"symbol":"000001.XSHE","start_date":"2024-01-02","end_date":"2024-01-05"}', "指标"),
  ("is_suspended", '{"symbols":["000001.XSHE"],"date":"2024-01-02"}', "指标"),

  # 股本与除权除息
  ("get_shares", '{"symbol":"000001.XSHE","start_date":"2024-01-02","end_date":"2024-01-05"}', "股本"),
  ("get_share_transformation", '{"symbol":"000001.XSHE","start_date":"2024-01-02","end_date":"2024-01-05"}', "股本"),
  ("get_ex_factor", '{"symbol":"000001.XSHE","start_date":"2024-01-02","end_date":"2024-01-05"}', "股本"),

  # ST信息与板块概念
  ("get_st_info", '{"symbols":["000001.XSHE"],"date":"2024-01-02"}', "板块"),
  ("get_stock_concept", '{"symbol":"000001.XSHE"}', "板块"),
  ("get_sector_stocks", '{"sector":"银行","date":"2024-01-02"}', "板块"),

  # 融资标的
  ("get_margin_stocks_list", '{"date":"2024-01-02"}', "板块"),

  # 宏观数据补充
  ("get_reserve_ratio", '{"start_date":"2024-01-01","end_date":"2024-12-31"}', "宏观"),
  ("get_macro_factors", '{"indicators":["cpi","ppi","gdp"],"start_date":"2024-01-01","end_date":"2024-12-31"}', "宏观"),

  # 公司事件补充
  ("get_private_placement", '{"symbol":"000001.XSHE","start_date":"2024-01-02","end_date":"2024-12-31"}', "公司"),
  ("get_allotment", '{"symbol":"000001.XSHE","start_date":"2024-01-02","end_date":"2024-12-31"}', "公司"),
  ("get_split", '{"symbol":"000001.XSHE","start_date":"2024-01-02","end_date":"2024-12-31"}', "公司"),

  # 技术指标
  ("get_ma", '{"symbol":"000001.XSHE","count":30,"window":20}', "指标"),
  ("get_macd", '{"symbol":"000001.XSHE","count":30}', "指标"),
  ("get_rsi", '{"symbol":"000001.XSHE","count":30,"window":14}', "指标"),
  ("get_bollinger", '{"symbol":"000001.XSHE","count":30,"window":20}', "指标"),
  ("get_kdj", '{"symbol":"000001.XSHE","count":30}', "指标"),

  # 基本面筛选
  ("get_stock_screener", '{"filters":{"min_market_cap":100},"date":"2024-01-02","limit":10}', "筛选"),
  ("get_factor_exposure", '{"symbols":["000001.XSHE"],"factors":["pe_ratio","pb_ratio"],"date":"2024-01-02"}', "因子"),

  # 期货增强
  ("get_futures_continuation", '{"underlying":"IF","count":5}', "期货"),

  # 期权增强
  ("get_options_chain", '{"underlying":"510050","option_type":"all","date":"2024-01-02"}', "期权"),
]

def _extract_json(text: str):
    """Extract the last valid JSON object/array from multi-line output."""
    lines = text.strip().split("\n")
    # Try whole text first
    try:
        return json.loads(text.strip())
    except (json.JSONDecodeError, ValueError):
        pass
    # Try from the end, accumulating lines
    for i in range(len(lines) - 1, -1, -1):
        candidate = "\n".join(lines[i:]).strip()
        # Skip obvious non-JSON lines (proxy logs, etc.)
        if any(candidate.startswith(p) for p in ["🔌", "使用代理", "Proxy", "http://", "https://", "Error"]):
            continue
        try:
            return json.loads(candidate)
        except (json.JSONDecodeError, ValueError):
            # Also try just this single line
            line = lines[i].strip()
            if line and not line.startswith("🔌"):
                try:
                    return json.loads(line)
                except (json.JSONDecodeError, ValueError):
                    pass
    return None

def run_one(idx, func, params, category):
    cmd = ["node", CLI, func, params]
    try:
        out = subprocess.run(cmd, capture_output=True, text=True, timeout=30).stdout.strip()
        parsed = _extract_json(out)
        if parsed is None:
            parsed = {"raw": out[:200]}
    except Exception as e:
        parsed = {"error": str(e)}

    def _has_nested_success(d):
        if not isinstance(d, dict):
            return False
        if any(k in d for k in ["data", "count", "shape"]):
            return True
        return any(_has_nested_success(v) for v in d.values() if isinstance(v, dict))

    if parsed.get("error"):
        status = "unsupported" if any(k in str(parsed["error"]).lower() for k in ["不支持", "not supported", "no permission", "403"]) else "error"
    elif _has_nested_success(parsed):
        status = "success"
    else:
        status = "unknown"

    summary = ""
    if status == "success":
        if "count" in parsed or "shape" in parsed:
            summary = f"count={parsed.get('count','-')} shape={parsed.get('shape','-')}"
        elif isinstance(parsed, dict) and parsed:
            first_key = next(iter(parsed.keys()))
            first_val = parsed[first_key]
            if isinstance(first_val, dict):
                summary = f"batch={len(parsed)} first_count={first_val.get('count','-')} first_shape={first_val.get('shape','-')}"
            else:
                summary = f"batch={len(parsed)}"
        else:
            summary = "success"
    elif "error" in parsed:
        summary = str(parsed["error"])[:60]
    else:
        summary = str(parsed.get("raw", ""))[:60]

    return {"index": idx, "function": func, "category": category, "status": status, "params": params, "summary": summary, "output": parsed, "command": f"node ricequant_data_cli.js {func} '{params}'"}

results = []
md = [f"# RiceQuant Phase1 全量测试结果\n\n> 测试时间: generated\n> 总计: {len(TESTS)} 个接口\n\n| # | 接口 | 分类 | 状态 | 返回摘要 | 命令 |", "|---|---|---|---|---|---|"]

for i, (func, params, cat) in enumerate(TESTS, 1):
    print(f"[{i}/{len(TESTS)}] {func} ...", file=sys.stderr)
    r = run_one(i, func, params, cat)
    results.append(r)
    cmd = r["command"].replace("|", "\\|")
    md.append(f"| {i} | {func} | {cat} | {r['status']} | {r['summary']} | `{cmd}` |")

with open(OUT_JSON, "w") as f:
    json.dump(results, f, ensure_ascii=False, indent=2)

with open(OUT_MD, "w") as f:
    f.write("\n".join(md) + "\n")

print(f"Done. Results saved to {OUT_MD} and {OUT_JSON}")
