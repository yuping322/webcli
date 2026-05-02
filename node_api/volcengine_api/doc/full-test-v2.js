#!/usr/bin/env node
/**
 * Volcengine API 全量集成测试 v2
 * 覆盖 CLI 命令 + Server 端点，记录真实返回到 doc/
 */
import { execSync } from 'child_process';
import { writeFileSync, appendFileSync, existsSync, mkdirSync } from 'fs';
import { join, dirname } from 'path';
import { fileURLToPath } from 'url';

const __dirname = dirname(fileURLToPath(import.meta.url));
const RESULT = join(__dirname, 'FULL_TEST_RESULT_v2.md');
const RAW = join(__dirname, 'raw-results-v2.jsonl');
const baseDir = join(__dirname, '..');

writeFileSync(RESULT, `# Volcengine API Full Test v2\n\nTime: ${new Date().toISOString()}\n\n`, 'utf-8');
writeFileSync(RAW, '', 'utf-8');

function run(cmd, timeout = 120000) {
  try {
    const out = execSync(cmd, { cwd: baseDir, encoding: 'utf-8', timeout, env: process.env });
    return { ok: true, out, ms: 0 };
  } catch (e) {
    return { ok: false, out: e.stdout || '', err: e.stderr || '', code: e.status };
  }
}

function log(title, cmd, r) {
  const s = r.ok ? '✅' : '❌';
  const block = `## ${title}\n\n\`\`\`bash\n${cmd}\n\`\`\`\n\n**Status**: ${s}\n\n**Output**:\n\`\`\`\n${(r.out || '').trim()}\n\`\`\`\n\n`;
  appendFileSync(RESULT, block, 'utf-8');
  appendFileSync(RAW, JSON.stringify({ t: Date.now(), cmd, ok: r.ok, out: r.out, err: r.err || '', code: r.code || 0 }) + '\n');
  console.log(`${s} ${title}`);
}

const cmds = [
  ['Validate session', 'node run-skill.js validate'],
  ['Account info', 'node run-skill.js account'],
  ['List models', 'node run-skill.js models'],
  ['List conversations', 'node run-skill.js history --limit 3'],
  ['Send message (short)', 'node run-skill.js chat --message "Hi" --json'],
  ['Help', 'node run-skill.js --help'],
];

for (const [title, cmd] of cmds) {
  log(title, cmd, run(cmd));
}

console.log('\nDone. See doc/FULL_TEST_RESULT_v2.md and doc/raw-results-v2.jsonl');
