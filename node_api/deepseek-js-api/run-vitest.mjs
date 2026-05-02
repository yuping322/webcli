import { execSync } from 'child_process';
import { fileURLToPath } from 'url';
import { dirname } from 'path';

const __dirname = dirname(fileURLToPath(import.meta.url));

try {
  const result = execSync('./node_modules/.bin/vitest run --reporter=verbose', {
    cwd: __dirname,
    encoding: 'utf8',
    timeout: 60000,
    stdio: 'pipe'
  });
  console.log(result);
} catch (e) {
  console.log('STDOUT:', e.stdout);
  console.log('STDERR:', e.stderr);
  console.log('Exit code:', e.status);
}
