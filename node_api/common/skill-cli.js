/**
 * 统一 CLI 参数解析与输出
 * 所有 run-skill.js 共享此模块
 */

export function parseArgs(argv = process.argv.slice(2)) {
  const args = {
    subcommand: '',
    id: '',
    code: '',
    start: '2021-01-01',
    end: '2025-03-28',
    capital: '100000',
    freq: 'DAILY',
    benchmark: '000300.XSHG',
    backtestId: '',
    noWait: false,
    maxWait: 600,
    pollInterval: 15,
    type: ''
  };

  const positional = [];

  for (let i = 0; i < argv.length; i++) {
    const arg = argv[i];
    if (arg.startsWith('--')) {
      const kebab = arg.slice(2);
      const key = kebab.replace(/-([a-z])/g, (_, c) => c.toUpperCase());
      const value = argv[i + 1];
      if (value && !value.startsWith('--')) {
        args[key] = value;
        i++;
      } else {
        args[key] = true;
      }
    } else if (!arg.startsWith('-')) {
      positional.push(arg);
    }
  }

  if (positional.length > 0) {
    args.subcommand = positional[0];
  }

  return args;
}

export function outputJSON(data) {
  console.log(JSON.stringify(data, null, 2));
}

export function exitError(message, code = 1) {
  console.error(JSON.stringify({ status: 'error', message }));
  process.exit(code);
}
