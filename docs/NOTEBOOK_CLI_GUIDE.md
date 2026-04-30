# run-skill.js CLI 统一方案 - Notebook 平台

本文档展示 Notebook 平台的统一 CLI 接口用法和超时处理策略。

## 前置条件

```bash
cd /Users/fengzhi/Downloads/git/webcli/node_api
```

## 通用参数说明

| 参数 | 说明 | 默认值 |
|------|------|--------|
| `--code <path>` | Python 策略文件路径 (.py) | run-notebook 必填 |
| `--notebook-id <id>` | Notebook ID（路径格式，如 test.ipynb） | - |
| `--notebook-url <url>` | Notebook 基础 URL | 自动从 session 推导 |
| `--name <name>` | Notebook 名称前缀 | strategy_run |
| `--kernel <name>` | Kernel 名称 | python3 |
| `--cell-index <n>` | Cell 索引（从0开始），逗号分隔多个 | last |
| `--timeout <ms>` | 执行超时（毫秒） | 600000 (10分钟) |
| `--mode <mode>` | 执行模式: all（全量Cell）, partial（仅指定Cell） | partial |
| `--create-new` | 强制创建新 Notebook（不复用） | false |
| `--headed` | 浏览器可视化模式 | false |
| `--no-shutdown` | 执行后不关闭 kernel | false |
| `--no-delete` | 执行后不删除临时 Notebook | false |

---

## Notebook 定位三态模型

Notebook 命令通过三种方式定位目标 Notebook：

| 方式 | 参数 | 行为 |
|------|------|------|
| **自动复用** | （不传 notebook 定位参数） | 查找最近有错误的 Notebook 复用，否则新建 |
| **指定复用** | `--notebook-id <id>` | 直接使用已有 Notebook，跳过自动创建 |
| **强制新建** | `--create-new` | 创建全新 Notebook，不复用任何已有 Notebook |

**自动复用策略**：仅复用 `--no-delete` 保留的 Notebook（`autoDeleteNotebook: false`），已自动删除的 Notebook 不会被复用。

---

## 1. JoinQuant Notebook

### 1.1 基础命令

```bash
# 运行 Notebook（快捷模式：创建→执行→删除）
node joinquant_notebook/run-skill.js run-notebook --code <策略文件.py>

# 运行 Notebook（指定超时 30 分钟）
node joinquant_notebook/run-skill.js run-notebook --code <策略文件.py> --timeout 1800000

# 运行 Notebook（全量执行所有 Cell）
node joinquant_notebook/run-skill.js run-notebook --code <策略文件.py> --mode all

# 创建 Notebook（带代码）
node joinquant_notebook/run-skill.js create-notebook --code <策略文件.py> --name "因子分析"

# 创建 Notebook（指定已有 Notebook 写入代码）
node joinquant_notebook/run-skill.js create-notebook --code <策略文件.py> --notebook-id test.ipynb

# 执行特定 Cell（指定 Notebook）
node joinquant_notebook/run-skill.js execute-cell --notebook-id <notebookID> --cell-index 0

# 执行 Cell（自动创建 Notebook 并执行）
node joinquant_notebook/run-skill.js execute-cell --code <策略文件.py>

# 执行 Cell（强制新建 Notebook 执行）
node joinquant_notebook/run-skill.js execute-cell --code <策略文件.py> --create-new --name "quick_test"

# 列出所有 Notebooks
node joinquant_notebook/run-skill.js list-notebooks

# 删除 Notebook
node joinquant_notebook/run-skill.js delete-notebook --notebook-id <notebookID>
```

### 1.2 高级用法

```bash
# 保留 Notebook 和 Kernel（调试用）
node joinquant_notebook/run-skill.js run-notebook --code <策略文件.py> --no-shutdown --no-delete

# 指定 Notebook URL（多账号场景）
node joinquant_notebook/run-skill.js run-notebook \
  --code <策略文件.py> \
  --notebook-url "https://www.joinquant.com/research?target=research&url=/user/xxx/notebooks/test.ipynb"

# 执行 Notebook 中多个 Cell
node joinquant_notebook/run-skill.js run-notebook --code <策略文件.py> --cell-index 0,1,2

# 仅执行最后一个 Cell
node joinquant_notebook/run-skill.js run-notebook --code <策略文件.py> --mode partial

# 复用保留的 Notebook 继续调试
node joinquant_notebook/run-skill.js execute-cell --notebook-id <上次 --no-delete 保留的ID> --cell-index 0
```

---

## 2. 超时处理机制详解

### 2.1 超时类型对照表

| 超时类型 | 触发时机 | 默认时长 | 错误信息 |
|----------|----------|----------|----------|
| **代码执行超时** | WebSocket 执行 Cell 代码 | 600s (CLI `--timeout`) | `执行超时：${timeoutMs}ms` |
| **Session 获取超时** | 浏览器页面加载/登录 | 30s | `Timeout 30000ms exceeded` |
| **Notebook 创建超时** | HTTP API 调用 | 30s | `Request failed: fetch failed` |
| **Notebook 保存超时** | HTTP PUT 保存内容 | 30s | 网络相关错误 |
| **Kernel 启动超时** | Kernel session 创建 | 30s | `Failed to create kernel session` |

### 2.2 代码执行超时（最常见）

**场景**：策略代码运行时间超过 `--timeout` 设定值

**表现**：
```json
{
  "status": "error",
  "message": "执行超时：5000ms"
}
```

**处理策略**：

```bash
# 1. 增加超时时间（适合长周期回测）
node joinquant_notebook/run-skill.js run-notebook \
  --code strategy.py \
  --timeout 1800000  # 30分钟

# 2. 分段执行（将大任务拆分为多个 Cell）
# 在策略文件中添加标记注释分割逻辑块

# 3. 检查代码性能（避免死循环/大数据量操作）
```

**自动处理机制**：
- 超时后 WebSocket 连接断开
- 已执行的部分结果**不会**自动保存（超时是异常中断）
- 使用 `--no-delete` 保留 Notebook，之后可手动访问 Notebook URL 查看服务端状态

### 2.3 Session 获取超时

**场景**：登录态失效，需要重新获取 Session

**表现**：
```json
{
  "status": "error",
  "message": "Timeout 30000ms exceeded.\nCall log:\n  - navigating to \"...\", waiting until \"load\""
}
```

**处理策略**：

```bash
# 1. 使用 headed 模式手动完成登录
node joinquant_notebook/run-skill.js run-notebook \
  --code strategy.py \
  --headed

# 2. 检查网络连接
# 确保能访问 https://www.joinquant.com

# 3. 检查 .env 配置
# cat common_auth/.env | grep JOINQUANT
```

**自动重试机制**：
- Session 错误时自动重试 1 次（共 2 次尝试）
- 重试时强制刷新 Session（清除缓存重新登录）

### 2.4 Notebook 创建/保存超时

**场景**：网络抖动或服务器响应慢

**表现**：
```json
{
  "status": "error",
  "message": "Request failed: fetch failed"
}
```

**处理策略**：

```bash
# 1. 复用已有 Notebook（避免重复创建）
node joinquant_notebook/run-skill.js execute-cell \
  --notebook-id test.ipynb \
  --cell-index 0

# 2. 检查 Notebook URL 是否可达
```

### 2.5 复用已删除 Notebook 导致 404

**场景**：自动复用策略尝试复用一个已被自动删除的 Notebook

**表现**：
```json
{
  "status": "error",
  "message": "请求失败 404 ... No such file or directory: xxx.ipynb"
}
```

**处理策略**：
- 已修复：自动复用策略现在仅复用 `autoDeleteNotebook: false` 的 Notebook
- 如仍遇到 404，手动指定 `--create-new` 强制新建：
```bash
node joinquant_notebook/run-skill.js run-notebook --code strategy.py --create-new
```

---

## 3. 输出格式示例

### run-notebook 成功输出

```json
{
  "status": "finished",
  "notebook_id": "strategy_run_20260430_120006.ipynb",
  "notebook_url": "https://www.joinquant.com/user/xxx/notebooks/strategy_run_20260430_120006.ipynb",
  "executions": [
    {
      "cell_index": 0,
      "source": "print(\"hello\")",
      "status": "ok",
      "execution_count": 1,
      "text_output": "hello\n",
      "outputs": [
        {
          "output_type": "stream",
          "name": "stdout",
          "text": "hello\n"
        }
      ]
    }
  ],
  "mode": "partial",
  "newNotebookCreated": true,
  "autoShutdown": true,
  "autoDeleteNotebook": true
}
```

### execute-cell 成功输出

```json
{
  "status": "finished",
  "notebook_id": "test.ipynb",
  "cell_index": 0,
  "execution_count": 1,
  "outputs": [
    {
      "output_type": "stream",
      "name": "stdout",
      "text": "计算完成"
    }
  ],
  "text_output": "计算完成",
  "auto_created_notebook": false,
  "auto_deleted_notebook": false
}
```

### 超时输出

```json
{
  "status": "error",
  "message": "执行超时：5000ms"
}
```

### 参数缺失输出

```json
{"status": "error", "message": "run-notebook requires --code <file.py>"}
{"status": "error", "message": "execute-cell requires --notebook-id or --code"}
{"status": "error", "message": "delete-notebook requires --notebook-id"}
{"status": "error", "message": "Code file not found: /tmp/nonexistent.py"}
```

### 错误输出（代码语法错误）

```json
{
  "status": "finished",
  "notebook_id": "test.ipynb",
  "cell_index": 0,
  "execution_count": 1,
  "outputs": [
    {
      "output_type": "error",
      "ename": "SyntaxError",
      "evalue": "invalid syntax",
      "traceback": ["Traceback (most recent call last):", "..."]
    }
  ],
  "text_output": "SyntaxError: invalid syntax"
}
```

### 错误输出（无效 cell index）

```json
{
  "status": "error",
  "message": "Invalid cell index: 999",
  "notebook_id": "test.ipynb"
}
```

### 错误输出（Notebook 不存在 404）

```json
{
  "status": "error",
  "message": "请求失败 404 ... No such file or directory: nonexistent.ipynb"
}
```

---

## 4. 统一状态值

### 顶层状态（response.status）

| 值 | 含义 |
|----|------|
| `finished` | 成功完成（包括代码有语法错误但执行流程正常） |
| `error` | 系统/网络错误或代码执行超时 |

### Cell 内部状态（executions[].status）

| 值 | 含义 |
|----|------|
| `ok` | Cell 执行成功 |
| `error` | Cell 执行出错（语法错误/运行时错误） |

---

## 5. 故障排查指南

### 5.1 超时问题排查流程

```
1. 确认超时类型
   └─ 错误信息包含 "执行超时" → 代码执行超时 → 增加 --timeout
   └─ 错误信息包含 "Timeout 30000ms" → Session/网络超时 → 检查网络/Session
   └─ 错误信息包含 "fetch failed" → API 调用超时 → 重试或检查服务状态
   └─ 错误信息包含 "404" → Notebook 不存在 → 使用 --create-new

2. 检查策略代码
   └─ 是否存在死循环？
   └─ 是否在全量股票上执行复杂计算？
   └─ 是否下载大量数据？

3. 优化建议
   └─ 大数据量操作使用向量化（pandas/numpy）
   └─ 避免在循环中频繁调用 API
   └─ 使用缓存减少重复计算
```

### 5.2 常用诊断命令

```bash
# 快速测试（简单代码，验证环境正常）
echo 'print("hello")' > /tmp/test.py
node joinquant_notebook/run-skill.js run-notebook --code /tmp/test.py --timeout 30000

# 测试网络连通性
curl -I "https://www.joinquant.com"

# 检查 Session 文件
ls -la /Users/fengzhi/Downloads/git/webcli/node_api/.sessions/joinquant.session.json

# 查看 Session 内容（脱敏）
cat /Users/fengzhi/Downloads/git/webcli/node_api/.sessions/joinquant.session.json | \
  python3 -c "import sys,json; d=json.load(sys.stdin); print('cookies:', len(d.get('cookies', []))); print('timestamp:', d.get('timestamp'))"

# 检查保留的 Notebook 结果
ls -la /Users/fengzhi/Downloads/git/webcli/node_api/joinquant_notebook/data/
```

### 5.3 性能优化建议

```python
# ❌ 低效：逐只股票循环
for stock in stocks:
    df = get_price(stock)  # 每次 API 调用
    ma = df['close'].mean()

# ✅ 高效：向量化操作
prices = get_price(stocks)  # 一次性获取
ma = prices['close'].groupby(level=0).mean()

# ❌ 低效：频繁打印
for i in range(1000):
    print(f"处理第 {i} 只股票")  # IO 阻塞

# ✅ 高效：批量打印或静默执行
results = []
for i in range(1000):
    results.append(process(i))
print(f"完成 {len(results)} 只股票")
```

---

## 6. 注意事项

1. **所有命令需要先登录**（session 有效），支持自动重试 1 次
2. **run-notebook 必须传 `--code`**，否则报错 `run-notebook requires --code <file.py>`
3. **execute-cell 必须传 `--notebook-id` 或 `--code`**，否则报错
4. **代码语法错误返回 finished 状态**，但 outputs 中包含 error 类型输出（Jupyter 服务端检测）
5. **使用 `--headed`** 打开浏览器可视化，适用于调试登录问题
6. **默认自动清理**：执行完成后自动关闭 Kernel 和删除临时 Notebook
7. **自动复用仅限保留的 Notebook**：已自动删除的 Notebook 不会被复用，避免 404
8. **`--no-delete` 保留 Notebook** 后，可通过返回的 `notebook_id` + `execute-cell` 继续调试
9. **create-notebook 指定 `--notebook-id`** 时复用已有 Notebook 写入代码，不传则新建
10. 使用 `--help` 查看各命令完整帮助信息

---

## 7. 多平台对比（Notebook vs 回测）

| 特性 | Notebook 平台 | 回测平台 |
|------|--------------|----------|
| 执行环境 | Jupyter Kernel | 专有回测引擎 |
| 超时控制 | `--timeout` (ms) | `--max-wait` (s) |
| 结果获取 | 实时 WebSocket 输出 | HTTP 轮询等待 |
| 代码调试 | 支持（逐 Cell 执行） | 不支持 |
| 数据探查 | 灵活（任意 Python 代码） | 固定策略格式 |
| 适用场景 | 因子研究、数据分析 | 策略回测、绩效评估 |
| 错误类型 | 语法错误/运行时错误 | 策略逻辑错误 |
| 超时处理 | WebSocket 断开，中间结果可能丢失 | 后台继续运行，稍后 fetch |
| 生命周期 | 默认自动创建+删除 | 策略持久化在平台 |
