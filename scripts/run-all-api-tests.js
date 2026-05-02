import { execSync } from 'child_process';
import { writeFileSync, appendFileSync, existsSync, mkdirSync } from 'fs';
import { dirname, join } from 'path';
import { fileURLToPath } from 'url';

const __dirname = dirname(fileURLToPath(import.meta.url));
const root = join(__dirname, '..', 'node_api');
const outDir = join(__dirname, '..', 'docs');
if (!existsSync(outDir)) mkdirSync(outDir, { recursive: true });

const timestamp = new Date().toISOString().replace(/[:.]/g, '-').slice(0, 19);
const outFile = join(outDir, `API_FULL_TEST_RESULT_${timestamp}.md`);

const MSG = '你好，请简单介绍一下自己';
const TIMEOUT_MS = 60000;

function run(name, dir, cmd) {
  const fullDir = join(root, dir);
  console.log(`\n▶ 正在测试: ${name}`);
  
  appendFileSync(outFile, `\n## ${name}\n\n`);
  appendFileSync(outFile, `**命令**: \`cd node_api/${dir} && ${cmd}\`\n\n`);
  appendFileSync(outFile, `**输出**:\n\`\`\`\n`);
  
  try {
    const output = execSync(cmd, {
      cwd: fullDir,
      timeout: TIMEOUT_MS,
      encoding: 'utf-8',
      maxBuffer: 10 * 1024 * 1024,
      env: { ...process.env, FORCE_COLOR: '0' }
    });
    appendFileSync(outFile, output || '[无输出]\n');
    console.log(`  ✅ ${name} 成功`);
  } catch (err) {
    const msg = err.stdout || err.stderr || err.message || '[错误]';
    appendFileSync(outFile, msg + '\n');
    console.log(`  ⚠️  ${name} 出错 (exit=${err.status || '?'})`);
  }
  
  appendFileSync(outFile, '\`\`\`\n\n---\n');
}

writeFileSync(outFile, `# 全量 API 接口实机测试记录\n\n`);
appendFileSync(outFile, `> **生成时间**: ${new Date().toLocaleString()}\n`);
appendFileSync(outFile, `> **测试环境**: macOS Node.js ${process.version}\n\n`);

// === 聊天类 API ===
console.log('\n===== 一、聊天类 AI API =====');
appendFileSync(outFile, `## 一、聊天类 AI API\n\n`);

run('ChatGLM', 'chatglm', `node run-skill.js chat --message "${MSG}" --no-stream`);
run('ChatGPT', 'chatgpt_api', `node run-skill.js chat --message "${MSG}" --no-stream`);
run('Doubao', 'doubao_api', `node run-skill.js chat "${MSG}" --no-stream`);
run('Kimi', 'kimi_api', `node run-skill.js --message "${MSG}" --no-stream`);
run('Gemini', 'gemini_api', `node run-skill.js chat --message "${MSG}" --no-stream`);
run('Baidu ERNIE', 'baidu_api', `node run-skill.js chat --message "${MSG}" --no-stream`);
run('Zhipu', 'zhipu-api', `node run-skill.js chat --message "${MSG}" --no-stream`);
run('DeepSeek', 'deepseek-js-api', `node run-skill.js chat "${MSG}" --no-stream --model deepseek-default`);
run('Volcengine', 'volcengine_api', `node run-skill.js chat --message "${MSG}" --no-stream`);

// === 策略/回测类 API ===
console.log('\n===== 二、策略/回测类 API =====');
appendFileSync(outFile, `\n## 二、策略/回测类 API (帮助命令)\n\n`);

run('BigQuant Strategy', 'bigquant_strategy', 'node run-skill.js --help');
run('JoinQuant Notebook', 'joinquant_notebook', 'node run-skill.js --help');
run('JoinQuant Strategy', 'joinquant_strategy', 'node run-skill.js --help');
run('Ricequant Wizard', 'ricequant-wizard', 'node run-skill.js --help');
run('Ricequant Strategy', 'ricequant_strategy', 'node run-skill.js --help');
run('Guorn Strategy', 'guorn_strategy', 'node run-skill.js --help');
run('THSQuant', 'thsquant_strategy', 'node run-skill.js --help');
run('10jqka Backtest', '10jqka_backtest', 'node run-skill.js --help');
run('Lixinger Screener', 'lixinger-screener', 'node run-skill.js --help');

appendFileSync(outFile, `\n> **测试完成**: ${new Date().toLocaleString()}\n`);
console.log(`\n✅ 测试完成，结果已保存到: ${outFile}\n`);
