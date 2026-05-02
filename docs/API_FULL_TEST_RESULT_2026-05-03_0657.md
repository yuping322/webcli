# 全量 API 接口实机测试记录
> 生成时间: 2026-05-03_06:57:20

## 一、聊天类 AI API

## ChatGLM
命令: `node run-skill.js chat --message '你好，请简单介绍一下自己' --no-stream`
输出:
```
◇ injected env (68) from ../common_auth/.env // tip: ⌘ suppress logs { quiet: true }
🔌 使用代理: http://127.0.0.1:7897
🔌 使用代理: http://127.0.0.1:7897
🔌 使用代理: http://127.0.0.1:7897
🔍 [chatglm] 正在验证缓存 Session...
✅ [chatglm] 缓存验证成功: chatglm-user
🚀 启动浏览器...
🍪 注入 8 个 cookies...
✅ Cookies 注入完成
✅ 浏览器就绪
[ChatGLM] 发送消息到 glm-5.1 (stream=false)...
📤 发送消息到 glm-5.1...
📝 内容: 你好，请简单介绍一下自己
   ✓ 找到输入框: textarea:not([type="password"])
   ✓ 按下回车发送
⏳ 等待响应...
   ⏳ 等待生成完成...
✅ 收到响应

━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
📨 ChatGLM 响应:
━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
分析请求：

用户要求简单介绍一下自己（“你好，请简单介绍一下自己”）。
需要遵循角色设定约束。

回顾角色约束：

角色：智谱清言，
━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
⏱️  耗时: 29.07s
🤖 模型: glm-5.1
🆔 请求 ID: N/A

⚠️ 页面被关闭 (close)
⚠️ Context 被关闭
```
---

## ChatGPT
命令: `node run-skill.js chat --message '你好，请简单介绍一下自己' --no-stream`
输出:
```
◇ injected env (68) from ../common_auth/.env // tip: ⌘ enable debugging { debug: true }
🔌 使用代理: http://127.0.0.1:7897
🔌 使用代理: http://127.0.0.1:7897
🔌 使用代理: http://127.0.0.1:7897
◇ injected env (0) from ../common_auth/.env // tip: ◈ encrypted .env [www.dotenvx.com]
🔍 [chatgpt] 正在验证缓存 Session...
⚠️ [chatgpt] 缓存已失效: 无法确认登录状态
🔍 [chatgpt] 尝试从本地浏览器提取...
   🔑 使用 Chrome profile: /Users/yuping/Library/Application Support/Google/Chrome/Default
   🌐 正在打开 ChatGPT...
⚠️ [chatgpt] 浏览器提取失败: page.goto: Timeout 30000ms exceeded.
Call log:
[2m  - navigating to "https://chatgpt.com/", waiting until "networkidle"[22m

🛡️ [chatgpt] 正在执行最终验证...
❌ [chatgpt] 验证失败: 无法确认登录状态
🤖 [chatgpt] 尝试执行浏览器自动化登录...
🔌 浏览器使用代理: http://127.0.0.1:7897
⚠️ [chatgpt] 浏览器登录失败: 未发现 ChatGPT 账号凭证

━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
❌ 发送失败
━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
无法获取 [chatgpt] 的有效会话。


❌ 执行失败: 无法获取 [chatgpt] 的有效会话。

[exit=1]
```
---

## Doubao
命令: `node run-skill.js chat '你好，请简单介绍一下自己' --no-stream`
输出:
```
◇ injected env (68) from ../common_auth/.env // tip: ⌘ suppress logs { quiet: true }
🔌 使用代理: http://127.0.0.1:7897
🔌 使用代理: http://127.0.0.1:7897
🔌 使用代理: http://127.0.0.1:7897
🔌 使用代理: http://127.0.0.1:7897

━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
📨 Doubao 响应:
━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
好！我是豆包，是一款具备多方面能力的智能助手。

在核心功能上，我能为你提供多样化的帮助：比如解答各类知识类问题，从基础常识到专业领域的基础内容都可覆盖；也能进行文案创作，像文章、报告、文案等都能协助撰写；还支持文档处理，可对PDF、Word等多种格式文档进行总结、分析、润色；同时，我也能帮你搜索信息、生成图片，以及解决一些日常学习、工作和生活中的实用需求，比如规划行程、整理思路等。

如果有具体的需求，你可以随时告诉我，我会尽力为你提供支持~
━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
⏱️  耗时: 6.05s
🤖 模型: doubao-default
🆔 消息 ID: msg-1777762773489

```
---

## Kimi
命令: `node run-skill.js --message '你好，请简单介绍一下自己' --no-stream`
输出:
```
◇ injected env (68) from ../common_auth/.env // tip: ⌘ override existing { override: true }
🔌 使用代理: http://127.0.0.1:7897
🔌 使用代理: http://127.0.0.1:7897
🔌 使用代理: http://127.0.0.1:7897
🔌 SecureHttpClient 使用代理: http://127.0.0.1:7897
🔄 发送消息 (尝试 1/3)...
🔍 [kimi] 正在验证缓存 Session...
✅ [kimi] 缓存验证成功: jimmy
🔌 使用代理: http://127.0.0.1:7897
[Kimi] Sending message...
🔍 [kimi] 正在验证缓存 Session...
✅ [kimi] 缓存验证成功: jimmy

━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
📨 Kimi 响应:
━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
你好！我是 **Kimi**，由月之暗面（Moonshot AI）开发的人工智能助手。

我可以帮你做很多事情，比如：

- **回答问题** — 从日常知识到专业领域
- **处理文档** — 阅读、总结、分析各类文件
- **辅助创作** — 写作、翻译、编程、头脑风暴
- **搜索信息** — 查找最新的网络资料和资讯

有什么我可以帮你的吗？无论是具体问题还是随便聊聊，我都很乐意效劳。
━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
⏱️  耗时: 3.61s
🤖 模型: moonshot-v1-8k
🆔 对话 ID: 19deaeb2-d8b2-8137-8000-090e5be069f0

✅ 发送消息 成功
```
---

## Gemini
命令: `node run-skill.js chat --message '你好，请简单介绍一下自己' --no-stream`
输出:
```
◇ injected env (68) from ../common_auth/.env // tip: ◈ secrets for agents [www.dotenvx.com]
🔌 使用代理: http://127.0.0.1:7897
🔌 使用代理: http://127.0.0.1:7897
🔌 使用代理: http://127.0.0.1:7897
🔌 SecureHttpClient 使用代理: http://127.0.0.1:7897
🔍 [gemini] 正在验证缓存 Session...
⚠️ [gemini] 缓存已失效: 无法确认登录状态
🔍 [gemini] 尝试从本地浏览器提取...
🛡️ [gemini] 正在执行最终验证...
❌ [gemini] 验证失败: 无法确认登录状态

━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
❌ 发送失败
━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
无法获取 [gemini] 的有效会话。


❌ 执行失败: 无法获取 [gemini] 的有效会话。

[exit=1]
```
---

## Baidu ERNIE
命令: `node run-skill.js chat --message '你好，请简单介绍一下自己' --no-stream`
输出:
```
◇ injected env (68) from ../common_auth/.env // tip: ⌘ multiple files { path: ['.env.local', '.env'] }
🔌 使用代理: http://127.0.0.1:7897
🔌 使用代理: http://127.0.0.1:7897
🔌 使用代理: http://127.0.0.1:7897
✅ 使用现有 session (22 cookies)
✅ 已加载 baidu session cookies
✅ Baidu Playwright 页面已就绪
[Baidu] Sending message (model=EB45T, stream=false)...

━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
📨 文心一言 响应:
━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
你好呀！我是Ernie Bot，一个由百度自主研发的生成式AI问答助手。我基于PaddlePaddle框架和Transformer架构打造，擅长处理各种知识类问题，无论是科学、技术、文化还是生活常识，都能为你提供清晰准确的解答。我的知识库更新至最新可用数据，但具体时事信息可能需要结合实时搜索来确认哦。有什么想聊的，随时告诉我吧！
━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
⏱️  耗时: 9.93s
🤖 模型: EB45T
🆔 消息 ID: 24299846135

```
---

## Zhipu
命令: `node run-skill.js chat --message '你好，请简单介绍一下自己' --no-stream`
输出:
```
◇ injected env (68) from ../common_auth/.env // tip: ⌘ multiple files { path: ['.env.local', '.env'] }
🔌 使用代理: http://127.0.0.1:7897
🔌 使用代理: http://127.0.0.1:7897
🔌 使用代理: http://127.0.0.1:7897
🔍 [zhipu] 正在验证缓存 Session...
✅ [zhipu] 缓存验证成功: chatglm-user
🚀 启动浏览器...

⚠️  未检测到登录状态
请在浏览器中登录，然后按回车继续...
等待中...

```
---

## DeepSeek
命令: `node run-skill.js chat '你好，请简单介绍一下自己' --no-stream`
输出:
```
◇ injected env (68) from ../common_auth/.env // tip: ◈ secrets for agents [www.dotenvx.com]
🔌 使用代理: http://127.0.0.1:7897
🔌 使用代理: http://127.0.0.1:7897
🔌 使用代理: http://127.0.0.1:7897
🔌 使用代理: http://127.0.0.1:7897
🔍 [deepseek] 正在验证缓存 Session...
✅ [deepseek] 缓存验证成功: deepseek-user
[DeepSeek] Sending message (thinking=false, search=false, stream=false)...
[Session] Created: 2fa062b1-d105-4c38-a10a-a7eac3498f01
[PoW] Solved
[DeepSeek] Warning: Unexpected response type: string

━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
📨 DeepSeek 响应:
━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━

━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
⏱️ 耗时: 4.84s
🤖 模型: deepseek-default
🆔 消息 ID: msg-1777762889327

✅ 你好，请简单介绍一下自己
```
---

## Volcengine
命令: `node run-skill.js chat --message '你好，请简单介绍一下自己' --no-stream`
输出:
```
◇ injected env (68) from ../common_auth/.env // tip: ⌘ multiple files { path: ['.env.local', '.env'] }
🔌 使用代理: http://127.0.0.1:7897
🔌 使用代理: http://127.0.0.1:7897
🔌 使用代理: http://127.0.0.1:7897
🔌 SecureHttpClient 使用代理: http://127.0.0.1:7897
🔍 [volcengine] 正在验证缓存 Session...
✅ [volcengine] 缓存验证成功: volcengine-user
sending to volcengine (model=doubao-seed-2-0-pro-260215)...
[DEBUG] Launching browser for hybrid API call...
[DEBUG] API response status: 200
[DEBUG] Response length: 166
[DEBUG] Response (first 500 chars): {"ResponseMetadata":{"Service":"console","RequestId":"2026050307014231FF49BD598D6B281CBE","Error":{"Code":"InvalidCSRFToken","Message":"请求失败，请尝试刷新页面或使用https访问该服务。"}}}
[DEBUG] Extracted content length: 0

━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
📨 Volcengine 响应:
━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━

━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
⏱️  耗时: 13.08s
🤖 模型: doubao-seed-2-0-pro-260215
🆔 消息 ID: msg-1777762902576

```
---
## 二、策略/回测类 API (帮助命令)

## BigQuant
命令: `node run-skill.js --help`
输出:
```
◇ injected env (68) from ../common_auth/.env // tip: ⌘ override existing { override: true }
🔌 使用代理: http://127.0.0.1:7897
🔌 使用代理: http://127.0.0.1:7897
🔌 使用代理: http://127.0.0.1:7897
🔌 SecureHttpClient 使用代理: http://127.0.0.1:7897

用法: node run-skill.js <子命令> [选项]

子命令:
  run-backtest          提交并执行回测
  wait                   等待回测完成
  fetch                  获取回测结果
  list-strategies        列出策略
  list-backtests         列出回测历史
  get-backtest-detail    获取回测详情

run-backtest 选项:
  --code <path>          策略文件路径 (.py 或 .json)
  --start <date>         开始日期 (默认: 2023-01-01)
  --end <date>           结束日期 (默认: 2025-03-28)
  --capital <num>        初始资金 (默认: 100000)
  --freq <str>           频率 day/minute (默认: day)
  --benchmark <id>       基准指数 (默认: 000300.XSHG)
  --name <name>          任务名称
  --timeout-ms <ms>      超时毫秒 (默认: 300000)
  --studio-id <id>       Studio ID
  --resource-spec-id <id> 资源规格 ID
  --no-wait              异步提交，立即返回

wait 选项:
  --backtest-id <id>     回测 ID
  --max-wait <sec>       最大等待秒数 (默认: 600)
  --poll-interval <sec>  轮询间隔秒数 (默认: 15)

fetch 选项:
  --backtest-id <id>     回测 ID

list-strategies 选项:
  (无额外参数)

```
---

## JoinQuant NB
命令: `node run-skill.js --help`
输出:
```
◇ injected env (68) from ../common_auth/.env // tip: ⌘ enable debugging { debug: true }
🔌 使用代理: http://127.0.0.1:7897
🔌 使用代理: http://127.0.0.1:7897
🔌 使用代理: http://127.0.0.1:7897

Usage: node run-skill.js <subcommand> [options]

Subcommands:
  run-notebook         Create, execute and get results (full lifecycle)
  create-notebook      Create a notebook (optionally with code cells)
  execute-cell         Execute a specific cell (auto-creates notebook if --notebook-id not provided)
  list-notebooks       List all notebooks/sessions
  delete-notebook      Delete a notebook

Notebook targeting (three-state):
  (none)               Auto: reuse recent notebook from output/, or create new
  --notebook-id <id>   Use existing notebook directly, skip auto-create
  --create-new         Force creating a brand new notebook

Options:
  --code <path>        Path to strategy file (.py)
  --notebook-id <id>   Notebook ID (use existing; skip auto-create)
  --create-new         Force create new notebook (overrides auto-reuse)
  --notebook-url <url> Notebook base URL (optional; derived from session if not provided)
  --name <name>        Notebook name prefix (default: strategy_run)
  --kernel <name>      Kernel name (default: python3)
  --cell-index <n>     Cell index(es), comma-separated for multiple (default: last)
  --mode <mode>        Execution mode: all, partial (default: partial)
  --timeout <ms>       Execution timeout in milliseconds (default: 600000)
  --no-shutdown         Don't shutdown kernel after execution
  --no-delete           Don't delete temporary notebook after execution
  --headed             Run browser in headed mode (for debug login)
  --help               Show this help

```
---

## JoinQuant ST
命令: `node run-skill.js --help`
输出:
```
◇ injected env (68) from ../common_auth/.env // tip: ⌘ multiple files { path: ['.env.local', '.env'] }
🔌 使用代理: http://127.0.0.1:7897
🔌 使用代理: http://127.0.0.1:7897
🔌 使用代理: http://127.0.0.1:7897

Usage: node run-skill.js <subcommand> [options]

Subcommands:
  run-backtest         Submit and run a backtest
  wait                 Wait for backtest to complete
  fetch                Fetch backtest results
  list-strategies      List all strategies
  list-backtests       List backtests for a strategy
  get-backtest-detail  Get detailed backtest info

Options:
  --id <id>           Algorithm/Strategy ID
  --code <path>        Path to strategy file (.py or .json)
  --start <date>      Start date (YYYY-MM-DD)
  --end <date>        End date (YYYY-MM-DD)
  --capital <num>     Initial capital
   --freq <freq>       Frequency: day, minute
  --backtest-id <id>  Backtest ID
  --no-wait           Async submit, don't wait
  --max-wait <sec>    Max wait seconds (default: 600)
  --poll-interval <sec> Poll interval (default: 15)
  --help              Show this help

```
---

## Ricequant
命令: `node run-skill.js --help`
输出:
```
◇ injected env (68) from ../common_auth/.env // tip: ◈ encrypted .env [www.dotenvx.com]
🔌 使用代理: http://127.0.0.1:7897
🔌 使用代理: http://127.0.0.1:7897
🔌 使用代理: http://127.0.0.1:7897

RiceQuant 向导式策略工具

用法：
  node run-skill.js <command> [options]

命令：
  run-backtest --id <id> [options]   运行回测
  wait --id <backtestId>              等待回测完成
  fetch --id <backtestId>             获取回测报告
  list-strategies [--type <type>]    列出策略
  create-strategy --code <file>       创建向导式策略
  update-strategy --id <id> --code <file>   更新策略配置
  delete-strategy --id <id>          删除策略
  validate --code <file>             验证配置文件
  factors                             列出所有可用因子

回测选项：
  --id <id>                    策略ID
  --code <file>                配置文件 (.json)
  --start <date>               开始日期 (默认: 2021-01-01)
  --end <date>                 结束日期 (默认: 2025-03-28)
  --capital <number>           初始资金 (默认: 100000)
  --benchmark <code>           基准 (默认: 000300.XSHG)
  --no-wait                    异步提交，立即返回
  --full                       获取完整报告

示例：
  # 创建策略
  node run-skill.js create-strategy --code examples/value-investing.json

  # 运行回测
  node run-skill.js run-backtest --id 123456

  # 异步提交并等待
  node run-skill.js run-backtest --id 123456 --no-wait
  node run-skill.js wait --id <backtestId>

  # 获取报告
  node run-skill.js fetch --id <backtestId>

  # 列出策略
  node run-skill.js list-strategies --type wizard

  # 验证配置
  node run-skill.js validate --code examples/value-investing.json

```
---

## Ricequant ST
命令: `node run-skill.js --help`
输出:
```
◇ injected env (68) from ../common_auth/.env // tip: ⌘ override existing { override: true }
🔌 使用代理: http://127.0.0.1:7897
🔌 使用代理: http://127.0.0.1:7897
🔌 使用代理: http://127.0.0.1:7897

Usage: node run-skill.js <subcommand> [options]

Subcommands:
  run-backtest         Submit and run a backtest
  wait                 Wait for backtest to complete
  fetch                Fetch backtest results
  list-strategies      List all strategies
  list-backtests       List backtests for a strategy
  get-backtest-detail  Get detailed backtest info

Options:
  --id <id>           Algorithm/Strategy ID
  --code <path>        Path to strategy file (.py or .json)
  --start <date>      Start date (YYYY-MM-DD)
  --end <date>        End date (YYYY-MM-DD)
  --capital <num>     Initial capital
  --freq <freq>       Frequency: day, minute
  --backtest-id <id>  Backtest ID
  --no-wait           Async submit, don't wait
  --max-wait <sec>    Max wait seconds (default: 600)
  --poll-interval <sec> Poll interval (default: 15)
  --help              Show this help

```
---

## Guorn
命令: `node run-skill.js --help`
输出:
```
◇ injected env (68) from ../common_auth/.env // tip: ⌘ custom filepath { path: '/custom/path/.env' }
🔌 使用代理: http://127.0.0.1:7897
🔌 使用代理: http://127.0.0.1:7897
🔌 使用代理: http://127.0.0.1:7897

Usage: node run-skill.js [command] [options]

Commands:
  run-backtest        Run strategy backtest (code or formula)
  list-strategies     List available strategies
  realtime            Run realtime stock selection
  history             Run historical stock selection
  factors             List available factor IDs from /stock/meta

Options:
  --code <path>       Path to strategy code (.py) or config (.json) file
  --start <date>      Backtest start date (YYYY-MM-DD)
  --end <date>        Backtest end date (YYYY-MM-DD)
  --benchmark <name>  Benchmark: hs300 (default), zz500, zz1000
  --cost <rate>       Transaction cost (single side), default: 0.002
  --count <n>         Max stock count, default: 10
  --period <n>        Rebalance period (trading days), default: 20
  --rank <factorId>   Rank factor ID (from 'factors' command)
  --date <date>       Date for historical selection (YYYY-MM-DD)
  --headed            Run browser in headed mode
  --force-refresh     Force refresh session

Examples:
  # List available factors
  node run-skill.js factors

  # List strategies
  node run-skill.js list-strategies

  # Run backtest (last year, ROA factor)
  node run-skill.js run-backtest --start 2025-04-01 --end 2026-04-01 --rank "0.M.股票每日指标_中性ROA.0"

  # Run backtest with config file
  node run-skill.js run-backtest --code strategy.json --start 2025-04-01 --end 2026-04-01

  # Run realtime selection
  node run-skill.js realtime --code strategy.json

  # Run historical selection
  node run-skill.js history --code strategy.json --date 2025-01-01

```
---

## THSQuant
命令: `node run-skill.js --help`
输出:
```
◇ injected env (68) from ../common_auth/.env // tip: ⌘ enable debugging { debug: true }
🔌 使用代理: http://127.0.0.1:7897
🔌 使用代理: http://127.0.0.1:7897
🔌 使用代理: http://127.0.0.1:7897

Usage: node run-skill.js <subcommand> [options]

Subcommands:
  run-backtest          Run strategy backtest
  wait                  Wait for backtest to complete
  fetch                 Fetch backtest results
  list-strategies       List all strategies
  list-backtests        List backtests for a strategy
  get-backtest-detail   Get detailed info for a backtest

Options:
  --code <path>         Strategy file (.py) or config (.json)
  --id <algoId>         Strategy ID (reuse existing or create new)
  --name <name>         Business name for the strategy
  --start <date>        Backtest start date (YYYY-MM-DD)
  --end <date>          Backtest end date (YYYY-MM-DD)
  --capital <num>       Initial capital
  --freq <freq>         Frequency: day, minute, DAILY, 1d, 1h, 1m
  --benchmark <id>      Benchmark index
  --backtest-id <id>    Backtest ID (for wait/fetch/detail)
  --max-wait <seconds>  Max wait time (default: 600)
  --poll-interval <sec> Poll interval (default: 15)
  --headed              Run browser in headed mode
  --no-wait             Submit backtest without waiting

Examples:
  node run-skill.js run-backtest --code strategy.py --name my_strategy
  node run-skill.js run-backtest --code strategy.py --id 67c935e607887b957629ad72
  node run-skill.js wait --backtest-id <id>
  node run-skill.js fetch --backtest-id <id>
  node run-skill.js list-strategies
  node run-skill.js list-backtests --id <algoId>
  node run-skill.js get-backtest-detail --backtest-id <id>

```
---

## 10jqka
命令: `node run-skill.js --help`
输出:
```

Usage: node run-skill.js <subcommand> [options]

Subcommands:
  run-backtest            Run strategy backtest (sync, result returned inline)
  wait                    Not supported (sync platform, result returned in run-backtest)
  fetch                   Not supported (sync platform, result returned in run-backtest)
  list-strategies         Not supported
  list-backtests          Not supported
  get-backtest-detail     Not supported

Options:
  --code <path>        Path to strategy config (.json)
  --start <date>      Start date (YYYY-MM-DD)
  --end <date>        End date (YYYY-MM-DD)
  --capital <num>     Initial capital
  --benchmark <id>    Benchmark index
  --help              Show this help

Example:
  node run-skill.js run-backtest --code examples/formula_strategy.json

```
---

## Lixinger
命令: `node run-skill.js --help`
输出:
```
◇ injected env (68) from ../common_auth/.env // tip: ◈ encrypted .env [www.dotenvx.com]
🔌 使用代理: http://127.0.0.1:7897
🔌 使用代理: http://127.0.0.1:7897
🔌 使用代理: http://127.0.0.1:7897
用法：node run-skill.js [--query "<自然语言筛选条件>"] [--input-file <input.json>] [--catalog-file <condition-catalog.cn.json>] [--headless false] [--limit 100]

说明：
  --query       自然语言输入
  --input-file  统一参数文件输入
  --catalog-file 条件目录；当参数文件里使用 metric/selectors 时需要
  --url         指定理杏仁筛选页 URL，可切到其他 screener 页面
  --profile-dir 指定浏览器 profile 目录；默认使用 LIXINGER_BROWSER_PROFILE_DIR 或 stock-crawler/chrome_user_data

示例：
  node run-skill.js --query "PE-TTM(扣非)统计值10年分位点小于30%，股息率大于2%"
  node run-skill.js --input-file skills/lixinger-screener/data/simple-input-template.cn.json --headless false
  node run-skill.js --url "https://www.lixinger.com/analytics/screener/company-fundamental/cn?screener-id=587c4d21d6e94ed9d447b29d" --profile-dir /path/to/chrome-profile
```
---

> 测试完成: 2026-05-03_07:01:44
