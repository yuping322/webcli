# node_api 目标源规范合规报告

> 生成于：2026-07-17T08:10:47.989Z  
> 扫描目录：`/Users/fengzhi/Downloads/git/webcli/node_api`  
> 扫描目标源数：18  
> 三件套合规：18/18  
> 关键违规总数：0  
> 警告总数：65

## 1. 合规矩阵

| source | pkg | README | paths.js | run-skill.js | tests/ | pattern | critical | warnings |
| --- | :---: | :---: | :---: | :---: | :---: | :---: | ---: | ---: |
| `10jqka_backtest` | ❌ | ✅ | ✅ createPaths<br>✅ PATHS<br>⚠️ flat | ✅ | ✅ tests/ | minimal | 0 | 4 |
| `baidu_api` | ✅ | ✅ | ✅ createPaths<br>✅ PATHS<br>✅ only PATHS | ✅ | ✅ tests/ | object | 0 | 3 |
| `bigquant_strategy` | ❌ | ✅ | ✅ createPaths<br>✅ PATHS<br>⚠️ flat | ✅ | ✅ tests/ | minimal | 0 | 4 |
| `chatglm` | ✅ | ✅ | ✅ createPaths<br>✅ PATHS<br>✅ only PATHS | ✅ | ✅ tests/ | object | 0 | 3 |
| `chatgpt_api` | ✅ | ✅ | ✅ createPaths<br>✅ PATHS<br>✅ only PATHS | ✅ | ✅ tests/ | object | 0 | 3 |
| `deepseek-js-api` | ✅ | ✅ | ✅ createPaths<br>✅ PATHS<br>✅ only PATHS | ✅ | ✅ tests/ | object | 0 | 3 |
| `doubao_api` | ✅ | ✅ | ✅ createPaths<br>✅ PATHS<br>✅ only PATHS | ✅ | ✅ tests/ | object | 0 | 3 |
| `gemini_api` | ❌ | ✅ | ✅ createPaths<br>✅ PATHS<br>✅ only PATHS | ✅ | ✅ tests/ | object | 0 | 3 |
| `guorn_strategy` | ❌ | ❌ | ✅ createPaths<br>✅ PATHS<br>⚠️ flat | ✅ | ✅ tests/ | expanded | 0 | 5 |
| `joinquant_notebook` | ❌ | ✅ | ✅ createPaths<br>✅ PATHS<br>⚠️ flat | ✅ | ✅ tests/ | expanded | 0 | 4 |
| `joinquant_strategy` | ❌ | ✅ | ✅ createPaths<br>✅ PATHS<br>⚠️ flat | ✅ | ✅ tests/ | expanded | 0 | 5 |
| `kimi_api` | ✅ | ✅ | ✅ createPaths<br>✅ PATHS<br>✅ only PATHS | ✅ | ✅ tests/ | object | 0 | 3 |
| `lixinger-screener` | ❌ | ✅ | ✅ createPaths<br>✅ PATHS<br>⚠️ flat | ✅ | ✅ tests/ | expanded | 0 | 3 |
| `ricequant-wizard` | ❌ | ✅ | ✅ createPaths<br>✅ PATHS<br>⚠️ flat | ✅ | ✅ tests/ | minimal | 0 | 4 |
| `ricequant_strategy` | ❌ | ✅ | ✅ createPaths<br>✅ PATHS<br>⚠️ flat | ✅ | ✅ tests/ | minimal | 0 | 5 |
| `thsquant_strategy` | ❌ | ✅ | ✅ createPaths<br>✅ PATHS<br>⚠️ flat | ✅ | ✅ tests/ | minimal | 0 | 4 |
| `volcengine_api` | ❌ | ✅ | ✅ createPaths<br>✅ PATHS<br>✅ only PATHS | ✅ | ✅ tests/ | object | 0 | 3 |
| `zhipu-api` | ✅ | ✅ | ✅ createPaths<br>✅ PATHS<br>✅ only PATHS | ✅ | ✅ tests/ | object | 0 | 3 |

图例：✅ 通过；❌ 不通过（关键）；⚠️ 警告（需关注但非阻塞）

## 2. 关键违规分组

_No critical violations._

## 3. 警告一览

- `10jqka_backtest` — keeps legacy flat exports (SESSION_FILE etc.) — safe to remove once downstream migrates to PATHS.xxx; missing package.json (not picked up by workspaces); has 2 non-canonical top-level .md file(s); has 2 exploration script(s) at top level
- `baidu_api` — has 22 non-canonical top-level .md file(s); has 3 exploration script(s) at top level; has 11 execution-record .md at top level
- `bigquant_strategy` — keeps legacy flat exports (SESSION_FILE etc.) — safe to remove once downstream migrates to PATHS.xxx; missing package.json (not picked up by workspaces); has 2 non-canonical top-level .md file(s); has 26 exploration script(s) at top level
- `chatglm` — has 7 non-canonical top-level .md file(s); has 2 exploration script(s) at top level; has 4 execution-record .md at top level
- `chatgpt_api` — has 23 non-canonical top-level .md file(s); has 4 exploration script(s) at top level; has 2 execution-record .md at top level
- `deepseek-js-api` — has 8 non-canonical top-level .md file(s); has 6 exploration script(s) at top level; has 1 execution-record .md at top level
- `doubao_api` — has 11 non-canonical top-level .md file(s); has 11 exploration script(s) at top level; has 2 execution-record .md at top level
- `gemini_api` — missing package.json (not picked up by workspaces); has 13 non-canonical top-level .md file(s); has 1 exploration script(s) at top level
- `guorn_strategy` — keeps legacy flat exports (SESSION_FILE etc.) — safe to remove once downstream migrates to PATHS.xxx; missing package.json (not picked up by workspaces); missing README.md; has 3 non-canonical top-level .md file(s); has 1 exploration script(s) at top level
- `joinquant_notebook` — keeps legacy flat exports (SESSION_FILE etc.) — safe to remove once downstream migrates to PATHS.xxx; missing package.json (not picked up by workspaces); has 6 non-canonical top-level .md file(s); has 1 exploration script(s) at top level
- `joinquant_strategy` — keeps legacy flat exports (SESSION_FILE etc.) — safe to remove once downstream migrates to PATHS.xxx; missing package.json (not picked up by workspaces); has 6 non-canonical top-level .md file(s); has 5 backup file(s) at top level; has 6 exploration script(s) at top level
- `kimi_api` — has 8 non-canonical top-level .md file(s); has 1 exploration script(s) at top level; has 2 execution-record .md at top level
- `lixinger-screener` — keeps legacy flat exports (SESSION_FILE etc.) — safe to remove once downstream migrates to PATHS.xxx; missing package.json (not picked up by workspaces); has 1 exploration script(s) at top level
- `ricequant-wizard` — keeps legacy flat exports (SESSION_FILE etc.) — safe to remove once downstream migrates to PATHS.xxx; missing package.json (not picked up by workspaces); has 1 non-canonical top-level .md file(s); has 1 exploration script(s) at top level
- `ricequant_strategy` — keeps legacy flat exports (SESSION_FILE etc.) — safe to remove once downstream migrates to PATHS.xxx; missing package.json (not picked up by workspaces); has 17 non-canonical top-level .md file(s); has 1 exploration script(s) at top level; has 1 execution-record .md at top level
- `thsquant_strategy` — keeps legacy flat exports (SESSION_FILE etc.) — safe to remove once downstream migrates to PATHS.xxx; missing package.json (not picked up by workspaces); has 3 non-canonical top-level .md file(s); has 1 exploration script(s) at top level
- `volcengine_api` — missing package.json (not picked up by workspaces); has 5 non-canonical top-level .md file(s); has 3 exploration script(s) at top level
- `zhipu-api` — has 8 non-canonical top-level .md file(s); has 2 exploration script(s) at top level; has 2 execution-record .md at top level

## 4. 三件套修复队列（按严重度排序）

_No fix needed._

## 5. 附：原始数据

| source | 关键违规 | 警告 |
| --- | --- | --- |
| `10jqka_backtest` | — | `keeps legacy flat exports (SESSION_FILE etc.) — safe to remove once downstream migrates to PATHS.xxx`<br>`missing package.json (not picked up by workspaces)`<br>`has 2 non-canonical top-level .md file(s)`<br>`has 2 exploration script(s) at top level` |
| `baidu_api` | — | `has 22 non-canonical top-level .md file(s)`<br>`has 3 exploration script(s) at top level`<br>`has 11 execution-record .md at top level` |
| `bigquant_strategy` | — | `keeps legacy flat exports (SESSION_FILE etc.) — safe to remove once downstream migrates to PATHS.xxx`<br>`missing package.json (not picked up by workspaces)`<br>`has 2 non-canonical top-level .md file(s)`<br>`has 26 exploration script(s) at top level` |
| `chatglm` | — | `has 7 non-canonical top-level .md file(s)`<br>`has 2 exploration script(s) at top level`<br>`has 4 execution-record .md at top level` |
| `chatgpt_api` | — | `has 23 non-canonical top-level .md file(s)`<br>`has 4 exploration script(s) at top level`<br>`has 2 execution-record .md at top level` |
| `deepseek-js-api` | — | `has 8 non-canonical top-level .md file(s)`<br>`has 6 exploration script(s) at top level`<br>`has 1 execution-record .md at top level` |
| `doubao_api` | — | `has 11 non-canonical top-level .md file(s)`<br>`has 11 exploration script(s) at top level`<br>`has 2 execution-record .md at top level` |
| `gemini_api` | — | `missing package.json (not picked up by workspaces)`<br>`has 13 non-canonical top-level .md file(s)`<br>`has 1 exploration script(s) at top level` |
| `guorn_strategy` | — | `keeps legacy flat exports (SESSION_FILE etc.) — safe to remove once downstream migrates to PATHS.xxx`<br>`missing package.json (not picked up by workspaces)`<br>`missing README.md`<br>`has 3 non-canonical top-level .md file(s)`<br>`has 1 exploration script(s) at top level` |
| `joinquant_notebook` | — | `keeps legacy flat exports (SESSION_FILE etc.) — safe to remove once downstream migrates to PATHS.xxx`<br>`missing package.json (not picked up by workspaces)`<br>`has 6 non-canonical top-level .md file(s)`<br>`has 1 exploration script(s) at top level` |
| `joinquant_strategy` | — | `keeps legacy flat exports (SESSION_FILE etc.) — safe to remove once downstream migrates to PATHS.xxx`<br>`missing package.json (not picked up by workspaces)`<br>`has 6 non-canonical top-level .md file(s)`<br>`has 5 backup file(s) at top level`<br>`has 6 exploration script(s) at top level` |
| `kimi_api` | — | `has 8 non-canonical top-level .md file(s)`<br>`has 1 exploration script(s) at top level`<br>`has 2 execution-record .md at top level` |
| `lixinger-screener` | — | `keeps legacy flat exports (SESSION_FILE etc.) — safe to remove once downstream migrates to PATHS.xxx`<br>`missing package.json (not picked up by workspaces)`<br>`has 1 exploration script(s) at top level` |
| `ricequant-wizard` | — | `keeps legacy flat exports (SESSION_FILE etc.) — safe to remove once downstream migrates to PATHS.xxx`<br>`missing package.json (not picked up by workspaces)`<br>`has 1 non-canonical top-level .md file(s)`<br>`has 1 exploration script(s) at top level` |
| `ricequant_strategy` | — | `keeps legacy flat exports (SESSION_FILE etc.) — safe to remove once downstream migrates to PATHS.xxx`<br>`missing package.json (not picked up by workspaces)`<br>`has 17 non-canonical top-level .md file(s)`<br>`has 1 exploration script(s) at top level`<br>`has 1 execution-record .md at top level` |
| `thsquant_strategy` | — | `keeps legacy flat exports (SESSION_FILE etc.) — safe to remove once downstream migrates to PATHS.xxx`<br>`missing package.json (not picked up by workspaces)`<br>`has 3 non-canonical top-level .md file(s)`<br>`has 1 exploration script(s) at top level` |
| `volcengine_api` | — | `missing package.json (not picked up by workspaces)`<br>`has 5 non-canonical top-level .md file(s)`<br>`has 3 exploration script(s) at top level` |
| `zhipu-api` | — | `has 8 non-canonical top-level .md file(s)`<br>`has 2 exploration script(s) at top level`<br>`has 2 execution-record .md at top level` |
