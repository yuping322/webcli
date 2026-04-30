# Notebook 三态定位机制

控制 run-skill.js 如何选择目标 Notebook（新建、复用、指定）。

## 三态总览

| 参数 | 行为 | 适用场景 |
|------|------|----------|
| **(都不传)** | 自动：从 `output/` 找最近用过的 notebook，找到就复用，找不到才新建 | 批量任务、日常使用 |
| `--notebook-id xxx` | 直接使用指定 notebook，不创建 | 调试、继续执行已有 notebook |
| `--create-new` | 强制创建新 notebook | 需要独立环境、避免干扰 |

## 详细行为

### 1. 自动模式（默认）

```
都不传
  ├─ output/ 中有最近结果记录 → 复用该 notebook
  └─ output/ 中无记录 → 创建新 notebook
```

自动模式会检查 `output/` 目录下所有 `joinquant-notebook-result-{name}-*.json`（或 `ricequant-notebook-result-{name}-*.json`）文件，找到最近一次使用的 notebook 路径，直接复用。

### 2. 指定模式 (`--notebook-id`)

```
--notebook-id user/xxx/notebooks/test.ipynb
  └─ 直接使用该 notebook，跳过创建/复用逻辑
```

### 3. 强制新建模式 (`--create-new`)

```
--create-new
  └─ 强制调用 createNotebook API 创建新 notebook
```

## 使用示例

```bash
# 自动模式（默认）
node joinquant_notebook/run-skill.js run-notebook --code strategy.py

# 指定 notebook
node joinquant_notebook/run-skill.js run-notebook \
  --code strategy.py \
  --notebook-id user/123456/notebooks/my_test.ipynb

# 强制新建
node joinquant_notebook/run-skill.js run-notebook \
  --code strategy.py \
  --create-new

# 新建 + 自动清理
node joinquant_notebook/run-skill.js run-notebook \
  --code strategy.py \
  --create-new --no-delete

# execute-cell 同样支持
node joinquant_notebook/run-skill.js execute-cell \
  --cell-index 0 \
  --notebook-id user/123456/notebooks/test.ipynb

node joinquant_notebook/run-skill.js execute-cell \
  --code strategy.py \
  --create-new
```

## 子命令对照

| 子命令 | 默认行为 | --notebook-id | --create-new |
|--------|----------|---------------|--------------|
| `run-notebook` | 自动复用/新建 | 使用指定 notebook | 强制新建 |
| `create-notebook` | 创建新 notebook | 跳过创建，直接返回指定 notebook | 强制新建 |
| `execute-cell` | 自动复用/新建 | 使用指定 notebook | 强制新建 |

## 输出中标记

输出结果中的 `newNotebookCreated` 和 `reuseNotebook` 字段标识实际行为：

```json
{
  "notebook_id": "strategy_run_20260430_120006.ipynb",
  "notebook_url": "https://...",
  "newNotebookCreated": true,
  "reuseNotebook": false
}
```

## 实现文件

| 平台 | 核心逻辑 | CLI 入口 |
|------|----------|----------|
| JoinQuant | `joinquant_notebook/request/test-joinquant-notebook.js` | `joinquant_notebook/run-skill.js` |
| RiceQuant | `ricequant_strategy/request/test-ricequant-notebook.js` | `ricequant_strategy/run-strategy.js` |
