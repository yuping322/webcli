const { execSync } = require('child_process');
const fs = require('fs');

const CLI = '/Users/yuping/Downloads/git/newwebcli/webcli-final/data_source/ricequant/ricequant_data_cli.js';
const func = process.argv[2] || 'get_stock_daily';
const params = process.argv[3] || '{"symbol":"000001.XSHE","count":3}';

const cmd = `node ${CLI} ${func} '${params}' 2>/dev/null`;
try {
    const out = execSync(cmd, { encoding: 'utf8', timeout: 30000 });
    // Find last JSON line
    const lines = out.trim().split('\n');
    let jsonLine = '';
    for (let i = lines.length - 1; i >= 0; i--) {
        const line = lines[i].trim();
        if (line.startsWith('{') || line.startsWith('[')) {
            jsonLine = line;
            break;
        }
    }
    console.log('RESULT:');
    console.log(jsonLine || out.trim().slice(-200));
} catch (e) {
    console.log('ERROR:', e.message);
    if (e.stdout) console.log('STDOUT:', e.stdout.slice(-200));
    if (e.stderr) console.log('STDERR:', e.stderr.slice(-200));
}
