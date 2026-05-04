import { execSync } from 'child_process';
import fs from 'fs';

const cwd = '/Users/yuping/Downloads/git/newwebcli/webcli-final';

function runGit(args) {
  try {
    return execSync(`git ${args}`, { cwd, encoding: 'utf8' });
  } catch (e) {
    return e.stdout || e.message;
  }
}

const joinquantLog = runGit('log --oneline -20 -- node_api/common_auth/sites/joinquant.js');
const authManagerLog = runGit('log --oneline -20 -- node_api/common_auth/auth-manager.js');
const loginJsLog = runGit('log --oneline -20 -- node_api/common_auth/login.js');
const joinquantDiff = runGit('diff 2b6aa61f..3b87faeb -- node_api/common_auth/sites/joinquant.js');

const output = `=== joinquant.js commits ===\n${joinquantLog}\n\n=== auth-manager.js commits ===\n${authManagerLog}\n\n=== login.js commits ===\n${loginJsLog}\n\n=== joinquant.js diff (2b6aa61f..3b87faeb) ===\n${joinquantDiff}\n`;

fs.writeFileSync('/Users/yuping/Downloads/git/newwebcli/webcli-final/git-history-result.txt', output);
console.log('Done');
