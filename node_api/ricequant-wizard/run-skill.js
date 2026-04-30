#!/usr/bin/env node
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { WizardClient } from './request/wizard-client.js';
import { validateWizardConfig, normalizeConfig } from './lib/config-validator.js';
import { EXAMPLES_DIR, DATA_DIR } from './paths.js';
import { getAllFactorsFlat, OPERATORS, TEMPLATES, ST_OPTIONS, DEFAULT_UNIVERSES } from './lib/factor-definitions.js';
import { withAutoRelogin } from '../ricequant_strategy/request/ensure-session.js';
import { parseArgs, outputJSON, exitError } from '../common/skill-cli.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));

function showHelp() {
  console.log(`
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
`);
}

function loadConfig(codePath) {
  if (!fs.existsSync(codePath)) {
    throw new Error(`配置文件不存在: ${codePath}`);
  }
  return JSON.parse(fs.readFileSync(codePath, 'utf8'));
}

async function createStrategy(client, args) {
  const config = loadConfig(args.code);

  const validation = validateWizardConfig(config);
  if (!validation.valid) {
    exitError('配置验证失败: ' + validation.errors.join(', '));
  }

  if (validation.warnings.length > 0) {
    console.log('配置警告:');
    validation.warnings.forEach(w => console.log(`  - ${w}`));
  }

  const normalized = normalizeConfig(config);

  const result = await client.createWizardStrategy(normalized);

  const response = {
    status: 'finished',
    strategyId: result.strategyId,
    title: result.title
  };

  if (args.run) {
    console.log(`启动回测...`);
    const backtestConfig = {
      start: args.start || '2021-01-01',
      end: args.end || '2025-03-28',
      capital: args.capital || '100000',
      benchmark: args.benchmark || '000300.XSHG',
      frequency: 'day'
    };
    const backtest = await client.runBacktest(result.strategyId, backtestConfig);
    response.backtestId = backtest.backtestId;

    if (args.wait) {
      console.log('等待回测完成...');
      const waitResult = await client.waitForBacktest(backtest.backtestId);
      response.waitStatus = waitResult.status;

      if (waitResult.status === 'finished') {
        if (args.full) {
          const report = await client.getFullReport(backtest.backtestId);
          const reportPath = client.saveReport(backtest.backtestId, report);
          response.reportPath = reportPath;
          if (report.risk) {
            response.risk = {
              alpha: report.risk.alpha,
              beta: report.risk.beta,
              sharpe: report.risk.sharpe,
              maxDrawdown: report.risk.max_drawdown
            };
          }
        }
      } else if (waitResult.status === 'error') {
        response.error = waitResult.exception;
      }
    }
  }

  outputJSON(response);
}

async function updateStrategy(client, args) {
  const config = loadConfig(args.code);

  const validation = validateWizardConfig(config);
  if (!validation.valid) {
    exitError('配置验证失败: ' + validation.errors.join(', '));
  }

  const normalized = normalizeConfig(config);

  await client.updateWizardStrategy(args.id, normalized);

  outputJSON({ status: 'finished', strategyId: args.id });
}

async function runBacktest(client, args) {
  const backtestConfig = {
    start: args.start || '2021-01-01',
    end: args.end || '2025-03-28',
    capital: args.capital || '100000',
    benchmark: args.benchmark || '000300.XSHG',
    frequency: 'day'
  };

  const result = await client.runBacktest(args.id, backtestConfig);

  if (args.noWait) {
    outputJSON({ status: 'submitted', backtestId: result.backtestId });
    return;
  }

  if (args.wait) {
    const waitResult = await client.waitForBacktest(result.backtestId);

    if (waitResult.status === 'finished') {
      if (args.full) {
        const report = await client.getFullReport(result.backtestId);
        const reportPath = client.saveReport(result.backtestId, report);

        const response = {
          status: 'finished',
          backtestId: result.backtestId,
          reportPath
        };

        if (report.risk) {
          response.risk = {
            alpha: report.risk.alpha,
            beta: report.risk.beta,
            sharpe: report.risk.sharpe,
            maxDrawdown: report.risk.max_drawdown
          };
        }

        outputJSON(response);
      } else {
        outputJSON({ status: 'finished', backtestId: result.backtestId });
      }
    } else if (waitResult.status === 'error') {
      exitError('回测出错: ' + waitResult.exception);
    } else {
      outputJSON({ status: 'timeout', backtestId: result.backtestId });
    }
  } else {
    outputJSON({ status: 'submitted', backtestId: result.backtestId });
  }
}

function normalizeStatus(status) {
  if (status === 'normal_exit') return 'finished';
  if (status === 'error_exit') return 'error';
  return status;
}

async function waitBacktest(client, args) {
  const backtestId = args.backtestId || args.id;

  if (!backtestId) {
    exitError('backtest-id is required for wait command');
  }

  const waitResult = await client.waitForBacktest(backtestId);

  outputJSON({
    status: normalizeStatus(waitResult.status),
    backtest_id: backtestId,
    result: waitResult.result
  });
}

async function fetchReport(client, args) {
  const backtestId = args.backtestId || args.id;

  if (!backtestId) {
    exitError('backtest-id is required for fetch command');
  }

  const report = await client.getFullReport(backtestId);
  const reportPath = client.saveReport(backtestId, report);

  const statusVal = report.exception ? 'error' : (report.result?.status || 'finished');
  const response = {
    status: normalizeStatus(statusVal),
    backtestId,
    reportPath
  };

  if (report.summary && typeof report.summary === 'object' && Object.keys(report.summary).length > 0) {
    const s = report.summary;
    response.annualReturn = s.annualized_returns ?? s.annualReturn ?? null;
    response.totalReturn = s.total_returns ?? s.totalReturn ?? null;
    response.maxDrawdown = s.max_drawdown ?? s.maxDrawdown ?? null;
    response.sharpe = s.sharpe ?? null;
    response.sortino = s.sortina ?? s.sortino ?? null;
    response.alpha = s.alpha ?? null;
    response.beta = s.beta ?? null;
    response.informationRatio = s.information_ratio ?? s.informationRatio ?? null;
    response.volatility = s.annualized_volatility ?? s.volatility ?? null;
  }

  if (report.risk) {
    response.risk = {
      alpha: report.risk.alpha,
      beta: report.risk.beta,
      sharpe: report.risk.sharpe,
      maxDrawdown: report.risk.max_drawdown,
      annualVolatility: report.risk.annual_volatility
    };
  }

  if (report.exception) {
    response.exception = report.exception;
  }

  outputJSON(response);
}

async function listStrategies(client, args) {
  const strategies = await client.listStrategies({ type: args.type });

  const result = strategies.map(s => ({
    id: s.id,
    title: s.title,
    type: s.type,
    lastModified: s.lastModified
  }));

  outputJSON({ status: 'finished', strategies: result });
}

async function deleteStrategy(client, args) {
  const success = await client.deleteStrategy(args.id);

  outputJSON({ status: success ? 'finished' : 'error', strategyId: args.id });
}

function validateConfig(args) {
  try {
    const config = loadConfig(args.code);
    const validation = validateWizardConfig(config);

    if (validation.valid) {
      const normalized = normalizeConfig(config);
      outputJSON({ status: 'finished', validation: 'passed', config: normalized });
    } else {
      outputJSON({
        status: 'error',
        validation: 'failed',
        errors: validation.errors,
        warnings: validation.warnings
      });
    }
  } catch (e) {
    outputJSON({ status: 'error', message: e.message });
  }
}

function listFactors() {
  const factors = getAllFactorsFlat();

  const byType = {};
  for (const f of factors) {
    if (!byType[f.type]) byType[f.type] = [];
    byType[f.type].push(f);
  }

  const factorList = Object.entries(byType).map(([type, typeFactors]) => ({
    type,
    factors: typeFactors.map(f => ({ name: f.name, label: f.label }))
  }));

  outputJSON({
    status: 'finished',
    factors: factorList,
    operators: OPERATORS.map(op => ({ name: op.name, label: op.label })),
    templates: TEMPLATES.map(t => ({ name: t.name, label: t.label })),
    stOptions: ST_OPTIONS.map(s => ({ value: s.value, label: s.label })),
    defaultUniverses: DEFAULT_UNIVERSES.map(u => ({ code: u.code, name: u.name }))
  });
}

async function main() {
  const args = parseArgs();

  if (args.help || Object.keys(args).length === 0) {
    showHelp();
    process.exit(0);
  }

  if (args.subcommand === 'validate' || args.validate) {
    validateConfig(args);
    return;
  }

  if (args.subcommand === 'factors' || args.factors) {
    listFactors();
    return;
  }

  const credentials = {
    username: process.env.RICEQUANT_USERNAME,
    password: process.env.RICEQUANT_PASSWORD,
  };

  try {
    await withAutoRelogin(credentials, async (cookies) => {
      const client = new WizardClient({ cookies });

  if (args.subcommand === 'create-strategy' || args.create) {
    await createStrategy(client, args);
  } else if (args.subcommand === 'update-strategy' || args.update) {
    await updateStrategy(client, args);
  } else if (args.subcommand === 'run-backtest' || args.run) {
    await runBacktest(client, args);
  } else if (args.subcommand === 'wait' || args.wait) {
    await waitBacktest(client, args);
  } else if (args.subcommand === 'fetch' || args.report) {
    await fetchReport(client, args);
  } else if (args.subcommand === 'list-strategies' || args.list) {
    await listStrategies(client, args);
  } else if (args.subcommand === 'delete-strategy' || args.delete) {
    await deleteStrategy(client, args);
  } else if (args.subcommand === 'list-backtests') {
    outputJSON({ status: 'error', message: 'list-backtests not implemented on wizard' });
  } else if (args.subcommand === 'get-backtest-detail') {
    outputJSON({ status: 'error', message: 'get-backtest-detail not implemented on wizard' });
  } else {
        exitError('未知命令，使用 --help 查看帮助');
      }
    });
  } catch (error) {
    exitError('执行失败: ' + error.message);
  }
}

main();
