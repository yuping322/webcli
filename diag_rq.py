#!/usr/bin/env python3
import json, subprocess, os
os.environ["RICEQUANT_SESSION_FILE"] = "/Users/yuping/Downloads/git/newwebcli/webcli-final/node_api/.sessions/ricequant.json"
os.environ["RICEQUANT_NOTEBOOK_URL"] = "https://www.ricequant.com/research/user/user_497381"
CLI = "/Users/yuping/Downloads/git/newwebcli/webcli-final/data_source/ricequant/ricequant_data_cli.js"

cmd = ["node", CLI, "get_stock_daily", '{"symbol":"000001.XSHE","count":3}']
print("Running:", " ".join(cmd))
try:
    r = subprocess.run(cmd, capture_output=True, text=True, timeout=60)
    print("RC:", r.returncode)
    print("STDOUT:", r.stdout[-300:] if r.stdout else "(empty)")
    print("STDERR:", r.stderr[-300:] if r.stderr else "(empty)")
except Exception as e:
    print("Exception:", e)
