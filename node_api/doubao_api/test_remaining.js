import { spawn } from 'child_process';
import { writeFileSync } from 'fs';
import { fileURLToPath } from 'url';
import { dirname, join } from 'path';

const __dirname = dirname(fileURLToPath(import.meta.url));

function runCmd(label, cmdArray, timeoutMs = 15000) {
  return new Promise((resolve) => {
    const child = spawn(cmdArray[0], cmdArray.slice(1), {
      cwd: __dirname,
      env: process.env,
    });

    let stdout = '';
    let stderr = '';
    let killed = false;

    child.stdout.on('data', (data) => { stdout += data.toString(); });
    child.stderr.on('data', (data) => { stderr += data.toString(); });

    const timer = setTimeout(() => {
      killed = true;
      child.kill('SIGTERM');
      setTimeout(() => {
        if (!child.killed) child.kill('SIGKILL');
      }, 3000);
    }, timeoutMs);

    child.on('close', (code, signal) => {
      clearTimeout(timer);
      const output = stdout + (stderr ? `\n[STDERR]:\n${stderr}` : '');
      const status = killed ? `(timeout after ${timeoutMs}ms)` : `(exit code ${code})`;
      resolve({ label, output, status });
    });

    child.on('error', (err) => {
      clearTimeout(timer);
      resolve({ label, output: `Spawn error: ${err.message}`, status: '(spawn failed)' });
    });
  });
}

async function main() {
  const tests = [
    { label: 'continue', cmd: ['node', 'run-skill.js', 'continue', '--message', 'test continue', '--conversation', 'test-id', '--no-stream'] },
    { label: 'chat with model', cmd: ['node', 'run-skill.js', 'chat', 'hello', '--model', 'doubao-pro', '--no-stream'] },
    { label: 'chat streaming', cmd: ['node', 'run-skill.js', 'chat', 'hi', '--stream'], timeout: 20000 },
    { label: 'legacy --message', cmd: ['node', 'run-skill.js', '--message', 'legacy test', '--no-stream'], timeout: 60000 },
    { label: 'account-stats', cmd: ['node', 'run-skill.js', '--account-stats'] },
    { label: 'validate-accounts', cmd: ['node', 'run-skill.js', '--validate-accounts'] },
  ];

  for (const test of tests) {
    console.log(`Testing: ${test.label} ...`);
    const result = await runCmd(test.label, test.cmd, test.timeout || 15000);
    console.log(`\n=== ${result.label} ===`);
    console.log(`Status: ${result.status}`);
    console.log(`Output:\n${result.output || '(no output)'}`);
    console.log('---\n');
  }
}

main().catch(console.error);
