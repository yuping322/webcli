#!/usr/bin/env python3
"""
JoinQuant 平台回测执行器

薄封装：通过 subprocess 调用 node_api/joinquant_strategy/run-skill.js

Session 文件路径: node_api/joinquant_strategy/data/session.json

⚠️  此文件为基础设施文件，agent 不可修改。只改 strategy.py。
"""

import json
import subprocess
from pathlib import Path
from typing import Any, Dict, List, Optional

SKILL_DIR = Path(__file__).resolve().parent.parent / "node_api" / "joinquant_strategy"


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


def run_backtest(strategy_id: str = "", strategy_file: str = "",
                 start_date: str = "", end_date: str = "",
                 capital: str = "", freq: str = "", benchmark: str = "",
                 no_wait: bool = False, **kwargs) -> dict:
    return _run_skill("run-backtest", id=strategy_id, code=strategy_file,
                       start=start_date, end=end_date,
                       capital=capital, freq=freq, benchmark=benchmark,
                       no_wait=no_wait, **kwargs)


def wait_for_completion(strategy_id: str = "", backtest_id: str = "",
                        max_wait_seconds: int = 600, poll_interval: int = 15) -> dict:
    return _run_skill("wait", id=strategy_id, backtest_id=backtest_id,
                       max_wait=max_wait_seconds, poll_interval=poll_interval)


def fetch_results(strategy_id: str = "", backtest_id: str = "",
                  save_dir: str = "") -> dict:
    return _run_skill("fetch", id=strategy_id, backtest_id=backtest_id,
                       save_dir=save_dir)


def list_strategies() -> list:
    return _run_skill("list-strategies")


def list_backtests(strategy_id: str) -> list:
    return _run_skill("list-backtests", id=strategy_id)


def get_backtest_detail(backtest_id: str) -> dict:
    return _run_skill("get-backtest-detail", backtest_id=backtest_id)
