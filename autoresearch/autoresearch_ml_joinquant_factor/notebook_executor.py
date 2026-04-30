#!/usr/bin/env python
# coding: utf-8
"""
JoinQuant Notebook 执行器 (ML 版本)

薄封装：通过 subprocess 调用 node_api/joinquant_notebook/run-skill.js

⚠️  此文件为基础设施文件，agent 不可修改。
"""

import json
import subprocess
from pathlib import Path
from typing import Any, Dict, List, Optional

SKILL_DIR = Path(__file__).resolve().parent.parent / "node_api" / "joinquant_notebook"


class ExecutorError(Exception):
    pass


def _run_skill(subcommand: str, **kwargs) -> Dict[str, Any]:
    """Call run-skill.js, parse stdout last line JSON."""
    cmd = ["node", "run-skill.js", subcommand]
    for key, value in kwargs.items():
        if value is not None and value != "" and value is not False:
            flag = "--" + key.replace("_", "-")
            if isinstance(value, bool):
                cmd.append(flag)
            else:
                cmd += [flag, str(value)]
    result = subprocess.run(cmd, capture_output=True, text=True, timeout=kwargs.get("timeout", 600), cwd=str(SKILL_DIR))
    if result.returncode != 0:
        raise ExecutorError(f"run-skill.js failed: {result.stderr[:500]}")
    for line in reversed(result.stdout.strip().split("\n")):
        try:
            return json.loads(line)
        except json.JSONDecodeError:
            continue
    raise ExecutorError(f"No JSON in run-skill.js output")


def run_notebook(strategy_file: str = "", start_date: str = "", end_date: str = "",
                 capital: str = "", freq: str = "", benchmark: str = "",
                 notebook_id: str = "", **kwargs) -> dict:
    return _run_skill("run-notebook", code=strategy_file,
                       start=start_date, end=end_date,
                       capital=capital, freq=freq, benchmark=benchmark,
                       notebook_id=notebook_id, **kwargs)


def list_notebooks() -> list:
    return _run_skill("list-notebooks")
