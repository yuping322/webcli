# Node API 量化交易工具集

一键启动 13 个子项目，覆盖主流量化平台。

## 目录

| 项目 | 平台 | 核心功能 |
|------|------|---------|
| [10jqka_backtest](#10jqka_backtest) | 同花顺 | 回测、登录认证 |
| [bigquant_strategy](#bigquant_strategy) | BigQuant | DAI SQL 策略、任务运行 |
| [chatgpt_api](#chatgpt_api) | OpenAI | ChatGPT API 调用 |
| [common](#common) | 通用 | 路径、反检测、HTTP安全 |
| [common_auth](#common_auth) | 通用 | 认证模块 |
| [gemini_api](#gemini_api) | Google | Gemini API、多账号管理 |
| [guorn_strategy](#guorn_strategy) | 国君 | 策略运行 |
| [joinquant_notebook](#joinquant_notebook) | JoinQuant | Notebook 运行 |
| [joinquant_strategy](#joinquant_strategy) | JoinQuant | 策略编辑器回测 |
| [lixinger-screener](#lixinger-screener) | 理杏仁 | 股票筛选 |
| [ricequant-wizard](#ricequant-wizard) | RiceQuant | 向导工具 |
| [ricequant_strategy](#ricequant_strategy) | RiceQuant | 策略运行、回测报告 |
| [thsquant_strategy](#thsquant_strategy) | 同花顺 SuperMind | 策略回测 |

---

## 通用安装

```bash
cd /Users/fengzhi/Downloads/git/webcli/node_api
npm install
```

每个子项目独立运行，需先进入目录安装依赖：
```bash
cd <project>
npm install
```

---

## 10jqka_backtest

同花顺量化回测系统

### 环境变量 (.env)
```bash
THSQUANT_USERNAME=your_username
THSQUANT_PASSWORD=your_password
```

### 登录命令
```bash
npm run login:auto          # 自动登录
npm run login               # 手动捕获session
npm run login:local         # 从本地Chrome提取session
npm run test:session        # 测试session有效性
```

### 运行回测
```bash
node run-skill.js examples/formula_strategy.json
```

### 主要文件
- `run-skill.js` - 主入口
- `request/10jqka-client.js` - API客户端
- `browser/automated-login.js` - 自动登录

---

## bigquant_strategy

BigQuant 量化平台策略运行器

### 环境变量 (.env)
```bash
BIGQUANT_USERNAME=your_email
BIGQUANT_PASSWORD=your_password
```

### 登录认证
```bash
npm run capture            # 浏览器捕获session
node capture-session.js    # 捕获session脚本
```

### 运行策略
```bash
node run-skill.js --strategy <file.py>     # 核心运行命令
node run-strategy.js --strategy <file.py>  # 直接运行
node run-and-monitor.js --strategy <file.py> # 运行+监控
```

### 数据查询
```bash
node data_source/bigquant_data_cli.js <function> [args]
```

### 常用命令
```bash
npm run list              # 列出所有策略
npm run test:session      # 测试session
npm run backtest:fetch    # 获取回测结果
npm run debug             # 调试模式
```

### 主要文件
- `run-skill.js` - 策略运行入口
- `bigquant-client.js` - API客户端
- `bigquant-auth.js` - 认证模块

---

## chatgpt_api

OpenAI ChatGPT API 调用

### 环境变量 (.env)
```bash
OPENAI_API_KEY=your_api_key
OPENAI_BASE_URL=https://api.openai.com/v1
```

### 运行
```bash
node run-skill.js --message "Hello"
node run-skill.js --file <message.txt>
node run-skill.js --batch <batch.json>
```

---

## common

通用工具库（供其他项目引用）

### 路径管理 (paths.js)
```javascript
import { createPaths } from './paths.js';
const paths = createPaths(import.meta.url, 'myproject', { minimal: true });
```

### 反检测浏览器 (anti-detection.js)
```javascript
import { AntiDetection } from './anti-detection.js';
const browser = await AntiDetection.setupBrowser({ headed: false });
const page = await browser.newPage();
await AntiDetection.injectAntiDetection(page);
```

### HTTP安全客户端 (http-security.js)
```javascript
import { SecureHttpClient } from './http-security.js';
const client = new SecureHttpClient(token);
const data = await client.get('/api/data');
```

---

## common_auth

通用认证模块

### 使用
```javascript
import { AuthManager } from './auth-manager.js';
const auth = new AuthManager(provider);
await auth.login();
const session = await auth.getSession();
```

---

## gemini_api

Google Gemini API + 多账号管理

### 环境变量 (.env)
```bash
GEMINI_API_KEY=your_api_key
```

### 登录
```bash
npm run login              # 浏览器登录
node run-skill.js --login  # 登录（可加 --headed --force）
```

### 发送消息
```bash
node run-skill.js --message "Hello Gemini"
node run-skill.js --file <prompt.txt>
node run-skill.js --batch <requests.json>
```

### 模型
```bash
node run-skill.js --models          # 列出可用模型
node run-skill.js --model <name>     # 指定模型
```

### 对话管理
```bash
node run-skill.js --list             # 列出对话
node run-skill.js --show <id>        # 显示对话详情
node run-skill.js --delete <id>      # 删除对话
node run-skill.js --search <query>   # 搜索对话
```

### 多账号
```bash
node run-skill.js --add-account [name]      # 添加账号
node run-skill.js --list-accounts           # 列出账号
node run-skill.js --remove-account <id>     # 移除账号
node run-skill.js --enable-account <id>     # 启用账号
node run-skill.js --set-weight <id> <weight> # 设置权重
node run-skill.js --validate-accounts       # 验证账号
```

### OpenAI兼容服务器
```bash
npm run server              # 启动服务器
npm run test-server         # 测试服务器
```

---

## guorn_strategy

国君量化策略运行器

### 登录
```bash
npm run login
node capture-session.js
```

### 运行策略
```bash
node run-skill.js --strategy <file.py>
node run.js <command>
```

---

## joinquant_notebook

JoinQuant Notebook 运行器（无180分钟限制）

### 环境变量 (.env)
```bash
JOINQUANT_USERNAME=your_phone
JOINQUANT_PASSWORD=your_password
```

### 登录
```bash
npm run login              # 浏览器登录
npm run login:headless     # 无头模式
node fetch-session.js       # 获取session
```

### 运行
```bash
npm run run <file.ipynb>   # 运行notebook
npm run demo               # 运行示例
npm run list               # 列出所有notebook
```

### 数据查询
```bash
node ricequant_data_cli.js get_price AAPL 2024-01-01 2024-12-31
```

---

## joinquant_strategy

JoinQuant 策略编辑器回测

### 登录
```bash
npm run login
node fetch-session.js
```

### 运行回测
```bash
node run-skill.js --strategy <file.py>
node run-strategy.js <strategy_id>
```

### 查看结果
```bash
npm run report             # 获取回测报告
node fetch-report.js <backtest_id>
```

---

## lixinger-screener

理杏仁股票筛选器

### 环境变量 (.env)
```bash
LIXINGER_EMAIL=your_email
LIXINGER_PASSWORD=your_password
```

### 登录
```bash
npm run login
node capture-session.js
```

### 筛选
```bash
npm run screener -- --filters market_cap>1000000000 --filters pe_ttm<20
```

### 主要文件
- `run-skill.js` - 主入口
- `lixinger-client.js` - API客户端

---

## ricequant-wizard

RiceQuant 向导工具

### 使用
```bash
node wizard.js <command>
npm run wizard -- --interactive
```

---

## ricequant_strategy

RiceQuant 策略运行器

### 环境变量 (.env)
```bash
RICEQUANT_USERNAME=your_email
RICEQUANT_PASSWORD=your_password
```

### 登录
```bash
npm run capture            # 捕获session
npm run auto-login         # 自动登录
node auto-login.js
```

### 运行
```bash
npm run run <file.py>      # 运行策略
node run-strategy.js <strategy_id>
node run-skill.js --strategy <file.py>
```

### 回测
```bash
npm run backtest           # 运行回测
node run-backtest.js <strategy_id>
node fetch-report.js <backtest_id>
```

### 列出策略
```bash
npm run list               # 列出所有策略
node list-strategies.js
```

### 测试
```bash
npm run test:session       # 测试session
npm run test:functionality # 功能测试
npm run test:boundary      # 边界测试
npm run test:error         # 错误处理测试
```

### 数据查询
```bash
node ricequant_data_cli.js <function> [args]
```

### 主要文件
- `run-strategy.js` - Notebook策略运行
- `run-skill.js` - 策略编辑器回测
- `ricequant-client.js` - API客户端

---

## thsquant_strategy

同花顺 SuperMind 量化策略

### 环境变量 (.env)
```bash
THSQUANT_USERNAME=your_username
THSQUANT_PASSWORD=your_password
```

### 登录
```bash
npm run capture            # 捕获session
node auto-login.js         # 自动登录
node capture-session.js
```

### 运行策略
```bash
node run-skill.js --strategy <file.py>
node run.js <command>
```

### 回测
```bash
node fetch-report.js <backtest_id>
node fetch-backtest-results.js
```

### 测试
```bash
npm run test:session       # 测试session
npm run test:strategies    # 测试策略
npm run test:api           # API测试
node test-suite.js
```

### 主要文件
- `run-skill.js` - 主入口
- `thsquant-client.js` - API客户端
- `strategy-runner.js` - 策略执行器

---

## 快速命令参考

### 登录相关
```bash
npm run login              # 通用登录
npm run capture            # 捕获session
npm run auto-login         # 自动登录
npm run test:session       # 测试session
```

### 运行相关
```bash
node run-skill.js --strategy <file>   # 通用策略运行
node run-strategy.js <id>            # 按ID运行
node run.js <command>                # 综合命令
```

### 回测相关
```bash
npm run backtest           # 运行回测
node fetch-report.js <id>  # 获取报告
node fetch-backtest-results.js  # 获取结果
```

### 列表查询
```bash
npm run list               # 列出策略
node list-strategies.js    # 列出所有策略
```

---

## 环境配置模板

创建 `.env` 文件：
```bash
# 量化平台账号
THSQUANT_USERNAME=
THSQUANT_PASSWORD=
BIGQUANT_USERNAME=
BIGQUANT_PASSWORD=
JOINQUANT_USERNAME=
JOINQUANT_PASSWORD=
RICEQUANT_USERNAME=
RICEQUANT_PASSWORD=
LIXINGER_EMAIL=
LIXINGER_PASSWORD=

# API Keys
OPENAI_API_KEY=
GEMINI_API_KEY=

# 通用
NODE_ENV=development
```

---

## 故障排查

### Session 过期
```bash
# 删除旧session，重新捕获
rm -rf .session*
npm run login
```

### 登录失败
```bash
# 检查网络和账号密码
# 尝试手动登录确认账号可用
node test-session.js
```

### 回测超时
```bash
# 使用 run-and-monitor.js 监控
node run-and-monitor.js --strategy <file.py>
```

### 浏览器问题
```bash
# 安装浏览器
npx playwright install chromium
# 清理缓存
rm -rf ~/.cache/ms-playwright
```
