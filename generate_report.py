#!/usr/bin/env python3
import json

with open("/Users/yuping/Downloads/git/newwebcli/webcli-final/data_source/docs/RICEQUANT_PHASE1_RESULT.json") as f:
    results = json.load(f)

md = ["# RiceQuant Phase 1 接口全量测试报告", "", f"> 总计: {len(results)} 个接口", ""]

# Summary stats
status_counts = {}
for r in results:
    s = r.get("status", "unknown")
    status_counts[s] = status_counts.get(s, 0) + 1

md.append("## 结果概览")
md.append("")
md.append("| 状态 | 数量 | 说明 |")
md.append("|------|------|------|")
md.append(f"| 成功 | {status_counts.get('success', 0)} | 返回有效数据 |")
md.append(f"| 不支持 | {status_counts.get('unsupported', 0)} | 平台无权限/无此接口 |")
md.append(f"| 错误 | {status_counts.get('error', 0)} | 执行报错 |")
md.append(f"| 未知 | {status_counts.get('unknown', 0)} | 输出格式异常 |")
md.append("")

# Working interfaces
working = [r for r in results if r.get("status") == "success"]
if working:
    md.append("## 可用接口 ({}个)".format(len(working)))
    md.append("")
    for r in working:
        cmd = r["command"].replace("|", "\\|")
        md.append(f"### {r['function']} ({r['category']})")
        md.append("")
        md.append(f"**命令**: `{cmd}`")
        md.append("")
        md.append(f"**返回摘要**: {r.get('summary','')}")
        md.append("")
        md.append("```json")
        md.append(json.dumps(r.get("output", {}), ensure_ascii=False, indent=2)[:1500])
        md.append("```")
        md.append("")

# Non-working interfaces
non_working = [r for r in results if r.get("status") != "success"]
if non_working:
    md.append("## 不可用/异常接口 ({}个)".format(len(non_working)))
    md.append("")
    md.append("| # | 接口 | 分类 | 状态 | 摘要 | 命令 |")
    md.append("|---|---|---|---|---|---|")
    for r in non_working:
        cmd = r["command"].replace("|", "\\|")
        md.append(f"| {r['index']} | {r['function']} | {r['category']} | {r['status']} | {r.get('summary','')} | `{cmd}` |")
    md.append("")
    for r in non_working:
        cmd = r["command"].replace("|", "\\|")
        md.append(f"### {r['function']} ({r['category']}) - {r['status']}")
        md.append("")
        md.append(f"**命令**: `{cmd}`")
        md.append("")
        md.append("```json")
        md.append(json.dumps(r.get("output", {}), ensure_ascii=False, indent=2)[:800])
        md.append("```")
        md.append("")

with open("/Users/yuping/Downloads/git/newwebcli/webcli-final/data_source/docs/RICEQUANT_PHASE1_FULL_REPORT.md", "w") as f:
    f.write("\n".join(md))

print("Report saved to RICEQUANT_PHASE1_FULL_REPORT.md")
import time
time.sleep(5)
