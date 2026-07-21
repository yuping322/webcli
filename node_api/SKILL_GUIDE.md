# node_api 目标源目录规范（Skill Convention）

> 目的：让 `node_api/` 下每一个"目标源"目录（AI API、量化平台、行情服务…）都以同一套接口暴露自己，方便上层 agent / CLI / 测试脚本发现和调用。
>
> 适用范围：`node_api/<source>/` 下的目标源目录。当前纳入检查的目标源共 18 个，参见 `node_api/_scripts/check-skill-conventions.mjs` 的运行报告。
>
> 本规范不适用于共享基础设施：`common/`、`common_auth/`、`data_source/`、`_archive/`、`_scripts/` 和 `openai_proxy/`。其中 `openai_proxy/` 是聚合多个目标源的网关，不是单一目标源；它应有自己的服务规范。

## 1. 必须提供的三件套

每个目标源目录必须满足下列**最低契约**，缺一即视为"违反规范"：

| 必备 | 文件/目录 | 用途 |
| --- | --- | --- |
| ✅ | `<source>/paths.js` | 路径常量的唯一出口（详见 §2） |
| ✅ | `<source>/run-skill.js` | 统一 CLI 入口（详见 §3） |
| ✅ | `<source>/tests/` | 测试目录，必须是真实目录而不是同名文件（详见 §4） |

这里的“统一”只统一发现和调用入口，不要求不同类型的目标源提供相同的业务命令。AI 源可以提供 `chat`/`serve`，量化源可以提供 `run-backtest`/`wait`/`fetch`，但都通过自己的 `run-skill.js` 暴露。

补充建议（**不强制**，但缺失会让目录"瘦得不像源"）：

| 推荐 | 文件/目录 | 说明 |
| --- | --- | --- |
| ⭐ | `<source>/package.json` | workspaces 索引必需；没它 `npm install` 不会装该源依赖 |
| ⭐ | `<source>/README.md` | 人类读的第一站 |
| ⭐ | `<source>/.gitignore` | 至少排除 `node_modules/`、`output/`、`.env`、`*.log` |
| ⭐ | `<source>/browser/` 或 `<source>/request/` | 至少要有一个网络层实现入口 |
| 可选 | `<source>/SKILL.md` | 面向 agent 的能力描述（少数源已有） |
| 可选 | `<source>/server/` | 当且仅当源能提供 OpenAI 兼容代理时才存在 |
| 可选 | `<source>/examples/` | 演示脚本与最小调用样例 |

## 2. `paths.js` 契约

### 2.1 必须从 `common/paths.js` 导入

`paths.js` 必须基于 `common/paths.js` 的 `createPaths()` 工厂，禁止手写路径常量。统一形式：

```js
import { createPaths } from '../common/paths.js';

const paths = createPaths(import.meta.url, '<site>', { pattern: 'object' });

export const PATHS = paths;
```

### 2.2 `PATHS` 是规范出口，flat export 仅作迁移兼容

下层消费方一律优先用 `import { PATHS } from '<source>/paths.js'` 取路径。新代码不得再增加新的 `SESSION_FILE`、`OUTPUT_ROOT` 等平铺导出：

```js
import { createPaths, toScreamingSnake } from '../common/paths.js';

const paths = createPaths(import.meta.url, '<site>', { pattern: 'object' });
export const PATHS = toScreamingSnake(paths);
```

现有目录的 `PATHS` 字段命名仍处于迁移期：部分 AI 源沿用 `createPaths()` 的 camelCase，部分业务源已经使用 SCREAMING_SNAKE。方案 C 只要求 `PATHS` 作为统一对象出口，不在本轮强制迁移所有字段名；字段名统一应另开批次，并配套下游迁移。

#### 迁移期契约（2026-07 之后一段时间）

早期目录（`10jqka_backtest`、`bigquant_strategy`、`guorn_strategy`、`joinquant_*`、`lixinger-screener`、`ricequant-wizard`、`ricequant_strategy`、`thsquant_strategy`）目前同时导出 `PATHS` 对象**和**历史遗留的 `export const SESSION_FILE = …` 平铺别名。这是有意的兼容层：

- 已有下游 import（`import { SESSION_FILE } from '../paths.js'`）继续可用，**零迁移成本**
- 新代码一律走 `import { PATHS } from '../paths.js'`
- `node_api/_scripts/check-skill-conventions.mjs` 会把"PATHS + flat"识别为警告（不是关键违规）

迁移完成后（每个目录的下游都迁到 `PATHS.xxx`），从 `paths.js` 删掉平铺 export 即可，checker 会自动回到 `✅ only PATHS` 状态。

### 2.3 pattern 选择规则

| pattern | 适用场景 | 实际目录 |
| --- | --- | --- |
| `'object'` | 完整目标源：含浏览器侧 + 网络层 + server + 示例 + 测试 | `chatgpt_api`, `baidu_api`, `doubao_api`, `gemini_api`, `kimi_api`, `volcengine_api`, `zhipu-api`, `chatglm`, `deepseek-js-api` |
| `'expanded'` | 业务型源：含业务子目录（strategies/、templates/…），但不一定有 server | `joinquant_notebook`, `joinquant_strategy`, `lixinger-screener`, `guorn_strategy` |
| `'minimal'` | 数据采集/回测型源：只关心 data/output | `10jqka_backtest`, `bigquant_strategy`, `ricequant_strategy`, `thsquant_strategy` |

`pattern` 是路径工厂的字段集合，不是目标源分类，也不是本轮三件套的额外硬性条件。实际目录即使同时有 `request/` 和 `browser/`，也可以因兼容历史继续使用已有 pattern；后续如需调整，应单独验证路径值不变。

### 2.4 session 文件名约定

`sessionFile` 由 `createPaths` 自动落到 `../.sessions/<site>.json`。`<site>` 取目录名的稳定短名（如 `chatgpt`, `baidu`, `ricequant`），不应带 `-`、不带 `_api`/`_strategy` 后缀。

## 3. `run-skill.js` 契约

### 3.1 必须是 CLI 入口

`node <source>/run-skill.js <command> [args]` 是该源对外暴露命令的标准调用方式。

### 3.2 子命令约定

下列子命令按目标源类型**推荐**实现，不强求所有源全部具备：

| 命令 | 用途 |
| --- | --- |
| `login` | AI/浏览器目标源触发登录或会话刷新 |
| `chat --message "..."` | 对话类目标源发送单轮消息 |
| `chat-stream --message "..."` | 对话类目标源的流式对话 |
| `serve` | 当前目标源提供 OpenAI 兼容服务时启动该服务 |
| `run-backtest` / `wait` / `fetch` | 量化目标源提交、等待和获取回测结果 |

### 3.3 入口脚本约束

- 顶层不再保留 `run-skill-old.js`、`run-skill.js.bak`、`run-skill.js.working` 等备份文件。历史备份统一进 `_archive/`。
- 不再在 `<source>/` 顶层放 `run_*.{js,sh}`、`test_*.js`、`debug_*.js`、`capture_*.js` 这类探索期脚本。它们应进 `scripts/_legacy/` 或被删除。
- 顶层最多保留：`paths.js`、`run-skill.js`、`package.json`、`README.md`、`SKILL.md`、`.gitignore`、以及 `*.config.{js,mjs}`（vitest/jest 配置）。

## 4. `tests/` 契约

### 4.1 必须是 `tests/`（复数）

- ✅ `tests/`（标准）
- ❌ `__tests__/`（历史 Jest 风格；目标源契约统一使用 `tests/`）
- ❌ `test/`（单数；目标源契约统一使用 `tests/`）

### 4.2 测试来源约定

`tests/` 中的测试框架可以是 Vitest、Jest 或 Node test runner，由目标源自己的配置决定。**不要求**所有测试都能在没有凭据的情况下跑通，但测试文件必须属于该源，并且基础模块应能被 import。

### 4.3 顶层 `tests/` 与 `examples/` 的定位

- 顶层 `node_api/tests/<source>/` 是历史遗留的"运行期测试副本"，**不在本规范的强制范围内**。建议在批量清理阶段决定是删除、并入源目录、还是用符号链接统一。
- 顶层 `node_api/examples/<source>/` 是消费方脚本（`analyze_*.js`、`batch-*.js` 等），**不属于源契约**，保持现状。

## 5. 不允许出现的文件

下列文件出现在 `<source>/` 顶层即视为违规，需要在批量清理阶段处理：

- `*.bak`、`*.bak2`、`*.bak3`、`*.bak4`、`*.working` —— 历史快照
- `*_EXECUTION_RECORD*.md`、`*_TEST_RECORD_*.md`、`*_TEST_RESULTS_*.md`、`*_FULL_TEST_*.md` —— 一次性执行流水（应进 `_archive/` 或删除）
- `console_chat.html`、`*-state.png`、`*.session.json`（除非是必需的会话缓存）—— 调试副产物

## 6. 目标源清单与命名规范（待决策）

当前纳入三件套检查的目标源为：

`10jqka_backtest`、`baidu_api`、`bigquant_strategy`、`chatglm`、`chatgpt_api`、`deepseek-js-api`、`doubao_api`、`gemini_api`、`guorn_strategy`、`joinquant_notebook`、`joinquant_strategy`、`kimi_api`、`lixinger-screener`、`ricequant-wizard`、`ricequant_strategy`、`thsquant_strategy`、`volcengine_api`、`zhipu-api`。

目录命名当前混用下划线、中划线、无后缀三种风格：

| 风格 | 示例 |
| --- | --- |
| 下划线 + 后缀 | `baidu_api`, `ricequant_strategy`, `joinquant_notebook` |
| 中划线 + 后缀 | `deepseek-js-api`, `zhipu-api`, `lixinger-screener` |
| 无后缀 | `chatglm` |

**建议**统一为下划线（npm workspaces 对中划线友好，但仓库当前主调性是下划线）。此项涉及 git 历史破坏性变更，**不在方案 C 范围内**，留待后续决策。

## 7. 非目标源目录

- `openai_proxy`：多模型 OpenAI 兼容网关，聚合多个目标源，使用 `index.js`/`src/` 服务结构；不纳入本检查器。
- `minimax_api`：当前已归档至 `_archive/minimax_api/`，不计入目标源清单。

## 8. 如何验证合规

```bash
node node_api/_scripts/check-skill-conventions.mjs
```

脚本会扫描目标源目录，按 §1–§4 的规则输出合规报告（Markdown 表格 + 关键违规摘要 + 非阻塞警告）。默认报告写入 `node_api/_scripts/REPORT.md`；使用 `--report <path>` 可以指定其他输出路径。

## 9. 后续动作（不在本规范范围）

- 把报告中的关键违规目录按 §1 三件套补齐
- 把命名风格统一为下划线（第二批）
- 把顶层污染文件归档到 `_archive/`（后续卫生批次）
