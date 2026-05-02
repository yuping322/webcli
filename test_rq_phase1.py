#!/usr/bin/env python3
"""RiceQuant Phase1 新接口批量测试 - 记录真实返回"""
import json, subprocess, os, sys

CLI = "/Users/yuping/Downloads/git/newwebcli/webcli-final/data_source/ricequant/ricequant_data_cli.js"
OUT_MD = "/Users/yuping/Downloads/git/newwebcli/webcli-final/data_source/docs/RICEQUANT_PHASE1_RESULT.md"
OUT_JSON = "/Users/yuping/Downloads/git/newwebcli/webcli-final/data_source/docs/RICEQUANT_PHASE1_RESULT.json"
os.environ["RICEQUANT_SESSION_FILE"] = "/Users/yuping/Downloads/git/newwebcli/webcli-final/node_api/.sessions/ricequant.json"
os.environ["RICEQUANT_NOTEBOOK_URL"] = "https://www.ricequant.com/research/user/user_497381"

TESTS = [
  ("get_stock_daily", '{"symbol":"000001.XSHE","count":5}', "行情"),
  ("get_call_auction", '{"symbol":"000001.XSHE","start_date":"2024-01-02","end_date":"2024-01-05"}', "行情(修复)"),
  ("get_money_flow", '{"symbol":"000001.XSHE","start_date":"2024-01-02","end_date":"2024-01-05"}', "宏观(修复)"),
  ("get_north_money", '{"symbols":["000001.XSHE"],"start_date":"2024-01-02","end_date":"2024-01-05"}', "宏观(修复)"),
  ("get_north_money_holdings", '{"symbol":"000001.XSHE","start_date":"2024-01-02","end_date":"2024-01-05"}', "宏观(修复)"),
  ("get_margin_trading", '{"symbol":"000001.XSHE","start_date":"2024-01-02","end_date":"2024-01-05"}', "宏观(修复)"),
  ("get_dragon_tiger_list", '{"date":"2024-01-02"}', "交易(修复)"),
  ("get_dragon_tiger_summary", '{"symbol":"000001.XSHE","start_date":"2024-01-02","end_date":"2024-01-05"}', "交易(修复)"),
  ("get_block_deal", '{"symbol":"000001.XSHE","start_date":"2024-01-02","end_date":"2024-01-05"}', "交易(修复)"),
  ("get_block_deal_summary", '{"date":"2024-01-02"}', "交易(修复)"),
  ("get_equity_pledge", '{"symbol":"000001.XSHE","start_date":"2024-01-02","end_date":"2024-01-05"}', "公司(修复)"),
  ("get_restricted_release", '{"symbol":"000001.XSHE","start_date":"2024-01-02","end_date":"2024-12-31"}', "公司(修复)"),
  ("get_goodwill_data", '{"symbol":"000001.XSHE","start_date":"2024-01-02","end_date":"2024-12-31"}', "公司(修复)"),
  ("get_repurchase_data", '{"symbol":"000001.XSHE","start_date":"2024-01-02","end_date":"2024-12-31"}', "公司(修复)"),
  ("get_performance_forecast", '{"symbol":"000001.XSHE","start_date":"2024-01-02","end_date":"2024-12-31"}', "公司(修复)"),
  ("get_performance_express", '{"symbol":"000001.XSHE","start_date":"2024-01-02","end_date":"2024-12-31"}', "公司(修复)"),
  ("get_institutional_research", '{"symbol":"000001.XSHE","start_date":"2024-01-02","end_date":"2024-12-31"}', "公司(修复)"),
  ("get_concept_list", '{}', "板块(修复)"),
  ("get_concept_constituents", '{"concept_code":"C_100000"}', "板块(修复)"),
  ("get_shareholder_data", '{"symbol":"000001.XSHE","start_date":"2024-01-02","end_date":"2024-12-31"}', "股东(修复)"),
  ("get_name_history", '{"symbol":"000001.XSHE"}', "板块(修复)"),
  ("get_institution_holdings", '{"symbol":"000001.XSHE","start_date":"2024-01-02","end_date":"2024-12-31"}', "股东(修复)"),
  ("get_shareholder_changes", '{"symbol":"000001.XSHE","start_date":"2024-01-02","end_date":"2024-12-31"}', "股东(修复)"),
  ("get_tick_data", '{"symbol":"000001.XSHE","start_date":"2024-01-02","end_date":"2024-01-05"}', "行情(新增)"),
  ("get_current_snapshot", '{"symbols":["000001.XSHE"]}', "行情(新增)"),
  ("get_turnover_rate", '{"symbol":"000001.XSHE","start_date":"2024-01-02","end_date":"2024-01-05"}', "指标(新增)"),
  ("is_suspended", '{"symbols":["000001.XSHE"],"date":"2024-01-02"}', "指标(新增)"),
  ("get_shares", '{"symbol":"000001.XSHE","start_date":"2024-01-02","end_date":"2024-01-05"}', "股本(新增)"),
  ("get_share_transformation", '{"symbol":"000001.XSHE","start_date":"2024-01-02","end_date":"2024-01-05"}', "股本(新增)"),
  ("get_ex_factor", '{"symbol":"000001.XSHE","start_date":"2024-01-02","end_date":"2024-01-05"}', "股本(新增)"),
  ("get_st_info", '{"symbols":["000001.XSHE"],"date":"2024-01-02"}', "板块(新增)"),
  ("get_stock_concept", '{"symbol":"000001.XSHE"}', "板块(新增)"),
  ("get_sector_stocks", '{"sector":"银行","date":"2024-01-02"}', "板块(新增)"),
  ("get_margin_stocks_list", '{"date":"2024-01-02"}', "板块(新增)"),
  ("get_reserve_ratio", '{"start_date":"2024-01-01","end_date":"2024-12-31"}', "宏观(新增)"),
  ("get_macro_factors", '{"indicators":["cpi","ppi","gdp"],"start_date":"2024-01-01","end_date":"2024-12-31"}', "宏观(新增)"),
  ("get_private_placement", '{"symbol":"000001.XSHE","start_date":"2024-01-02","end_date":"2024-12-31"}', "公司(新增)"),
  ("get_allotment", '{"symbol":"000001.XSHE","start_date":"2024-01-02","end_date":"2024-12-31"}', "公司(新增)"),
  ("get_split", '{"symbol":"000001.XSHE","start_date":"2024-01-02","end_date":"2024-12-31"}', "公司(新增)"),
]

def run_one(idx, func, params, category):
    extra = ["--no-shutdown"] if idx < len(TESTS) else []
    cmd = ["node", CLI, func, params] + extra
    try:
        out = subprocess.run(cmd, capture_output=True, text=True, timeout=15).stdout.strip()
        # Find the last JSON line (filter out proxy/logs)
        raw = ""
        for line in reversed(out.split("\n")):
            line = line.strip()
            if line.startswith("{") or line.startswith("["):
                raw = line
                break
        if not raw:
            raw = out.split("\n")[-1] if out else ""
    except Exception as e:
        raw = json.dumps({"error": str(e)})

    try:
        parsed = json.loads(raw)
    except:
        parsed = {"raw": raw[:200]}

    if parsed.get("error"):
        status = "unsupported" if any(k in str(parsed["error"]).lower() for k in ["不支持", "not supported", "no permission", "403"]) else "error"
    elif any(k in parsed for k in ["data", "count", "shape"]):
        status = "success"
    else:
        status = "unknown"

    summary = ""
    if status == "success":
        summary = f"count={parsed.get('count','-')} shape={parsed.get('shape','-')}"
    elif "error" in parsed:
        summary = str(parsed["error"])[:60]
    else:
        summary = raw[:60]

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
