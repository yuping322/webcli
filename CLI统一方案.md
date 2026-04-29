# run-skill.js CLI 参数统一方案

## 1. 背景

各平台的 `run-skill.js` CLI 参数命名不一致，导致：
- 调用者需要针对不同平台使用不同参数
- 文档示例需要区分平台
- 自动化脚本需要适配多种参数格式

## 2. 统一参数规范

### 2.1 标准参数

| 统一参数 | 说明 | 默认值 |
|---------|------|--------|
| `--code` | 策略代码/配置文件路径 | 必填 |
| `--start` | 回测开始日期 (YYYY-MM-DD) | 2023-01-01 |
| `--end` | 回测结束日期 (YYYY-MM-DD) | 2023-12-31 |
| `--capital` | 初始资金 | 100000 |
| `--freq` | 频率 (day/minute) | day |
| `--benchmark` | 基准指数 | 000300 |

### 2.2 平台现状 vs 统一后

| 平台 | 现状 code 参数 | 现状日期参数 | 现状频率参数 |
|------|---------------|-------------|-------------|
| ricequant | `--file` | `--start`, `--end` | `--freq` |
| bigquant | `--strategy` | `--start-date`, `--end-date` | `--frequency` |
| thsquant | `--file` | `--start`, `--end` | `--freq` |
| guorn | `--config` | `--start`, `--end` | 无 |
| 10jqka | positional | config 内 | config 内 |
| joinquant | `--file` | `--start`, `--end` | `--freq` |

### 2.3 统一后目标

| 平台 | --code | --start | --end | --freq |
|------|--------|---------|-------|--------|
| ricequant | `--code` | `--start` | `--end` | `--freq` |
| bigquant | `--code` | `--start` | `--end` | `--freq` |
| thsquant | `--code` | `--start` | `--end` | `--freq` |
| guorn | `--code` | `--start` | `--end` | `--freq` |
| 10jqka | `--code` | `--start` | `--end` | `--freq` |
| joinquant | `--code` | `--start` | `--end` | `--freq` |

## 3. 改动清单

### 3.1 run-skill.js 自身改动

| 文件 | 改动内容 |
|------|---------|
| `ricequant_strategy/run-skill.js` | `--file` → `--code` |
| `bigquant_strategy/run-skill.js` | `--start-date` → `--start`, `--end-date` → `--end`, `--frequency` → `--freq` |
| `thsquant_strategy/run-skill.js` | 无需改动 |
| `guorn_strategy/run-skill.js` | `--config` → `--code`，增加 `--capital`/`--freq` 支持 |
| `10jqka_backtest/run-skill.js` | positional → `--code`，标准化参数解析 |
| `joinquant_strategy/run-skill.js` | 无需改动 |

### 3.2 JS 调用者改动（4个文件）

| 文件 | 位置 | 需改动 |
|------|------|--------|
| `ricequant_strategy/batch-run-attribution.js` | Line 43 | `--file` → `--code` |
| `ricequant_strategy/run-with-auth.js` | Line 50, 194-200, 215 | `--file` → `--code` |
| `joinquant_strategy/jq-quick-submit.js` | Line 24 | `--file` → `--code` |
| `bigquant_strategy/run-backtest-api.js` | Line 67-68 | `--start-date` → `--start` |

### 3.3 测试文件改动（1个）

| 文件 | 位置 | 需改动 |
|------|------|--------|
| `guorn_strategy/__tests__/run-skill.test.js` | Line 85, 126 | `--config` → `--code` |

### 3.4 Python autoresearch 改动（2个）

| 文件 | 位置 | 需改动 |
|------|------|--------|
| `autoresearch/autoresearch_10jqka_backtest/formula_executor.py` | 调用方式 | positional → `--code` |
| `autoresearch/autoresearch_10jqka_backtest_v1/formula_executor.py` | 调用方式 | positional → `--code` |

### 3.5 README 文档改动（6个）

| 文件 | 需改动内容 |
|------|----------|
| `ricequant_strategy/README.md` | `--file` → `--code` |
| `bigquant_strategy/README.md` | `--start-date` → `--start` 等 |
| `thsquant_strategy/README.md` | `--file` → `--code` |
| `10jqka_backtest/README.md` | positional → `--code` |
| `node_api/README.md` | 涉及多个平台 |
| `docs/backtest_guide/*.md` | 多平台参数说明 |

## 4. 详细改动说明

### 4.1 ricequant_strategy/run-skill.js

```javascript
// 改动前
if (!id || !file) {
  console.error('Error: --id and --file are required');
}

// 改动后
if (!id || !code) {
  console.error('Error: --id and --code are required');
}

// args 解析处
// 改动前: file: args.file
// 改动后: file: args.code
```

### 4.2 bigquant_strategy/run-skill.js

```javascript
// 改动前
startDate: args['start-date'] || '2023-01-01',
endDate: args['end-date'] || '2023-12-31',
frequency: args['frequency'] || 'day',

// 改动后
startDate: args['start'] || '2023-01-01',
endDate: args['end'] || '2023-12-31',
frequency: args['freq'] || 'day',
```

Usage 帮助文本：
```javascript
// 改动前
--start-date <date>     回测开始日期 (默认: 2023-01-01)
--end-date <date>       回测结束日期 (默认: 2023-12-31)
--frequency <str>        day/minute (默认: day)

// 改动后
--start <date>          回测开始日期 (默认: 2023-01-01)
--end <date>            回测结束日期 (默认: 2023-12-31)
--freq <str>            day/minute (默认: day)
```

### 4.3 guorn_strategy/run-skill.js

```javascript
// 改动前
if (args.config) {
  strategyConfig = JSON.parse(fs.readFileSync(args.config, 'utf8'));
}

// 改动后
let codeFile = args.code || args.config;  // 兼容旧参数
if (codeFile) {
  if (!fs.existsSync(codeFile)) {
    console.error(`File not found: ${codeFile}`);
    process.exit(1);
  }
  if (codeFile.endsWith('.json')) {
    strategyConfig = JSON.parse(fs.readFileSync(codeFile, 'utf8'));
  } else {
    strategyConfig = { code: fs.readFileSync(codeFile, 'utf8') };
  }
}

// 增加 --capital 和 --freq 参数支持
if (args.capital) backtestConfig.capital = Number(args.capital);
if (args.freq) backtestConfig.frequency = args.freq;
```

### 4.4 10jqka_backtest/run-skill.js

```javascript
// 改动前
const args = process.argv.slice(2);
let configFile = args[0];
if (!configFile) {
  configFile = 'examples/formula_strategy.json';
}

// 改动后
function parseArgs(argv) {
  const args = {};
  for (let i = 0; i < argv.length; i++) {
    const arg = argv[i];
    if (arg.startsWith('--')) {
      const key = arg.slice(2);
      const value = argv[i + 1];
      if (value && !value.startsWith('--')) {
        args[key] = value;
        i++;
      } else {
        args[key] = true;
      }
    }
  }
  return args;
}

const args = parseArgs(process.argv.slice(2));
let configFile = args.code;
if (!configFile) {
  console.error('Usage: node run-skill.js --code <config.json>');
  process.exit(1);
}
```

### 4.5 bigquant_strategy/run-backtest-api.js

```javascript
// 改动前
const template = `
node run-skill.js \
  --strategy \${file} \
  --start-date \${start_date} \
  --end-date \${end_date} \
`;

// 改动后
const template = `
node run-skill.js \
  --strategy \${file} \
  --start \${start_date} \
  --end \${end_date} \
`;
```

## 5. Python autoresearch 改动

### 5.1 10jqka_backtest/formula_executor.py

```python
# 改动前
cmd = ["node", str(RUN_SKILL_JS), config_file]

# 改动后
cmd = ["node", str(RUN_SKILL_JS), "--code", str(config_file)]
```

## 6. 兼容性考虑

### 6.1 向后兼容

为减少breaking change，可以采用兼容模式：

```javascript
// guorn_strategy/run-skill.js 示例
let codeFile = args.code || args.config;  // 两者都支持
let startDate = args.start || args['start-date'];  // 长短参数都支持
```

### 6.2 推荐做法

1. **新参数名优先**：优先使用 `--code`, `--start`, `--end`
2. **旧参数名兼容**：短暂保留旧参数名作为别名
3. **统一警告**：使用旧参数时输出 deprecation 警告

## 7. 执行计划

### Phase 1: run-skill.js 改动
1. [ ] ricequant_strategy/run-skill.js
2. [ ] bigquant_strategy/run-skill.js
3. [ ] guorn_strategy/run-skill.js
4. [ ] 10jqka_backtest/run-skill.js

### Phase 2: JS 调用者改动
1. [ ] ricequant_strategy/batch-run-attribution.js
2. [ ] ricequant_strategy/run-with-auth.js
3. [ ] joinquant_strategy/jq-quick-submit.js
4. [ ] bigquant_strategy/run-backtest-api.js

### Phase 3: 测试文件改动
1. [ ] guorn_strategy/__tests__/run-skill.test.js

### Phase 4: Python autoresearch 改动
1. [ ] autoresearch_10jqka_backtest/formula_executor.py
2. [ ] autoresearch_10jqka_backtest_v1/formula_executor.py

### Phase 5: README 文档改动
1. [ ] 各平台 README.md
2. [ ] node_api/README.md
3. [ ] docs/backtest_guide/*.md

## 8. 验证方法

```bash
# 验证 ricequant
node ricequant_strategy/run-skill.js --help

# 验证 bigquant
node bigquant_strategy/run-skill.js --help

# 验证 guorn
node guorn_strategy/run-skill.js --help

# 验证 10jqka
node 10jqka_backtest/run-skill.js --help
```

## 9. 影响范围汇总

| 类型 | 文件数 | 改动量 |
|------|--------|--------|
| run-skill.js | 6 | 4个需改 |
| JS 调用者 | 4 | 4个需改 |
| 测试文件 | 1 | 1个需改 |
| Python 调用 | 2 | 2个需改 |
| README 文档 | 6+ | 全部需改 |
| **总计** | **19+** | **11个代码改** |

## 10. 回滚计划

如需回滚：
1. 恢复 run-skill.js 到改动前版本
2. 恢复调用者到改动前版本
3. Python 调用者使用 positional 参数方式