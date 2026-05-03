import { spawn } from 'child_process';
import { writeFileSync, appendFileSync, existsSync, mkdirSync } from 'fs';
import { fileURLToPath } from 'url';
import { dirname, join } from 'path';

const __dirname = dirname(fileURLToPath(import.meta.url));
const OUT_FILE = join(__dirname, 'CLI_TEST_EXECUTION_NEW.md');

const commands = [
  { cmd: ['node', 'run-skill.js', 'validate'], timeout: 15000 },
  { cmd: ['node', 'run-skill.js', 'models'], timeout: 15000 },
  { cmd: ['node', 'run-skill.js', 'account'], timeout: 15000 },
  { cmd: ['node', 'run-skill.js', 'history'], timeout: 15000 },
  { cmd: ['node', 'run-skill.js', 'show', 'test-id'], timeout: 15000 },
  { cmd: ['node', 'run-skill.js', 'delete', 'test-id'], timeout: 15000 },
  { cmd: ['node', 'run-skill.js', 'rename', 'test-id', 'NewTitle'], timeout: 15000 },
  { cmd: ['node', 'run-skill.js', 'clear'], timeout: 15000 },
  // Chat uses streaming and may hang; keep timeout short
  { cmd: ['node', 'run-skill.js', 'chat', 'hello'], timeout: 20000 },
  // Legacy flags
  { cmd: ['node', 'run-skill.js', '--validate'], timeout: 15000 },
  { cmd: ['node', 'run-skill.js', '--list'], timeout: 15000 },
];

function runCommand(label, cmdArray, timeoutMs) {
  return new Promise((resolve) => {
    const child = spawn(cmdArray[0], cmdArray.slice(1), {
      cwd: __dirname,
      env: process.env,
      stdio: ['ignore', 'pipe', 'pipe'],
    });

    let stdout = '';
    let stderr = '';

    child.stdout.on('data', (data) => { stdout += data.toString(); });
    child.stderr.on('data', (data) => { stderr += data.toString(); });

    const timer = setTimeout(() => {
      child.kill('SIGTERM');
      setTimeout(() => child.kill('SIGKILL'), 3000);
    }, timeoutMs);

    child.on('close', (code, signal) => {
      clearTimeout(timer);
      const output = stdout + (stderr ? `\n[STDERR]:\n${stderr}` : '');
      const status = signal ? `(killed by ${signal} after ${timeoutMs}ms timeout)` : `(exit code ${code})`;
      resolve({ label, cmd: cmdArray.join(' '), output, status });
    });
  });
}

async function main() {
  const dateStr = new Date().toISOString().slice(0, 10);
  let md = `# Doubao API CLI - Full Test Execution Report\n\nDate: ${dateStr}\n\n`;

  for (const { cmd, timeout } of commands) {
    const label = cmd.slice(2).join(' '); // strip "node run-skill.js"
    console.log(`Running: ${label} ...`);
    const result = await runCommand(label, cmd, timeout);

    md += `## ${result.label}\n\n`;
    md += `**Command:**\n\`\`\`bash\n${result.cmd}\n\`\`\`\n\n`;
    md += `**Status:** ${result.status}\n\n`;
    md += `**Output:**\n\`\`\`\n${result.output || '(no output)'}\n\`\`\`\n\n`;
    md += `---\n\n`;

    // Write incrementally in case of crash
    writeFileSync(OUT_FILE, md);
  }

  console.log(`\n✅ Done. Report written to:\n   ${OUT_FILE}`);
}

main().catch((err) => {
  console.error('Fatal error:', err);
  process.exit(1);
});
