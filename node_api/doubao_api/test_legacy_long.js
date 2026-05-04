import { spawn } from 'child_process';
import { writeFileSync } from 'fs';
import { fileURLToPath } from 'url';
import { dirname, join } from 'path';

const __dirname = dirname(fileURLToPath(import.meta.url));
const OUT = join(__dirname, 'test_legacy_long_output.txt');

const child = spawn('node', ['run-skill.js', '--message', 'legacy test', '--no-stream'], {
  cwd: __dirname,
  env: process.env,
});

let stdout = '';
let stderr = '';
const start = Date.now();

child.stdout.on('data', (data) => { stdout += data; });
child.stderr.on('data', (data) => { stderr += data; });

const timer = setTimeout(() => {
  child.kill('SIGTERM');
  setTimeout(() => child.kill('SIGKILL'), 3000);
}, 60000);

child.on('close', (code, signal) => {
  clearTimeout(timer);
  const elapsed = Date.now() - start;
  writeFileSync(OUT, `EXIT: code=${code} signal=${signal} elapsed=${elapsed}ms\n\nSTDOUT:\n${stdout}\n\nSTDERR:\n${stderr}`);
});
