import fs from 'node:fs';

const src = fs.readFileSync('/Users/fengzhi/Downloads/git/webcli/node_api/joinquant_strategy/run-skill.js', 'utf8');

// Add helper functions after the sleep import line
const newSrc = src.replace(
  "import { sleep } from './utils/cli.js';",
  `import { sleep } from './utils/cli.js';

/** Check if JQ API response is a concurrency-limit error */
function isConcurrencyError(errMsg) {
  return errMsg.includes('并行编译或回测数量最多2个') || errMsg.includes('并行');
}

/** Check if stats data has meaningful backtest results */
function hasBacktestResults(statsData) {
  if (!statsData || typeof statsData !== 'object') return false;
  const keys = Object.keys(statsData);
  if (keys.length === 0) return false;
  const resultKeys = ['annual_return', 'annual_algo_return', 'algorithm_return', 'total_return', 'sharpe', 'max_drawdown', 'win_ratio', 'trading_days', 'report_done_seconds'];
  return resultKeys.some(k => keys.includes(k));
}`
);

fs.writeFileSync('/Users/fengzhi/Downloads/git/webcli/node_api/joinquant_strategy/run-skill.js', newSrc, 'utf8');

// Verify
const { execSync } = require('child_process');
execSync('node --check /Users/fengzhi/Downloads/git/webcli/node_api/joinquant_strategy/run-skill.js', { stdio: 'inherit' });
console.log('Syntax OK');
