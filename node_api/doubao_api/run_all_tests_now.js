import { spawn } from 'child_process';
import { writeFileSync } from 'fs';
import { fileURLToPath } from 'url';
import { dirname, join } from 'path';

const __dirname = dirname(fileURLToPath(import.meta.url));
const OUT_FILE = join(__dirname, 'CLI_TEST_EXECUTION_NEW.md');

const commands = [
  { label: 'help', cmd: ['node', 'run-skill.js', '--help'] },
  { label: 'models', cmd: ['node', 'run-skill.js', 'models'] },
  { label: 'validate', cmd: ['node', 'run-skill.js', 'validate'] },
  { label: 'account', cmd: ['node', 'run-skill.js', 'account'] },
  { label: 'history', cmd: ['node', 'run-skill.js', 'history'] },
  { label: 'show test-id', cmd: ['node', 'run-skill.js', 'show', 'test-id'] },
  { label: 'delete test-id', cmd: ['node', 'run-skill.js', 'delete', 'test-id'] },
  { label: 'rename test-id "New Title"', cmd: ['node', 'run-skill.js', 'rename', 'test-id', 'New Title'] },
  { label: 'clear', cmd: ['node', 'run-skill.js', 'clear'] },
  { label: 'chat hello --no-stream', cmd: ['node', 'run-skill.js', 'chat', 'hello', '--no-stream'] },
  { label: 'legacy --validate', cmd: ['node', 'run-skill.js', '--validate'] },
  { label: 'legacy --list', cmd: ['node', 'run-skill.js', '--list'] },
  { label: 'legacy --models', cmd: ['node', 'run-skill.js', '--models'] },
  { label: 'legacy --account', cmd: ['node', 'run-skill.js', '--account'] },
];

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
      resolve({ label, cmd: cmdArray.join(' '), output, status });
    });

    child.on('error', (err) => {
      clearTimeout(timer);
      resolve({ label, cmd: cmdArray.join(' '), output: `Spawn error: ${err.message}`, status: '(spawn failed)' });
    });
  });
}

async function main() {
  const dateStr = new Date().toISOString().slice(0, 10);
  let md = `# Doubao API CLI - Full Test Execution Report\n\nDate: ${dateStr}\n\n`;

  for (const { label, cmd } of commands) {
    console.log(`Running: ${label} ...`);
    const result = await runCmd(label, cmd, label.includes('chat') ? 20000 : 15000);

    md += `## ${result.label}\n\n`;
    md += `**Command:**\n\`\`\`bash\n${result.cmd}\n\`\`\`\n\n`;
    md += `**Status:** ${result.status}\n\n`;
    md += `**Output:**\n\`\`\`\n${result.output || '(no output)'}\n\`\`\`\n\n`;
    md += `---\n\n`;

    writeFileSync(OUT_FILE, md);
  }

  console.log(`\n✅ Done. Report: ${OUT_FILE}`);
}

main().catch((err) => {
  console.error('Fatal error:', err);
  process.exit(1);
});
