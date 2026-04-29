# 10jqka 问财公式回测

本模块实现对同花顺问财平台 (`backtest.10jqka.com.cn`) 的自然语言/公式回测自动化功能。通过 Playwright 浏览器自动化捕获登录会话，然后通过 HTTP API 提交回测任务。

## 功能特性

- **自然语言回测**: 使用中文自然语言描述选股条件（如 "创业板，非ST，连板"）
- **多种登录方式**: 支持自动登录、手动登录、本地浏览器 Session 提取三种方式
- **参数自动转换**: 将通用的策略配置键名智能映射为问财 API 所需的格式
- **自动续期**: 当 Session 过期时自动触发重新登录

---

## 快速开始

### 1. 安装依赖

```bash
cd /Users/fengzhi/Downloads/git/webcli/node_api/10jqka_backtest
npm install
npx playwright install chromium
```

### 2. 登录认证

根据情况选择以下登录方式之一：

#### 方式一：自动登录（需要配置 .env）

在 `10jqka_backtest` 目录下创建 `.env` 文件：

```env
THSQUANT_USERNAME=你的用户名
THSQUANT_PASSWORD=你的密码
```

然后执行：
```bash
npm run login:auto
```

#### 方式二：手动登录捕获

适用于自动登录被拦截（如滑块验证码）的情况：

```bash
npm run login
```

脚本会打开一个可见的 Chromium 浏览器窗口，请在页面中手动完成登录。登录成功后，在问财界面随便执行一次回测操作，脚本会自动捕获 Session 并保存。

#### 方式三：从本地 Chrome 提取 Session

```bash
npm run login:local
```

此方式需要：
- 本地 Chrome 浏览器已登录问财
- 系统上安装了 Python 3

### 3. 验证 Session

```bash
npm run test:session
```

### 4. 运行回测

```bash
node run-skill.js <配置文件路径>
```

**示例**：
```bash
node run-skill.js examples/formula_strategy.json
```

如果 Session 过期，`run-skill.js` 会自动触发重新登录。

---

## NPM 命令清单

| 命令 | 对应脚本 | 说明 |
|------|---------|------|
| `npm run login` | `node browser/manual-login-capture.js` | 手动登录捕获 Session |
| `npm run login:auto` | `node browser/automated-login.js` | 自动登录（需配置 .env） |
| `npm run login:local` | `node browser/extract-local-session.js` | 从本地 Chrome 提取 Session |
| `npm run test:session` | `node test-session.js` | 验证当前 Session 是否有效 |

---

## 策略配置文件格式

策略配置文件为 JSON 格式，支持多种键名写法（系统会自动标准化）：

```json
{
  "formula": [
    "创业板",
    "非ST",
    "热点概念",
    "周成交量环比增长率大于8%",
    "近3天的涨幅大于0%小于20%"
  ],
  "startDate": "2025-01-01",
  "endDate": "2026-04-10",
  "stockHoldCount": 2,
  "takeProfit": 25,
  "stopLoss": 9
}
```

### 支持的配置字段

| 字段名 | 同义词 | 说明 | 示例 |
|--------|--------|------|------|
| `formula` | `query`, `conditions` | 自然语言选股条件数组或字符串 | `["创业板", "非ST"]` |
| `startDate` | `start_date` | 回测开始日期 | `"2025-01-01"` |
| `endDate` | `end_date` | 回测结束日期 | `"2026-04-10"` |
| `daysForSaleStrategy` | `period` | 持仓天数策略 | `"2,3"` |
| `stockHoldCount` | `maxPositions`, `stock_hold` | 最大持仓数 | `2` |
| `dayBuyStockNum` | `dailyBuyCount`, `day_buy_stock_num` | 每日买入股票数 | `2` |
| `takeProfit` | `upperIncome`, `upper_income` | 止盈收益率(%) | `25` |
| `stopLoss` | `lowerIncome`, `lower_income` | 止损收益率(%) | `9` |
| `trailingStopLoss` | `fallIncome`, `fall_income` | 跟踪止损收益率(%) | `5` |
| `capital` | `initialCapital` | 初始资金（默认 10000000） | `"10000000"` |

### 默认值

如果未指定某些字段，系统会使用以下默认值：

```javascript
{
  query: "创业板，非ST",
  period: "2,3",
  start_date: "2025-01-01",
  end_date: "2026-04-10",
  stock_hold: "2",
  upper_income: "25",
  lower_income: "9",
  fall_income: "5",
  day_buy_stock_num: "2",
  engine: "undefined",
  capital: "10000000"
}
```

---

## 目录结构

```
10jqka_backtest/
├── browser/
│   ├── automated-login.js       # 自动登录脚本
│   ├── extract-local-session.js # 从本地 Chrome 提取 Session
│   ├── manual-login-capture.js # 手动登录捕获脚本
│   └── session-manager.js      # Session 管理工具
├── request/
│   ├── 10jqka-client.js        # HTTP API 客户端
│   ├── config-normalizer.js    # 配置标准化转换
│   ├── ensure-session.js       # Session 续期工具
│   └── strategy-runner.js       # 策略执行器
├── tests/                      # 单元测试（220 个测试用例）
├── examples/
│   └── formula_strategy.json   # 示例策略配置
├── output/                     # 回测结果输出目录
├── data/                       # Session 和数据存储
├── run-skill.js               # 主入口 CLI 脚本
├── test-session.js            # Session 验证脚本
├── paths.js                   # 路径配置
└── package.json
```

---

## API 接口

### 核心端点

- **回测提交**: `POST https://backtest.10jqka.com.cn/tradebacktest/yieldbacktest`
- **登录验证**: `GET https://backtest.10jqka.com.cn/`

### Session 有效期

- Session 默认有效期为 **7 天**
- 过期后会返回 `-401 noauth` 错误
- 届时请重新运行登录命令

---

## 测试

项目包含完整的测试套件：

```bash
# 运行所有测试
npm test

# 运行覆盖率测试
npm run test:coverage

# 运行特定测试文件
npm test tests/config-normalizer.test.js
```

### 测试统计

- 总测试文件：5 个
- 总测试用例：220 个
- 通过率：100%
- config-normalizer.js 覆盖率：100%
- strategy-runner.js 覆盖率：100%
- 10jqka-client.js 覆盖率：90%

---

## 环境变量

可在 `.env` 文件中配置：

```env
# 登录凭证（用于自动登录）
THSQUANT_USERNAME=your_username
THSQUANT_PASSWORD=your_password

# Session 文件路径（可选）
# SESSION_FILE=/path/to/your/session.json

# Playwright 是否隐藏浏览器（默认 true）
# PLAYWRIGHT_HEADLESS=false
```

---

## 相关模块

本模块是同花顺量化策略系列的一部分：

- `thsquant_strategy`: 同花顺 Python 代码量化策略
- `guorn_strategy`: JoinQuant/Guorn 风格回测
- `bigquant_strategy`: BigQuant 量化平台

---

## 故障排除

### 1. 登录失败 (-401 noauth)

问财回测模块采用独立的用户校验链路，直接使用同花顺其他产品的 Cookie 可能会失败。请按以下步骤处理：

1. 运行 `npm run login` 进行手动登录捕获
2. 在浏览器中成功执行一次回测操作
3. 等待脚本自动保存 Session

### 2. 滑块验证码

如果自动登录遇到滑块验证码，请使用 `npm run login` 手动完成验证。

### 3. Playwright 浏览器未安装

```bash
npx playwright install chromium
```
