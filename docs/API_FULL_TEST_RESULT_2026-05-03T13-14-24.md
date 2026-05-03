# 全量 API 接口实机测试记录

> **生成时间**: 5/3/2026, 9:14:24 PM
> **测试环境**: macOS Node.js v22.22.0

## 一、聊天类 AI API


## ChatGLM

**命令**: `cd node_api/chatglm && node run-skill.js chat --message "你好，请简单介绍一下自己" --no-stream`

**输出**:
```
◇ injected env (68) from ../common_auth/.env // tip: ⌘ multiple files { path: ['.env.local', '.env'] }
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
用户问：“你好，请简单介绍一下自己” (你好，请简单介绍一下自己)。
角色：智谱清言，基于 GLM-5 模型开发。
语气：真实感（使用“清言”或“我”），亲和力（友好）。

2.
━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
⏱️  耗时: 30.57s
🤖 模型: glm-5.1
🆔 请求 ID: N/A

```

---

## ChatGPT

**命令**: `cd node_api/chatgpt_api && node run-skill.js chat --message "你好，请简单介绍一下自己" --no-stream`

**输出**:
```
◇ injected env (68) from ../common_auth/.env // tip: ⌘ multiple files { path: ['.env.local', '.env'] }
🔌 使用代理: http://127.0.0.1:7897
🔌 使用代理: http://127.0.0.1:7897
🔌 使用代理: http://127.0.0.1:7897
◇ injected env (0) from ../common_auth/.env // tip: ⌘ custom filepath { path: '/custom/path/.env' }
🔍 [chatgpt] 正在验证缓存 Session...
⚠️ [chatgpt] 缓存已失效: 无法确认登录状态
🔍 [chatgpt] 尝试从本地浏览器提取...
   🔑 使用 Chrome profile: /Users/yuping/Library/Application Support/Google/Chrome/Default
   🌐 正在打开 ChatGPT...
🛡️ [chatgpt] 正在执行最终验证...
🤖 [chatgpt] 尝试执行浏览器自动化登录...
🔌 浏览器使用代理: http://127.0.0.1:7897

```

---

## Doubao

**命令**: `cd node_api/doubao_api && node run-skill.js chat "你好，请简单介绍一下自己" --no-stream`

**输出**:
```
◇ injected env (68) from ../common_auth/.env // tip: ⌘ multiple files { path: ['.env.local', '.env'] }
🔌 使用代理: http://127.0.0.1:7897
🔌 使用代理: http://127.0.0.1:7897
🔌 使用代理: http://127.0.0.1:7897
🔌 使用代理: http://127.0.0.1:7897

━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
📨 Doubao 响应:
━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
好！我是豆包，是一款具备多领域能力的智能助手。

我的核心能力涵盖多个方面，比如能为你解答知识类问题（从日常常识到专业领域基础内容）、协助进行文案创作（如文章、文案、邮件等）、处理文档相关需求（总结、分析、润色PDF、Word等格式文档），也可以帮你搜索信息、生成图片，遇到计算类问题时还能调用工具辅助解决。

在互动中，我会根据你的具体需求调整回复风格，力求提供准确、实用且易懂的内容，帮你高效解决问题或获取所需信息。
━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
⏱️  耗时: 8.04s
🤖 模型: doubao-default
🆔 消息 ID: msg-1777814142076

```

---

## Kimi

**命令**: `cd node_api/kimi_api && node run-skill.js --message "你好，请简单介绍一下自己" --no-stream`

**输出**:
```
◇ injected env (68) from ../common_auth/.env // tip: ◈ encrypted .env [www.dotenvx.com]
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
你好！我是 **Kimi K2.6**，由月之暗面（Moonshot AI）开发的 AI 助手。

我可以帮你做很多事情，比如：

- **信息查询** — 搜索网络资讯、解读新闻、查找学术资料
- **数据分析** — 处理数据、生成图表、进行计算
- **内容创作** — 撰写文章、翻译、润色、编程
- **图像处理** — 搜索图片、识别图片内容
- **文件处理** — 阅读和分析你上传的文档

有什么我可以帮你的吗？
━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
⏱️  耗时: 7.18s
🤖 模型: moonshot-v1-8k
🆔 对话 ID: 19dedfb0-c2f2-8d1a-8000-090e730bccce

✅ 发送消息 成功
```

---

## Gemini

**命令**: `cd node_api/gemini_api && node run-skill.js chat --message "你好，请简单介绍一下自己" --no-stream`

**输出**:
```
◇ injected env (68) from ../common_auth/.env // tip: ⌁ auth for agents [www.vestauth.com]
🔌 使用代理: http://127.0.0.1:7897
🔌 使用代理: http://127.0.0.1:7897
🔌 使用代理: http://127.0.0.1:7897
🔌 SecureHttpClient 使用代理: http://127.0.0.1:7897
🔍 [gemini] 正在验证缓存 Session...
⚠️ [gemini] 缓存已失效: 无法确认登录状态
🔍 [gemini] 尝试从本地浏览器提取...
🛡️ [gemini] 正在执行最终验证...

```

---

## Baidu ERNIE

**命令**: `cd node_api/baidu_api && node run-skill.js chat --message "你好，请简单介绍一下自己" --no-stream`

**输出**:
```
◇ injected env (68) from ../common_auth/.env // tip: ⌘ multiple files { path: ['.env.local', '.env'] }
🔌 使用代理: http://127.0.0.1:7897
🔌 使用代理: http://127.0.0.1:7897
🔌 使用代理: http://127.0.0.1:7897
✅ 使用现有 session (22 cookies)
✅ 已加载 baidu session cookies

```

---

## Zhipu

**命令**: `cd node_api/zhipu-api && node run-skill.js chat --message "你好，请简单介绍一下自己" --no-stream`

**输出**:
```
◇ injected env (68) from ../common_auth/.env // tip: ⌁ auth for agents [www.vestauth.com]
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

**命令**: `cd node_api/deepseek-js-api && node run-skill.js chat "你好，请简单介绍一下自己" --no-stream --model deepseek-default`

**输出**:
```
◇ injected env (68) from ../common_auth/.env // tip: ◈ encrypted .env [www.dotenvx.com]
🔌 使用代理: http://127.0.0.1:7897
🔌 使用代理: http://127.0.0.1:7897
🔌 使用代理: http://127.0.0.1:7897
🔌 使用代理: http://127.0.0.1:7897
🔍 [deepseek] 正在验证缓存 Session...
✅ [deepseek] 缓存验证成功: deepseek-user
[DeepSeek] Sending message (thinking=false, search=false, stream=false)...
[Session] Created: 2d2a03ab-bb8f-45f6-b23c-980777b47530
[PoW] Solved

━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
📨 DeepSeek 响应:
━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
你好呀！我是DeepSeek，由深度求索公司创造的AI助手。很高兴认识你！😊

我的主要特点包括：
- **免费使用**：无论是网页版还是App，都完全免费
- **强大的文本处理能力**：可以回答问题、写作、分析、编程、翻译等
- **大容量上下文**：支持1M tokens的上下文，能一次性处理像《三体》三部曲那么大体量的内容
- **文件处理**：支持上传图片、PDF、Word、Excel、PPT、txt等文件，并读取其中的文字信息
- **联网搜索**：需要时可以手动开启联网功能获取最新信息
- **多平台**：提供Web版和移动App（支持语音输入）

我的知识截止到2025年5月，会尽我所能为你提供准确、有用的帮助。有什么我可以帮你的吗？无论是学习、工作还是日常问题，尽管问我！💪
━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
⏱️ 耗时: 6.06s
🤖 模型: deepseek-default
🆔 消息 ID: msg-1777814289718

💬 回复:
你好呀！我是DeepSeek，由深度求索公司创造的AI助手。很高兴认识你！😊

我的主要特点包括：
- **免费使用**：无论是网页版还是App，都完全免费
- **强大的文本处理能力**：可以回答问题、写作、分析、编程、翻译等
- **大容量上下文**：支持1M tokens的上下文，能一次性处理像《三体》三部曲那么大体量的内容
- **文件处理**：支持上传图片、PDF、Word、Excel、PPT、txt等文件，并读取其中的文字信息
- **联网搜索**：需要时可以手动开启联网功能获取最新信息
- **多平台**：提供Web版和移动App（支持语音输入）

我的知识截止到2025年5月，会尽我所能为你提供准确、有用的帮助。有什么我可以帮你的吗？无论是学习、工作还是日常问题，尽管问我！💪
```

---

## Volcengine

**命令**: `cd node_api/volcengine_api && node run-skill.js chat --message "你好，请简单介绍一下自己" --no-stream`

**输出**:
```
◇ injected env (68) from ../common_auth/.env // tip: ⌘ suppress logs { quiet: true }
🔌 使用代理: http://127.0.0.1:7897
🔌 使用代理: http://127.0.0.1:7897
🔌 使用代理: http://127.0.0.1:7897
🔌 SecureHttpClient 使用代理: http://127.0.0.1:7897
🔍 [volcengine] 正在验证缓存 Session...
⚠️ [volcengine] 缓存已失效: Session expired (redirected to login page)
🔍 [volcengine] 尝试从本地浏览器提取...
🛡️ [volcengine] 正在执行最终验证...

```

---

## 二、策略/回测类 API (帮助命令)


## BigQuant Strategy

**命令**: `cd node_api/bigquant_strategy && node run-skill.js --help`

**输出**:
```
◇ injected env (68) from ../common_auth/.env // tip: ⌘ suppress logs { quiet: true }
🔌 使用代理: http://127.0.0.1:7897
🔌 使用代理: http://127.0.0.1:7897
🔌 使用代理: http://127.0.0.1:7897
🔌 SecureHttpClient 使用代理: http://127.0.0.1:7897
```

---

## JoinQuant Notebook

**命令**: `cd node_api/joinquant_notebook && node run-skill.js --help`

**输出**:
```
◇ injected env (68) from ../common_auth/.env // tip: ⌘ suppress logs { quiet: true }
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

## JoinQuant Strategy

**命令**: `cd node_api/joinquant_strategy && node run-skill.js --help`

**输出**:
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

## Ricequant Wizard

**命令**: `cd node_api/ricequant-wizard && node run-skill.js --help`

**输出**:
```
◇ injected env (68) from ../common_auth/.env // tip: ◈ secrets for agents [www.dotenvx.com]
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

## Ricequant Strategy

**命令**: `cd node_api/ricequant_strategy && node run-skill.js --help`

**输出**:
```
◇ injected env (68) from ../common_auth/.env // tip: ⌘ multiple files { path: ['.env.local', '.env'] }
🔌 使用代理: http://127.0.0.1:7897
🔌 使用代理: http://127.0.0.1:7897
🔌 使用代理: http://127.0.0.1:7897
```

---

## Guorn Strategy

**命令**: `cd node_api/guorn_strategy && node run-skill.js --help`

**输出**:
```
◇ injected env (68) from ../common_auth/.env // tip: ⌁ auth for agents [www.vestauth.com]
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

**命令**: `cd node_api/thsquant_strategy && node run-skill.js --help`

**输出**:
```
◇ injected env (68) from ../common_auth/.env // tip: ⌘ multiple files { path: ['.env.local', '.env'] }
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

## 10jqka Backtest

**命令**: `cd node_api/10jqka_backtest && node run-skill.js --help`

**输出**:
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

## Lixinger Screener

**命令**: `cd node_api/lixinger-screener && node run-skill.js --help`

**输出**:
```
◇ injected env (68) from ../common_auth/.env // tip: ⌘ enable debugging { debug: true }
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

> **测试完成**: 5/3/2026, 9:18:12 PM
