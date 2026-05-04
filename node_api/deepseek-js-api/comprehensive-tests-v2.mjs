#!/usr/bin/env node

/**
 * DeepSeek CLI 综合测试脚本 V2
 * 10个新角度的测试用例，并发执行以发现各种问题
 */

import { spawn } from 'child_process';
import { fileURLToPath } from 'url';
import { dirname, join } from 'path';

const __filename = fileURLToPath(import.meta.url);
const __dirname = dirname(__filename);
const CLI_PATH = join(__dirname, 'run-skill.js');

// 10个新角度的测试用例
const testCases = [
  {
    id: 'TC011',
    name: '无效格式对话ID测试',
    description: '测试使用非conv-开头的对话ID',
    command: ['show', 'invalid-id-12345'],
    expectedBehavior: '应返回格式错误，而非认证错误'
  },
  {
    id: 'TC012',
    name: '超大数据limit测试',
    description: '测试使用极大的limit值',
    command: ['history', '--limit', '999999'],
    expectedBehavior: '应限制最大值或使用默认值'
  },
  {
    id: 'TC013',
    name: '零值limit测试',
    description: '测试使用0作为limit值',
    command: ['history', '--limit', '0'],
    expectedBehavior: '应返回空列表或使用默认值'
  },
  {
    id: 'TC014',
    name: '极端offset测试',
    description: '测试使用极大的offset值',
    command: ['history', '--offset', '999999'],
    expectedBehavior: '应返回空列表或限制offset'
  },
  {
    id: 'TC015',
    name: 'JSON格式错误处理测试',
    description: '测试--json格式化错误响应',
    command: ['show', 'conv-invalid', '--json'],
    expectedBehavior: '应返回有效的JSON错误响应'
  },
  {
    id: 'TC016',
    name: '混合命令参数测试',
    description: '测试同时使用多个冲突选项',
    command: ['history', '--limit', '5', '--all'],
    expectedBehavior: '应明确优先级或拒绝冲突'
  },
  {
    id: 'TC017',
    name: '空标题重命名测试',
    description: '测试重命名为空字符串',
    command: ['rename', 'conv-test', ''],
    expectedBehavior: '应拒绝空标题'
  },
  {
    id: 'TC018',
    name: '模型参数冲突测试',
    description: '测试在不支持模型的命令中使用--model',
    command: ['history', '--model', 'deepseek-default'],
    expectedBehavior: '应忽略无效参数'
  },
  {
    id: 'TC019',
    name: 'Unicode搜索测试',
    description: '测试搜索包含Unicode字符的内容',
    command: ['history', '--search', '测试🎯'],
    expectedBehavior: '应正确处理Unicode搜索'
  },
  {
    id: 'TC020',
    name: '多次连续操作测试',
    description: '测试连续执行多个相同命令',
    command: ['models'],
    expectedBehavior: '应稳定返回相同结果'
  }
];

console.log('🧪 DeepSeek CLI 综合测试 V2');
console.log('========================================\n');

testCases.forEach((tc, index) => {
  console.log(`${tc.id}: ${tc.name}`);
  console.log(`描述: ${tc.description}`);
  console.log(`命令: node run-skill.js ${tc.command.join(' ')}`);
  console.log(`预期: ${tc.expectedBehavior}`);
  console.log('----------------------------------------\n');
});

console.log('开始并发执行测试...\n');

const results = [];
let completed = 0;

// 并发执行所有测试
testCases.forEach((tc, index) => {
  const startTime = Date.now();
  const child = spawn('node', [CLI_PATH, ...tc.command], {
    cwd: __dirname,
    stdio: ['ignore', 'pipe', 'pipe'],
    timeout: 30000 // 30秒超时
  });

  let stdout = '';
  let stderr = '';

  child.stdout.on('data', (data) => {
    stdout += data.toString();
  });

  child.stderr.on('data', (data) => {
    stderr += data.toString();
  });

  child.on('close', (code) => {
    const duration = Date.now() - startTime;
    results.push({
      ...tc,
      exitCode: code,
      stdout: stdout.substring(0, 500),
      stderr: stderr.substring(0, 500),
      duration
    });

    completed++;
    console.log(`[${completed}/${testCases.length}] ${tc.id} 完成 (退出码: ${code}, 耗时: ${duration}ms)`);

    if (completed === testCases.length) {
      printResults();
    }
  });

  child.on('error', (error) => {
    const duration = Date.now() - startTime;
    results.push({
      ...tc,
      exitCode: -1,
      error: error.message,
      duration
    });

    completed++;
    console.log(`[${completed}/${testCases.length}] ${tc.id} 错误: ${error.message}`);

    if (completed === testCases.length) {
      printResults();
    }
  });
});

function printResults() {
  console.log('\n========================================');
  console.log('测试结果汇总');
  console.log('========================================\n');

  const passed = results.filter(r => r.exitCode === 0);
  const failed = results.filter(r => r.exitCode !== 0);

  console.log(`总计: ${results.length} 个测试`);
  console.log(`通过: ${passed.length}`);
  console.log(`失败: ${failed.length}\n`);

  results.forEach(r => {
    console.log(`${r.id}: ${r.name}`);
    console.log(`退出码: ${r.exitCode}`);
    console.log(`耗时: ${r.duration}ms`);
    if (r.stdout) console.log(`输出: ${r.stdout.substring(0, 100)}...`);
    if (r.stderr) console.log(`错误: ${r.stderr.substring(0, 100)}...`);
    console.log('----------------------------------------\n');
  });

  // 分析问题
  console.log('========================================');
  console.log('问题分析');
  console.log('========================================\n');

  failed.forEach(r => {
    console.log(`⚠️  ${r.id} ${r.name}`);
    console.log(`   预期: ${r.expectedBehavior}`);
    console.log(`   实际: 退出码 ${r.exitCode}`);
    if (r.stderr) console.log(`   错误: ${r.stderr.substring(0, 200)}`);
    console.log();
  });

  console.log('测试完成！');
  process.exit(failed.length > 0 ? 1 : 0);
}
