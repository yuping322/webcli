#!/usr/bin/env python3
"""
BigQuant 全接口自动化测试脚本
使用 Node.js CLI 逐个调用接口，记录命令和返回结果到 JSONL 和 Markdown
"""

import json
import subprocess
import time
import os
import re
import sys
from datetime import datetime

CLI = ["node", "data_source/bigquant/bigquant_data_cli.js"]
OUT_JSONL = "/tmp/bq_test_results.jsonl"
OUT_MD = "/Users/yuping/Downloads/git/newwebcli/webcli-final/data_source/docs/BIGQUANT_API_TEST_REPORT.md"

TESTS = [
    ("get_stock_daily", '{"symbol":"000001.SZ","count":3}', "股票日线行情"),
    ("get_stock_daily_batch", '{"symbols":["000001.SZ","000002.SZ"],"count":3}', "批量股票日线"),
    ("get_stock_minute", '{"symbol":"000001.SZ","date":"2024-01-02","count":10}', "分钟行情"),
    ("get_valuation", '{"symbol":"000001.SZ","end_date":"2024-01-02"}', "股票估值"),
    ("get_index_valuation", '{"index_symbol":"000300.SH","end_date":"2024-01-02"}', "指数估值"),
    ("get_index_daily", '{"symbol":"000300.SH","count":3}', "指数日线"),
    ("get_index_components", '{"index_symbol":"000300.SH"}', "指数成分股"),
    ("get_index_list", '{}', "指数列表"),
    ("get_trading_calendar", '{"count":5}', "交易日历"),
    ("get_trade_days", '{"count":5}', "交易日列表"),
    ("get_stock_info", '{"symbol":"000001.SZ"}', "股票基本信息"),
    ("get_all_securities", '{"types":["stock"],"count":10}', "证券列表"),
    ("get_stock_list", '{"page":1,"page_size":10}', "分页股票列表"),
    ("get_industry_list", '{}', "行业分类列表"),
    ("get_industry_classification", '{"symbols":["000001.SZ","000002.SZ"]}', "行业分类"),
    ("get_stock_industry", '{"symbol":"000001.SZ"}', "个股行业"),
    ("get_financial", '{"symbol":"000001.SZ","table":"balance_sheet"}', "财务报表"),
    ("get_finance_indicators", '{"symbol":"000001.SZ","start_date":"2023-01-01","end_date":"2024-01-02"}', "财务指标"),
    ("get_dividend", '{"symbol":"000001.SZ"}', "分红数据"),
    ("get_market_spot", '{"date":"2024-01-02","count":5}', "全市场行情快照"),
    ("get_money_flow", '{"symbol":"000001.SZ","start_date":"2024-01-01","end_date":"2024-01-02"}', "资金流向"),
    ("get_shareholder_data", '{"symbol":"000001.SZ"}', "股东数据"),
    ("get_suspend_data", '{"symbol":"000001.SZ"}', "停牌数据"),
    ("get_limit_up_pool", '{"date":"2024-01-02"}', "涨停股池"),
    ("get_limit_down_pool", '{"date":"2024-01-02"}', "跌停股池"),
    ("get_limit_up_stats", '{"date":"2024-01-02"}', "涨停统计"),
    ("get_limit_down_stats", '{"date":"2024-01-02"}', "跌停统计"),
    ("get_daily_market_summary", '{"date":"2024-01-02"}', "每日市场汇总"),
    ("get_margin_trading", '{"symbol":"000001.SZ","start_date":"2024-01-01","end_date":"2024-01-02"}', "融资融券"),
    ("get_concept_list", '{}', "概念板块列表"),
    ("get_concept_constituents", '{"concept_code":"BK0001"}', "概念成分股"),
    ("get_st_stocks", '{}', "ST股票列表"),
    ("get_stock_st_mark", '{"symbol":"000004.SZ"}', "个股ST标记"),
    ("get_etf_list", '{}', "ETF列表"),
    ("get_etf_hist", '{"symbol":"510050.SH","count":3}', "ETF历史行情"),
    ("get_convert_bond_list", '{}', "可转债列表"),
    ("get_convert_bond_hist", '{"symbol":"110044.SH","count":3}', "可转债历史行情"),
    ("get_macro_data", '{"indicator":"GDP","count":3}', "宏观数据"),
    ("get_valuation_batch", '{"symbols":["000001.SZ","000002.SZ"],"date":"2024-01-02"}', "批量估值"),
    ("get_market_cap_ranking", '{"date":"2024-01-02","count":5}', "市值排名"),
    ("get_pe_ranking", '{"date":"2024-01-02","count":5}', "PE排名"),
    ("get_pb_ranking", '{"date":"2024-01-02","count":5}', "PB排名"),
    ("get_turnover_ranking", '{"date":"2024-01-02","count":5}', "换手率排名"),
    # 扩展行情
    ("get_stock_real_bar1d", '{"symbol":"000001.SZ","count":3}', "未复权日线"),
    ("get_stock_bar1m", '{"symbol":"000001.SZ","date":"2024-01-02","count":10}', "1分钟行情"),
    ("get_stock_weekly", '{"symbol":"000001.SZ","count":3}', "周线行情"),
    ("get_stock_monthly", '{"symbol":"000001.SZ","count":3}', "月线行情"),
    # 股票状态与公司行为
    ("get_stock_status", '{"symbol":"000001.SZ"}', "股票状态"),
    ("get_index_weights", '{"index_symbol":"000300.SH"}', "指数权重"),
    ("get_income_sheet", '{"symbol":"000001.SZ"}', "利润表"),
    ("get_balance_sheet", '{"symbol":"000001.SZ"}', "资产负债表"),
    ("get_cash_flow_sheet", '{"symbol":"000001.SZ"}', "现金流量表"),
    ("get_stock_announcement", '{"symbol":"000001.SZ","count":3}', "公告数据"),
    ("get_stock_rights_issue", '{"symbol":"000001.SZ"}', "配股数据"),
    ("get_stock_split", '{"symbol":"000001.SZ"}', "拆股数据"),
    ("get_stock_repurchase", '{"symbol":"000001.SZ"}', "回购数据"),
    # 宏观数据
    ("get_macro_national_economy", '{"indicator":"GDP","count":3}', "国民经济"),
    ("get_macro_cpi", '{"count":3}', "CPI"),
    ("get_macro_ppi", '{"count":3}', "PPI"),
    ("get_macro_pmi", '{"count":3}', "PMI"),
    # 跨境与债券
    ("get_hk_stock_daily", '{"symbol":"00700.HK","count":3}', "港股日线"),
    ("get_us_stock_daily", '{"symbol":"AAPL.US","count":3}', "美股日线"),
    ("get_bond_daily", '{"symbol":"110044.SH","count":3}', "债券行情"),
    # 基金期货期权
    ("get_fund_list", '{}', "基金列表"),
    ("get_fund_daily", '{"symbol":"510050.SH","count":3}', "基金日线"),
    ("get_future_list", '{}', "期货列表"),
    ("get_future_daily", '{"symbol":"rb2501.SHF","count":3}', "期货日线"),
    ("get_option_daily", '{"symbol":"10000001.SH","count":3}', "期权日线"),
    ("probe_tables", '{}', "探测数据表"),
    ("probe_instruments", '{}', "探测instruments表"),
]


def extract_json(text):
    """从混合输出（日志+JSON）中提取最后的 JSON 对象"""
    text = text.strip()
    if not text:
        return None
    # 尝试直接解析
    try:
        return json.loads(text)
    except:
        pass
    # 尝试从末尾提取 JSON（处理 mixed stdout）
    # 搜索最后一个 JSON 对象起始位置
    # 策略：从后向前找 \n{ 或 completed...{" 模式
    patterns = [
        r'completed\.\.\.\s*(\{[\s\S]*)',
        r'\n(\{[\s\S]*)',
        r'(\{[\s\S]*)',
    ]
    for pat in patterns:
        m = re.search(pat, text)
        if m:
            candidate = m.group(1)
            try:
                return json.loads(candidate)
            except:
                pass
    # fallback: 从最后一个 { 开始尝试
    idx = text.rfind('{')
    while idx >= 0:
        try:
            return json.loads(text[idx:])
        except:
            idx = text.rfind('{', 0, idx)
    return None


def run_test(func, params_str, desc):
    """运行单个测试"""
    cmd = CLI + ["--function", func, "--params", params_str]
    cmd_str = " ".join(cmd)
    print(f"\n{'='*60}")
    print(f"测试: {func}")
    print(f"描述: {desc}")
    print(f"命令: {cmd_str}")
    
    start = time.time()
    try:
        result = subprocess.run(
            cmd,
            capture_output=True,
            text=True,
            timeout=120,
            cwd="/Users/yuping/Downloads/git/newwebcli/webcli-final"
        )
        duration = int(time.time() - start)
        
        stdout = result.stdout.strip()
        stderr = result.stderr.strip()
        
        # 提取 JSON (stdout 应该只包含 JSON)
        data = extract_json(stdout)
        
        if data is None:
            status = "parse_error"
            print(f"结果: ❌ JSON 解析失败 ({duration}s)")
            record = {
                "_meta": {"function": func, "params": json.loads(params_str), "desc": desc, 
                         "duration": duration, "status": status, "command": cmd_str},
                "raw_stdout": stdout[-2000:] if len(stdout) > 2000 else stdout,
                "stderr": stderr[-300:] if len(stderr) > 300 else stderr
            }
        elif "error" in data:
            status = "error"
            print(f"结果: ⚠️ 返回错误: {data.get('error','')} ({duration}s)")
            record = {
                "_meta": {"function": func, "params": json.loads(params_str), "desc": desc,
                         "duration": duration, "status": status, "command": cmd_str},
                **data
            }
        else:
            status = "success"
            print(f"结果: ✅ 成功 ({duration}s)")
            record = {
                "_meta": {"function": func, "params": json.loads(params_str), "desc": desc,
                         "duration": duration, "status": status, "command": cmd_str},
                **data
            }
        
        # 截断 data 字段避免文件过大
        if "data" in record and isinstance(record["data"], list) and len(record["data"]) > 20:
            record["data_preview"] = record["data"][:5]
            record["data_count"] = len(record["data"])
            del record["data"]
        elif "data" in record and isinstance(record["data"], dict) and len(str(record["data"])) > 2000:
            record["data_preview"] = {k: record["data"][k] for k in list(record["data"].keys())[:10]}
            del record["data"]
        
    except subprocess.TimeoutExpired:
        duration = int(time.time() - start)
        status = "timeout"
        print(f"结果: ⏱️ 超时 ({duration}s)")
        record = {
            "_meta": {"function": func, "params": json.loads(params_str), "desc": desc,
                     "duration": duration, "status": status, "command": cmd_str}
        }
    except Exception as e:
        duration = int(time.time() - start)
        status = "exception"
        print(f"结果: ❌ 异常: {e} ({duration}s)")
        record = {
            "_meta": {"function": func, "params": json.loads(params_str), "desc": desc,
                     "duration": duration, "status": status, "command": cmd_str, "error": str(e)}
        }
    
    with open(OUT_JSONL, "a") as f:
        f.write(json.dumps(record, ensure_ascii=False, default=str) + "\n")
    
    # 写入进度文件
    with open("/tmp/bq_test_progress.txt", "w") as f:
        f.write(f"{func}: {status} ({duration}s)\n")
        f.flush()
    
    return record


def generate_report():
    """生成 Markdown 测试报告"""
    results = []
    with open(OUT_JSONL) as f:
        for line in f:
            try:
                results.append(json.loads(line))
            except:
                pass
    
    md = f"""# BigQuant 接口测试报告

> 测试时间: {datetime.now().strftime('%Y-%m-%d %H:%M:%S')}
> 测试环境: BigQuant AIStudio Notebook
> CLI 路径: `data_source/bigquant/bigquant_data_cli.js`

## 测试结果概览

| 接口 | 描述 | 状态 | 耗时(s) |
|------|------|------|---------|
"""
    
    success_count = 0
    error_count = 0
    timeout_count = 0
    
    for r in results:
        meta = r.get("_meta", {})
        func = meta.get("function", "?")
        desc = meta.get("desc", "")
        status = meta.get("status", "?")
        duration = meta.get("duration", 0)
        
        status_emoji = {"success": "✅", "empty": "⚠️", "error": "⚠️", 
                       "parse_error": "❌", "timeout": "⏱️", "exception": "❌"}.get(status, "?")
        status_text = {"success": "成功", "empty": "空数据", "error": "返回错误",
                      "parse_error": "解析失败", "timeout": "超时", "exception": "异常"}.get(status, status)
        
        if status == "success":
            success_count += 1
        elif status in ("error", "parse_error", "exception"):
            error_count += 1
        elif status == "timeout":
            timeout_count += 1
        
        md += f"| `{func}` | {desc} | {status_emoji} {status_text} | {duration}s |\n"
    
    md += f"""
**统计**: 共 {len(results)} 个接口 | ✅ 成功 {success_count} | ⚠️ 空数据/错误 {error_count} | ⏱️ 超时 {timeout_count}

---

## 详细测试结果

"""
    
    for r in results:
        meta = r.get("_meta", {})
        func = meta.get("function", "?")
        desc = meta.get("desc", "")
        status = meta.get("status", "?")
        duration = meta.get("duration", 0)
        cmd = meta.get("command", "")
        
        status_emoji = {"success": "✅", "empty": "⚠️", "error": "⚠️", 
                       "parse_error": "❌", "timeout": "⏱️", "exception": "❌"}.get(status, "?")
        
        md += f"""### {func}

- **描述**: {desc}
- **状态**: {status_emoji} {status}
- **耗时**: {duration}s

**命令**:
```bash
{cmd}
```

"""
        
        if "raw_stdout" in r:
            md += f"**原始输出 (前500字符)**:\n```\n{r['raw_stdout'][:500]}\n```\n\n"
        elif "data_preview" in r:
            md += f"**数据预览**:\n```json\n{json.dumps(r['data_preview'], ensure_ascii=False, indent=2)[:800]}\n```\n\n"
        elif "data" in r:
            data_str = json.dumps(r["data"], ensure_ascii=False, indent=2)
            if len(data_str) > 1000:
                md += f"**数据预览 (截断)**:\n```json\n{data_str[:1000]}...\n```\n\n"
            else:
                md += f"**返回数据**:\n```json\n{data_str}\n```\n\n"
        
        if "error" in r and not isinstance(r.get("error"), str):
            md += f"**错误信息**:\n```json\n{json.dumps(r['error'], ensure_ascii=False, indent=2)[:500]}\n```\n\n"
        elif "error" in r:
            md += f"**错误信息**: {r['error'][:200]}\n\n"
        
        md += "---\n\n"
    
    with open(OUT_MD, "w") as f:
        f.write(md)
    
    print(f"\n报告已生成: {OUT_MD}")
    print(f"JSONL 原始数据: {OUT_JSONL}")


if __name__ == "__main__":
    # 检查已有结果，支持断点续跑
    completed = set()
    if os.path.exists(OUT_JSONL) and os.path.getsize(OUT_JSONL) > 0:
        with open(OUT_JSONL) as f:
            for line in f:
                try:
                    d = json.loads(line)
                    completed.add(d["_meta"]["function"])
                except:
                    pass
        print(f"检测到 {len(completed)} 个已完成测试，将跳过这些接口...")
    else:
        # 清空旧结果
        open(OUT_JSONL, "w").close()
    
    total = len(TESTS)
    pending = [(i, func, params, desc) for i, (func, params, desc) in enumerate(TESTS, 1) if func not in completed]
    
    for idx, (i, func, params, desc) in enumerate(pending, 1):
        print(f"\n[{i}/{total}] ", end="")
        run_test(func, params, desc)
        # 每个测试之间稍微等待，避免 rate limit
        if idx < len(pending):
            time.sleep(2)
    
    generate_report()
    print("\n全部测试完成!")
