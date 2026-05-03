#!/usr/bin/env node
import { spawn } from 'child_process';
import { writeFileSync, appendFileSync, mkdirSync } from 'fs';
import { dirname, join } from 'path';
import { fileURLToPath } from 'url';

const __dirname = dirname(fileURLToPath(import.meta.url));
const ROOT = join(__dirname, '..');
const TIMESTAMP = new Date().toISOString().slice(0,19).replace(/[:T]/g,'-');
const DOC = join(ROOT, 'docs', `API_FULL_TEST_RESULT_${TIMESTAMP}.md`);
mkdirSync(join(ROOT,'docs'), { recursive: true });

writeFileSync(DOC, `# 全量 API 接口实机测试记录\n> 测试时间: ${new Date().toLocaleString()}\n\n`);

const tests = [
  { name:'DeepSeek', dir:'node_api/deepseek-js-api', cmd:['node','run-skill.js','chat','hello'], timeout:60 },
  { name:'Doubao', dir:'node_api/doubao_api', cmd:['node','run-skill.js','chat','hello'], timeout:60 },
  { name:'ChatGLM', dir:'node_api/chatglm', cmd:['node','run-skill.js','chat','--message','hello'], timeout:180 },
  { name:'Baidu ERNIE', dir:'node_api/baidu_api', cmd:['node','run-skill.js','chat','--message','hello'], timeout:180 },
  { name:'Zhipu', dir:'node_api/zhipu-api', cmd:['node','run-skill.js','chat','--message','hello'], timeout:180 },
  { name:'ChatGPT', dir:'node_api/chatgpt_api', cmd:['node','run-skill.js','chat','--message','hello'], timeout:180 },
  { name:'Kimi', dir:'node_api/kimi_api', cmd:['node','run-skill.js','chat','--message','hello'], timeout:180 },
  { name:'Gemini', dir:'node_api/gemini_api', cmd:['node','run-skill.js','chat','--message','hello'], timeout:180 },
  { name:'Volcengine', dir:'node_api/volcengine_api', cmd:['node','run-skill.js','chat','--message','hello'], timeout:180 },
  { name:'BigQuant Data', dir:'data_source/bigquant', cmd:['node','run-skill.js'], timeout:60 },
  { name:'JoinQuant Data', dir:'data_source/joinquant', cmd:['node','run-skill.js'], timeout:60 },
  { name:'BigQuant Strategy', dir:'node_api/bigquant_strategy', cmd:['node','run-skill.js'], timeout:60 },
  { name:'JoinQuant Strategy', dir:'node_api/joinquant_strategy', cmd:['node','run-skill.js'], timeout:60 },
  { name:'JoinQuant Notebook', dir:'node_api/joinquant_notebook', cmd:['node','run-skill.js'], timeout:60 },
  { name:'RiceQuant Strategy', dir:'node_api/ricequant_strategy', cmd:['node','run-skill.js'], timeout:60 },
  { name:'RiceQuant Wizard', dir:'node_api/ricequant-wizard', cmd:['node','run-skill.js'], timeout:60 },
  { name:'Guorn Strategy', dir:'node_api/guorn_strategy', cmd:['node','run-skill.js'], timeout:60 },
  { name:'THSQuant Strategy', dir:'node_api/thsquant_strategy', cmd:['node','run-skill.js'], timeout:60 },
  { name:'10jqka Backtest', dir:'node_api/10jqka_backtest', cmd:['node','run-skill.js'], timeout:60 },
  { name:'Lixinger Screener', dir:'node_api/lixinger-screener', cmd:['node','run-skill.js'], timeout:60 },
];

async function runTest(t) {
  return new Promise((resolve) => {
    const cwd = join(ROOT, t.dir);
    console.log(`[${t.name}] 开始...`);
    const child = spawn(t.cmd[0], t.cmd.slice(1), { cwd, stdio: 'pipe' });
    let out = '';
    child.stdout.on('data', d => out += d);
    child.stderr.on('data', d => out += d);
    const timer = setTimeout(() => { child.kill('SIGTERM'); setTimeout(() => child.kill('SIGKILL'), 3000); }, t.timeout * 1000);
    child.on('close', (code) => {
      clearTimeout(timer);
      const lines = out.trim().split('\n').slice(-60);
      appendFileSync(DOC, `\n## ${t.name}\n命令: \`${t.cmd.join(' ')}\`\n目录: \`${t.dir}\`\n\n\`\`\`\n${lines.join('\n')}\n${code === null && !child.killed ? '[超时]' : ''}\`\`\`\n\n---\n`);
      console.log(`[${t.name}] 完成${code === null ? ' (超时)' : ''}`);
      resolve();
    });
  });
}

(async () => {
  for (const t of tests) await runTest(t);
  appendFileSync(DOC, `\n> 测试完成时间: ${new Date().toLocaleString()}\n`);
  console.log(`\n✅ 全部完成！结果: ${DOC}`);
})();
