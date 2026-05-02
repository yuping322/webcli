# Node API 子项目执行方式分析

统计范围：`node_api/` 下真实业务子项目（排除 `common_auth/`、`examples/`、`tests/`、`common/` 目录），仅分析核心执行逻辑。

## 统计概览

| 类别 | 数量 | 占比 |
|------|------|------|
| **浏览器方式**（Playwright/Puppeteer） | 5 | 26.3% |
| **非浏览器/纯接口方式**（HTTP/API） | 14 | 73.7% |
| **合计** | **19** | 100% |

---

## 一、浏览器方式（核心逻辑直接操作浏览器）

以下子项目的**主要执行入口**依赖 Playwright/Puppeteer 控制真实浏览器完成交互：

### 1. `baidu_api`
- **核心文件**: `request/baidu-client.js`
- **方式**: 直接 `chromium.launch()`，`page.goto()` 后操作 DOM 发送消息
- **说明**: 纯浏览器驱动，无 HTTP API 后备路径

### 2. `chatglm`
- **核心文件**: `src/chatglm-client.js`
- **方式**: 默认 `useBrowser = true`，核心 `sendMessage` 委托给 `ChatGLMBrowserClient`
- **说明**: 启动浏览器后，在页面内定位输入框并发送消息

### 3. `guorn_strategy`
- **核心文件**: `request/strategy-runner.js`
- **方式**: `runBacktestViaBrowser()` 直接 `chromium.launch()`
- **说明**: 在页面内注入 JS 调用 `scrat.utility.ajaxDispatch` 执行回测，因平台限制无法直接 HTTP POST

### 4. `zhipu-api`
- **核心文件**: `src/zhipu-client.js`
- **方式**: 默认 `useBrowser = true`，核心交互委托给 `ZhipuBrowserClient`
- **说明**: 与 ChatGLM 模式一致，浏览器优先

### 5. `lixinger-screener`
- **核心文件**: `main.js` → `browser/main.js`
- **方式**: `main.js` 直接 `export * from './browser/main.js'`
- **说明**: 整个执行链路在浏览器内完成

---

## 二、非浏览器/纯接口方式（核心逻辑走 HTTP/API）

以下子项目的**主要执行入口**完全通过 HTTP 请求（`fetch` / `proxyFetch` / `SecureHttpClient` 等）与后端交互，不启动浏览器：

### 1. `10jqka_backtest`
- **核心文件**: `request/10jqka-client.js`
- **方式**: 纯 HTTP POST/GET + Cookie 认证
- **说明**: 直接调用同花顺回测 API

### 2. `bigquant_strategy`
- **核心文件**: `request/bigquant-client.js` + `request/strategy-runner.js`
- **方式**: 对齐 BigQuant REST API（`aistudio` + `aiflow` 端点）
- **说明**: 纯 HTTP，支持 Notebook / Task / TaskRun 全链路

### 3. `chatgpt_api`
- **核心文件**: `request/chatgpt-client.js` + `commands/chat.js`
- **方式**: 默认走 HTTP API（`proxyFetch`）
- **说明**: **默认 100% 纯接口**；仅当显式传入 `--use-browser` 时才切到浏览器模式，浏览器不在默认路径上

### 4. `deepseek-js-api`
- **核心文件**: `request/message-sender.js` + `request/ensure-session.js`
- **方式**: 纯 HTTP SSE 流
- **说明**: 直接调用 DeepSeek API，无浏览器依赖

### 5. `doubao_api`
- **核心文件**: `request/doubao-client.js`
- **方式**: 纯 HTTP `proxyFetch`
- **说明**: 直接调用豆包 API 端点

### 6. `gemini_api`
- **核心文件**: `request/gemini-client.js`
- **方式**: 纯 HTTP `SecureHttpClient`
- **说明**: 直接调用 Google Gemini 后端 API

### 7. `joinquant_notebook`
- **核心文件**: `request/joinquant-client.js`
- **方式**: 核心回测走 HTTP Notebook API
- **说明**: Session 刷新可能用到浏览器，但执行逻辑纯 HTTP

### 8. `joinquant_strategy`
- **核心文件**: `request/joinquant-strategy-client.js`
- **方式**: 纯 HTTP `SecureHttpClient`
- **说明**: 直接调用聚宽策略 API

### 9. `kimi_api`
- **核心文件**: `request/kimi-client.js`
- **方式**: 纯 HTTP `proxyFetch`
- **说明**: 直接调用 Kimi 后端 API，archive 目录有浏览器调试脚本但非主路径

### 10. `openai_proxy`
- **核心文件**: `server.js`
- **方式**: 纯 Node.js `http` 代理层
- **说明**: 无浏览器操作，纯代理转发

### 11. `ricequant-wizard`
- **核心文件**: `request/wizard-client.js`
- **方式**: 纯 HTTP Cookie + `fetch`
- **说明**: 直接调用 RiceQuant API

### 12. `ricequant_strategy`
- **核心文件**: `request/ricequant-client.js`
- **方式**: 纯 HTTP API
- **说明**: 直接调用 RiceQuant 策略回测 API

### 13. `thsquant_strategy`
- **核心文件**: `request/thsquant-client.js` + `request/strategy-runner.js`
- **方式**: 纯 HTTP `SecureHttpClient`
- **说明**: `run.js` 虽有旧版浏览器入口，但主要入口 `run-skill.js` 已完全切到 API 模式

### 14. `volcengine_api`
- **核心文件**: `request/volcengine-client.js`
- **方式**: 纯 HTTP `proxyFetch`
- **说明**: 直接调用火山引擎 ARK API

---

## 三、补充说明

1. **Session 获取 vs 核心执行**: `joinquant_notebook`、`joinquant_strategy`、`ricequant_strategy` 等子项目内部**确实**用到了 `BrowserEngine` 或 Playwright 来刷新/捕获 Session Cookies，但它们的**核心执行逻辑**（回测、消息发送、策略提交）仍然走纯 HTTP。按照"不考虑登录、只看执行逻辑"的标准，归入**非浏览器**类别。

2. **`chatgpt_api` 的特殊性**: 默认 100% 走 HTTP API；浏览器模式仅作为备选开关（`--use-browser`），不在默认路径上。

3. **排除范围**: 已排除 `common_auth/`（统一认证层）、`examples/`（示例）、`tests/`（测试）、`common/`（公共工具）目录，仅统计真实对外执行站点。

---

## 四、总结

- **浏览器方式（5个）**: `baidu_api`、`chatglm`、`guorn_strategy`、`zhipu-api`、`lixinger-screener`
- **纯接口方式（14个）**: 其余所有真实业务子项目

**结论**: 当前 `node_api/` 下约 **73.7%** 的子项目已迁移到纯 HTTP/API 方式执行，仅 **26.3%** 仍需通过浏览器自动化完成核心交互。
