#!/usr/bin/env node
/**
 * 全量 API 接口测试 - 一小步模式
 * 每个接口独立日志、清晰进度、自动超时、汇总报告
 * 用法: node scripts/run-tests-step-by-step.js
 */

import { spawn } from 'child_process';
import { writeFileSync, appendFileSync, mkdirSync, readFileSync, existsSync } from 'fs';
import { dirname, join } from 'path';
import { fileURLToPath } from 'url';

const __dirname = dirname(fileURLToPath(import.meta.url));
const ROOT = join(__dirname, '..');
const TIMESTAMP = new Date().toISOString().slice(0,19).replace(/[:T]/g,'-');
const RESULT_DIR = join(ROOT, 'docs', 'api_test_results', TIMESTAMP);
const SUMMARY = join(ROOT, 'docs', `API_TEST_SUMMARY_${TIMESTAMP}.md`);
const PROGRESS = join(RESULT_DIR, '.progress.json');

mkdirSync(RESULT_DIR, { recursive: true });

// 测试列表: [名称, 目录, 命令数组, 超时秒数, 类型]
const TESTS = [
  // === 纯 API 类 (无浏览器, 快速) ===
  { name: 'DeepSeek', dir: 'node_api/deepseek-js-api', cmd: ['node','run-skill.js','chat','hello'], timeout: 60, type: 'api' },
  { name: 'Doubao', dir: 'node_api/doubao_api', cmd: ['node','run-skill.js','chat','hello'], timeout: 60, type: 'api' },

  // === 浏览器类 AI (串行, 每个独占浏览器) ===
  { name: 'ChatGLM', dir: 'node_api/chatglm', cmd: ['node','run-skill.js','chat','--message','hello'], timeout: 180, type: 'browser' },
  { name: 'Baidu ERNIE', dir: 'node_api/baidu_api', cmd: ['node','run-skill.js','chat','--message','hello'], timeout: 180, type: 'browser' },
  { name: 'Zhipu', dir: 'node_api/zhipu-api', cmd: ['node','run-skill.js','chat','--message','hello'], timeout: 180, type: 'browser' },
  { name: 'ChatGPT', dir: 'node_api/chatgpt_api', cmd: ['node','run-skill.js','chat','--message','hello'], timeout: 180, type: 'browser' },
  { name: 'Kimi', dir: 'node_api/kimi_api', cmd: ['node','run-skill.js','chat','--message','hello'], timeout: 180, type: 'browser' },
  { name: 'Gemini', dir: 'node_api/gemini_api', cmd: ['node','run-skill.js','chat','--message','hello'], timeout: 180, type: 'browser' },
  { name: 'Volcengine', dir: 'node_api/volcengine_api', cmd: ['node','run-skill.js','chat','--message','hello'], timeout: 180, type: 'browser' },

  // === 数据接口 ===
  { name: 'BigQuant Data', dir: 'data_source/bigquant', cmd: ['node','run-skill.js'], timeout: 60, type: 'data' },
  { name: 'JoinQuant Data', dir: 'data_source/joinquant', cmd: ['node','run-skill.js'], timeout: 60, type: 'data' },

  // === 策略/回测接口 ===
  { name: 'BigQuant Strategy', dir: 'node_api/bigquant_strategy', cmd: ['node','run-skill.js'], timeout: 60, type: 'strategy' },
  { name: 'JoinQuant Strategy', dir: 'node_api/joinquant_strategy', cmd: ['node','run-skill.js'], timeout: 60, type: 'strategy' },
  { name: 'JoinQuant Notebook', dir: 'node_api/joinquant_notebook', cmd: ['node','run-skill.js'], timeout: 60, type: 'strategy' },
  { name: 'RiceQuant Strategy', dir: 'node_api/ricequant_strategy', cmd: ['node','run-skill.js'], timeout: 60, type: 'strategy' },
  { name: 'RiceQuant Wizard', dir: 'node_api/ricequant-wizard', cmd: ['node','run-skill.js'], timeout: 60, type: 'strategy' },
  { name: 'Guorn Strategy', dir: 'node_api/guorn_strategy', cmd: ['node','run-skill.js'], timeout: 60, type: 'strategy' },
  { name: 'THSQuant Strategy', dir: 'node_api/thsquant_strategy', cmd: ['node','run-skill.js'], timeout: 60, type: 'strategy' },
  { name: '10jqka Backtest', dir: 'node_api/10jqka_backtest', cmd: ['node','run-skill.js'], timeout: 60, type: 'strategy' },
  { name: 'Lixinger Screener', dir: 'node_api/lixinger-screener', cmd: ['node','run-skill.js'], timeout: 60, type: 'strategy' },
];

// 加载或初始化进度
function loadProgress() {
  if (existsSync(PROGRESS)) {
    try { return JSON.parse(readFileSync(PROGRESS, 'utf-8')); } catch {}
  }
  return { current: 0, results: [] };
}

function saveProgress(p) {
  writeFileSync(PROGRESS, JSON.stringify(p, null, 2));
}

// 运行单个测试
function runOne(test, index, total) {
  return new Promise((resolve) => {
    const logFile = join(RESULT_DIR, `${String(index+1).padStart(2,'0')}_${test.name.replace(/\s+/g,'_')}.log`);
    const startTime = Date.now();
    const cwd = join(ROOT, test.dir);

    console.log(`\n[${index+1}/${total}] 🔄 ${test.name} (${test.type}) ...`);

    const child = spawn(test.cmd[0], test.cmd.slice(1), {
      cwd,
      stdio: ['ignore', 'pipe', 'pipe'],
      env: { ...process.env, FORCE_COLOR: '0', CI: '1' }
    });

    let stdout = '';
    let stderr = '';
    child.stdout.on('data', d => { stdout += d; });
    child.stderr.on('data', d => { stderr += d; });

    // 超时处理
    const timer = setTimeout(() => {
      console.log(`  ⏱️ 超时 (${test.timeout}s)，终止进程...`);
      child.kill('SIGTERM');
      setTimeout(() => {
        if (!child.killed) {
          console.log(`  💥 强制 kill...`);
          child.kill('SIGKILL');
        }
      }, 5000);
    }, test.timeout * 1000);

    child.on('error', (err) => {
      clearTimeout(timer);
      const result = {
        name: test.name,
        index: index + 1,
        status: 'ERROR',
        error: err.message,
        duration: (Date.now() - startTime) / 1000,
        logFile: logFile.replace(ROOT + '/', '')
      };
      writeFileSync(logFile, `[ERROR] ${err.message}\n${stdout}\n${stderr}`);
      console.log(`  ❌ 错误: ${err.message}`);
      resolve(result);
    });

    child.on('close', (code, signal) => {
      clearTimeout(timer);
      const duration = ((Date.now() - startTime) / 1000).toFixed(1);
      const output = (stdout + '\n' + stderr).trim();
      const isTimeout = code === null && signal === 'SIGTERM';
      const isKilled = code === null && signal === 'SIGKILL';

      let status = 'PASS';
      if (isTimeout) status = 'TIMEOUT';
      else if (isKilled) status = 'KILLED';
      else if (code !== 0) status = 'FAIL';

      // 检查输出是否包含明显错误
      const hasError = output.includes('错误') || output.includes('Error') || output.includes('失败') || output.includes('❌');
      if (status === 'PASS' && hasError) status = 'WARN';

      const result = {
        name: test.name,
        index: index + 1,
        status,
        code,
        signal,
        duration: parseFloat(duration),
        logFile: logFile.replace(ROOT + '/', ''),
        outputLength: output.length
      };

      // 保存完整日志（最后 100 行）
      const lines = output.split('\n');
      const lastLines = lines.slice(-100).join('\n');
      const header = `[${test.name}] ${status} | 耗时: ${duration}s | 退出码: ${code} | 信号: ${signal}\n${'-'.repeat(60)}\n`;
      writeFileSync(logFile, header + lastLines);

      const icon = status === 'PASS' || status === 'WARN' ? '✅' : '❌';
      console.log(`  ${icon} ${status} (${duration}s)`);
      if (status === 'FAIL' || status === 'TIMEOUT') {
        const lastErr = stderr.split('\n').slice(-3).join('; ') || '无 stderr';
        console.log(`     最后输出: ${lastErr.substring(0, 100)}`);
      }

      resolve(result);
    });
  });
}

// 生成汇总报告
function generateSummary(results) {
  const total = results.length;
  const pass = results.filter(r => r.status === 'PASS').length;
  const warn = results.filter(r => r.status === 'WARN').length;
  const fail = results.filter(r => r.status === 'FAIL').length;
  const timeout = results.filter(r => r.status === 'TIMEOUT').length;
  const killed = results.filter(r => r.status === 'KILLED').length;
  const error = results.filter(r => r.status === 'ERROR').length;

  let md = `# API 接口全量测试汇总报告\n\n`;
  md += `> 测试时间: ${new Date().toLocaleString()}\n\n`;
  md += `## 统计概览\n\n`;
  md += `| 指标 | 数量 |\n|------|------|\n`;
  md += `| 总计 | ${total} |\n`;
  md += `| ✅ 通过 (PASS) | ${pass} |\n`;
  md += `| ⚠️  警告 (WARN) | ${warn} |\n`;
  md += `| ❌ 失败 (FAIL) | ${fail} |\n`;
  md += `| ⏱️ 超时 (TIMEOUT) | ${timeout} |\n`;
  md += `| 💥 强制终止 (KILLED) | ${killed} |\n`;
  md += `| 💔 错误 (ERROR) | ${error} |\n\n`;

  md += `## 详细结果\n\n`;
  md += `| # | 接口名称 | 类型 | 状态 | 耗时 | 日志文件 |\n`;
  md += `|---|----------|------|------|------|----------|\n`;

  for (const r of results) {
    const icon = r.status === 'PASS' ? '✅' : r.status === 'WARN' ? '⚠️' : '❌';
    md += `| ${r.index} | ${r.name} | ${TESTS[r.index-1]?.type || '?'} | ${icon} ${r.status} | ${r.duration}s | [查看](${r.logFile}) |\n`;
  }

  md += `\n## 失败/超时详情\n\n`;
  const bad = results.filter(r => ['FAIL','TIMEOUT','KILLED','ERROR'].includes(r.status));
  if (bad.length === 0) {
    md += `🎉 所有接口均正常运行！\n`;
  } else {
    for (const r of bad) {
      md += `### ${r.name} (${r.status})\n\n`;
      md += `- 耗时: ${r.duration}s\n`;
      md += `- 退出码: ${r.code ?? 'N/A'}\n`;
      md += `- 信号: ${r.signal ?? 'N/A'}\n`;
      md += `- 日志: \`${r.logFile}\`\n\n`;
    }
  }

  md += `\n> 测试完成时间: ${new Date().toLocaleString()}\n`;
  writeFileSync(SUMMARY, md);
  return md;
}

// 主流程
async function main() {
  console.log('🚀 开始全量 API 接口测试 (一小步模式)\n');
  console.log(`📁 日志目录: ${RESULT_DIR.replace(ROOT + '/', '')}`);
  console.log(`📊 汇总报告: ${SUMMARY.replace(ROOT + '/', '')}\n`);

  const progress = loadProgress();
  const results = progress.results || [];

  for (let i = progress.current; i < TESTS.length; i++) {
    const test = TESTS[i];
    const result = await runOne(test, i, TESTS.length);
    results.push(result);
    progress.current = i + 1;
    progress.results = results;
    saveProgress(progress);

    // 浏览器类 API 之间增加 3 秒间隔，避免冲突
    if (test.type === 'browser' && i < TESTS.length - 1) {
      console.log('  ⏳ 等待 3s (浏览器清理)...');
      await new Promise(r => setTimeout(r, 3000));
    }
  }

  console.log('\n📊 生成汇总报告...');
  const md = generateSummary(results);

  // 也输出到 stdout
  console.log('\n' + '='.repeat(60));
  console.log(md.split('\n').slice(0, 30).join('\n'));
  console.log('... (完整报告见上方文件)');
  console.log('='.repeat(60));

  console.log(`\n✅ 全部完成！`);
  console.log(`📊 汇总报告: ${SUMMARY}`);
  console.log(`📁 详细日志: ${RESULT_DIR}`);
}

main().catch(err => {
  console.error('💥 主流程错误:', err);
  process.exit(1);
});
