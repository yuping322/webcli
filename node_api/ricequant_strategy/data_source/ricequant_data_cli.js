#!/usr/bin/env node
/**
 * RiceQuant 数据接口 CLI
 *
 * 用法:
 *   node ricequant_data_cli.js <function> [json_args]
 *
 * 示例:
 *   node ricequant_data_cli.js get_index_components '{"index_symbol":"000300.XSHG"}'
 *   node ricequant_data_cli.js get_trading_calendar '{"count":10}'
 *
 * 环境变量:
 *   RICEQUANT_NOTEBOOK_URL - Notebook 服务地址
 *   RICEQUANT_SESSION_FILE - Session 文件路径
 */

import { runNotebookTest } from '../request/test-ricequant-notebook.js';
import fs from 'fs';

const codeMap = {
    get_index_components: `
    index_symbol = kwargs.get('index_symbol', '000300.XSHG')
    stocks = index_components(index_symbol)
    _result = {"data": stocks, "count": len(stocks)}
`,

    get_trading_calendar: `
    start_date = kwargs.get('start_date')
    end_date = kwargs.get('end_date')
    count = kwargs.get('count')

    if count and not start_date:
        end_dt = end_date or datetime.today().strftime('%Y-%m-%d')
        dates = get_trading_dates(
            (pd.Timestamp(end_dt) - pd.Timedelta(days=count * 2)).strftime('%Y-%m-%d'),
            end_dt
        )
        dates = sorted(list(dates))[-count:]
    else:
        dates = get_trading_dates(start_date, end_date)
        dates = sorted(list(dates))

    date_strs = [d.strftime('%Y-%m-%d') if hasattr(d, 'strftime') else str(d)[:10] for d in dates]
    _result = {"data": date_strs, "count": len(date_strs)}
`,
};

function parseArgs(argv) {
    const args = {};
    for (let i = 0; i < argv.length; i++) {
        const current = argv[i];
        if (!current.startsWith('--')) continue;
        const key = current.slice(2);
        const next = argv[i + 1];
        if (!next || next.startsWith('--')) {
            args[key] = true;
            continue;
        }
        args[key] = next;
        i++;
    }
    return args;
}

async function main() {
    const argv = process.argv.slice(2);

    if (argv.length === 0) {
        console.error('用法: node ricequant_data_cli.js <function> [json_args]');
        console.error('');
        console.error('示例:');
        console.error('  node ricequant_data_cli.js get_index_components \'{"index_symbol":"000300.XSHG"}\'');
        console.error('  node ricequant_data_cli.js get_trading_calendar \'{"count":10}\'');
        console.error('');
        console.error('可用函数列表:');
        Object.keys(codeMap).forEach(f => console.error(`  - ${f}`));
        process.exit(1);
    }

    const functionName = argv[0];
    let kwargs = {};

    if (argv.length > 1) {
        try {
            kwargs = JSON.parse(argv[1]);
        } catch (e) {
            console.error(`JSON 解析错误: ${argv[1]}`);
            process.exit(1);
        }
    }

    const functionCode = codeMap[functionName];
    if (!functionCode) {
        console.error(`不支持的函数: ${functionName}`);
        process.exit(1);
    }

    const fullCode = `import json
import pandas as pd
from datetime import datetime, timedelta

def _normalize_symbol(symbol):
    if not symbol:
        return symbol
    symbol = str(symbol).strip()
    if '.' not in symbol:
        if symbol.startswith('6'):
            symbol = symbol + '.XSHG'
        elif symbol.startswith(('0', '3')):
            symbol = symbol + '.XSHE'
    return symbol

function_name = "${functionName}"
kwargs = ${JSON.stringify(kwargs)}

_result = None
_error = None

try:
${functionCode}
except Exception as e:
    _error = str(e)

if _error:
    print(json.dumps({"error": _error, "function": function_name}))
else:
    print(json.dumps(_result, ensure_ascii=False, default=str))
`;

    const args = parseArgs(argv.slice(2));

    try {
        const result = await runNotebookTest({
            sessionFile: process.env.RICEQUANT_SESSION_FILE,
            notebookUrl: process.env.RICEQUANT_NOTEBOOK_URL,
            cellSource: fullCode,
            timeoutMs: Number(args['timeout-ms'] || 120000),
            createNew: true,
            autoShutdown: false,
        });

        const textOutput = result.executions?.[0]?.textOutput;
        if (textOutput) {
            console.log(textOutput);
        } else {
            console.error('执行无输出:', JSON.stringify(result, null, 2));
            process.exit(1);
        }
    } catch (e) {
        console.error('请求错误:', e.message);
        process.exit(1);
    }
}

main();
