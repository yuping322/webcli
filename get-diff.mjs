import { execSync } from 'child_process';
import fs from 'fs';

const cwd = '/Users/yuping/Downloads/git/newwebcli/webcli-final';

function run(cmd) {
  try {
    return execSync(cmd, { cwd, encoding: 'utf8' });
  } catch (e) {
    return e.stdout || e.message || 'error';
  }
}

const diff = run('git diff 2b6aa61f..HEAD -- node_api/common_auth/auth-manager.js');

const out = `=== auth-manager.js diff ===\n${diff}\n`;

fs.writeFileSync('/Users/yuping/Downloads/git/newwebcli/webcli-final/amd.diff', out);
console.log('Done');
