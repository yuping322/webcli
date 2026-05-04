import { spawn } from 'child_process';
import { writeFileSync, appendFileSync } from 'fs';
import { fileURLToPath } from 'url';
import { dirname, join } from 'path';

const __dirname = dirname(fileURLToPath(import.meta.url));
const OUT_FILE = join(__dirname, 'CLI_TEST_COMPREHENSIVE.md');

const tests = [
  // Phase 1: Help & info (no auth needed)
  { label: 'help (new)', cmd: ['node', 'run-skill.js', '--help'], timeout: 10000 },
  { label: 'help (legacy)', cmd: ['node', 'run-skill.js', '-h'], timeout: 10000 },
  
  // Phase 2: Models
  { label: 'models (new)', cmd: ['node', 'run-skill.js', 'models'], timeout: 15000 },
  { label: 'models (legacy)', cmd: ['node', 'run-skill.js', '--models'], timeout: 15000 },
  
  // Phase 3: Auth & account
  { label: 'validate (new)', cmd: ['node', 'run-skill.js', 'validate'], timeout: 15000 },
  { label: 'validate (legacy)', cmd: ['node', 'run-skill.js', '--validate'], timeout: 15000 },
  { label: 'account (new)', cmd: ['node', 'run-skill.js', 'account'], timeout: 15000 },
  { label: 'account (legacy)', cmd: ['node', 'run-skill.js', '--account'], timeout: 15000 },
  
  // Phase 4: History
  { label: 'history', cmd: ['node', 'run-skill.js', 'history'], timeout: 15000 },
  { label: 'history --limit 5', cmd: ['node', 'run-skill.js', 'history', '--limit', '5'], timeout: 15000 },
  { label: 'legacy --list', cmd: ['node', 'run-skill.js', '--list'], timeout: 15000 },
  
  // Phase 5: Conversation management (stubs)
  { label: 'show test-id', cmd: ['node', 'run-skill.js', 'show', 'test-id'], timeout: 15000 },
  { label: 'delete test-id', cmd: ['node', 'run-skill.js', 'delete', 'test-id'], timeout: 15000 },
  { label: 'rename test-id "New Title"', cmd: ['node', 'run-skill.js', 'rename', 'test-id', 'New Title'], timeout: 15000 },
  { label: 'clear', cmd: ['node', 'run-skill.js', 'clear'], timeout: 15000 },
  
  // Phase 6: Chat (non-streaming to avoid timeout)
  { label: 'chat hello', cmd: ['node', 'run-skill.js', 'chat', 'hello', '--no-stream'], timeout: 30000 },
  { label: 'chat with model', cmd: ['node', 'run-skill.js', 'chat', 'hi', '--model', 'doubao-pro', '--no-stream'], timeout: 30000 },
  { label: 'continue conversation', cmd: ['node', 'run-skill.js', 'continue', '--message', 'test continue', '--conversation', 'test-id', '--no-stream'], timeout: 30000 },
  
  // Phase 7: Legacy message sending
  { label: 'legacy --message', cmd: ['node', 'run-skill.js', '--message', 'legacy test', '--no-stream'], timeout: 60000 },
  { label: 'legacy --file', cmd: ['node', 'run-skill.js', '--file', '/tmp/msg.txt', '--no-stream'], timeout: 30000, pre: () => { writeFileSync('/tmp/msg.txt', 'Hello from file test'); } },
  
  // Phase 8: Batch
  { label: 'batch', cmd: ['node', 'run-skill.js', 'batch', '/tmp/batch.txt', '--delay', '1000', '--no-stream'], timeout: 60000, pre: () => { writeFileSync('/tmp/batch.txt', 'Batch question 1\nBatch question 2\n'); } },
  
  // Phase 9: Multi-account
  { label: 'list-accounts', cmd: ['node', 'run-skill.js', '--list-accounts'], timeout: 15000 },
  { label: 'account-stats', cmd: ['node', 'run-skill.js', '--account-stats'], timeout: 15000 },
  { label: 'validate-accounts', cmd: ['node', 'run-skill.js', '--validate-accounts'], timeout: 15000 },
];

function runTest(label, cmdArray, timeoutMs) {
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
      const status = killed ? `timeout after ${timeoutMs}ms` : (signal ? `killed by ${signal}` : `exit code ${code}`);
      resolve({ label, cmd: cmdArray.join(' '), output, status, success: !killed && code === 0 });
    });

    child.on('error', (err) => {
      clearTimeout(timer);
      resolve({ label, cmd: cmdArray.join(' '), output: `Spawn error: ${err.message}`, status: 'spawn failed', success: false });
    });
  });
}

async function main() {
  const dateStr = new Date().toISOString();
  let md = `# Doubao API CLI - Comprehensive Test Report\n\nDate: ${dateStr}\n\n`;
  let summary = { total: 0, success: 0, failed: 0, timeout: 0 };

  for (const test of tests) {
    if (test.pre) {
      try { test.pre(); } catch (e) { console.warn('Pre-hook failed:', e.message); }
    }
    
    console.log(`Running: ${test.label} ...`);
    const result = await runTest(test.label, test.cmd, test.timeout || 15000);
    
    summary.total++;
    if (result.success) summary.success++;
    else if (result.status.includes('timeout')) summary.timeout++;
    else summary.failed++;
    
    md += `## ${result.label}\n\n`;
    md += `**Command:** \`\`\`bash\n${result.cmd}\n\`\`\`\n\n`;
    md += `**Status:** ${result.status}\n\n`;
    md += `**Output:**\n\`\`\`\n${result.output || '(no output)'}\n\`\`\`\n\n`;
    md += `**Result:** ${result.success ? '✅ PASS' : (result.status.includes('timeout') ? '⏱️ TIMEOUT' : '❌ FAIL')}\n\n`;
    md += `---\n\n`;
    
    // Write incrementally
    writeFileSync(OUT_FILE, md);
  }

  // Summary
  md += `## Summary\n\n`;
  md += `- **Total:** ${summary.total}\n`;
  md += `- **Passed:** ${summary.success}\n`;
  md += `- **Failed:** ${summary.failed}\n`;
  md += `- **Timeout:** ${summary.timeout}\n\n`;
  
  writeFileSync(OUT_FILE, md);
  
  console.log('\n========================================');
  console.log('Test Complete!');
  console.log('========================================');
  console.log(`Total:   ${summary.total}`);
  console.log(`Passed:  ${summary.success}`);
  console.log(`Failed:  ${summary.failed}`);
  console.log(`Timeout: ${summary.timeout}`);
  console.log(`\nReport: ${OUT_FILE}`);
}

main().catch((err) => {
  console.error('Fatal error:', err);
  process.exit(1);
});
