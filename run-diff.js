const { execSync } = require('child_process');
const fs = require('fs');

try {
  const diff = execSync(
    'git diff 2b6aa61f..HEAD -- node_api/common_auth/',
    { cwd: '/Users/yuping/Downloads/git/newwebcli/webcli-final', encoding: 'utf8', maxBuffer: 50 * 1024 * 1024 }
  );
  fs.writeFileSync('/Users/yuping/Downloads/git/newwebcli/webcli-final/full-common-auth.diff', diff);
  console.log('Diff written, length:', diff.length);
} catch (e) {
  fs.writeFileSync('/Users/yuping/Downloads/git/newwebcli/webcli-final/full-common-auth.diff', e.stdout || e.message || 'error');
  console.log('Error but wrote output');
}
