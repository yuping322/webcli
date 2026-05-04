#!/usr/bin/env python3
"""Quick test of 5 functions to verify JSON extraction fix"""
import json, subprocess, os, sys

CLI = "/Users/yuping/Downloads/git/newwebcli/webcli-final/data_source/ricequant/ricequant_data_cli.js"
os.environ["RICEQUANT_SESSION_FILE"] = "/Users/yuping/Downloads/git/newwebcli/webcli-final/node_api/.sessions/ricequant.json"
os.environ["RICEQUANT_NOTEBOOK_URL"] = "https://www.ricequant.com/research/user/user_497381"

def _extract_json(text: str):
    lines = text.strip().split("\n")
    try:
        return json.loads(text.strip())
    except:
        pass
    for i in range(len(lines) - 1, -1, -1):
        candidate = "\n".join(lines[i:]).strip()
        if any(candidate.startswith(p) for p in ["🔌", "使用代理", "Proxy", "http://", "https://", "Error"]):
            continue
        try:
            return json.loads(candidate)
        except:
            line = lines[i].strip()
            if line and not line.startswith("🔌"):
                try:
                    return json.loads(line)
                except:
                    pass
    return None

TESTS = [
    ("get_stock_info", '{"symbol":"000001.XSHE"}', "辅助"),
    ("get_all_securities", '{"types":["stock"]}', "辅助"),
    ("get_stock_daily", '{"symbol":"000001.XSHE","count":5}', "行情"),
    ("get_valuation", '{"symbol":"000001.XSHE","start_date":"2024-01-02","end_date":"2024-01-05"}', "估值"),
    ("get_concept_list", '{}', "板块"),
]

for i, (func, params, cat) in enumerate(TESTS, 1):
    print(f"[{i}/{len(TESTS)}] Testing {func} ...", file=sys.stderr)
    cmd = ["node", CLI, func, params]
    try:
        out = subprocess.run(cmd, capture_output=True, text=True, timeout=60).stdout.strip()
        parsed = _extract_json(out)
        if parsed is None:
            print(f"  FAIL: Could not extract JSON")
            print(f"  Raw: {out[:200]}")
        else:
            keys = list(parsed.keys()) if isinstance(parsed, dict) else []
            has_data = any(k in parsed for k in ["data", "count", "shape"])
            print(f"  OK: keys={keys}, has_data={has_data}")
    except Exception as e:
        print(f"  ERROR: {e}")

print("\nQuick test done.")
