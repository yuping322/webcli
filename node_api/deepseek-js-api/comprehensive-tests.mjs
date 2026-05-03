#!/usr/bin/env node

/**
 * DeepSeek CLI 综合测试脚本
 * 10个不同角度的测试用例，并发执行以发现各种问题
 */

import { spawn } from 'child_process';
import { fileURLToPath } from 'url';
import { dirname, join } from 'path';

const __filename = fileURLToPath(import.meta.url);
const __dirname = dirname(__filename);
const CLI_PATH = join(__dirname, 'run-skill.js');

// 10个测试用例 - 不同角度
const testCases = [
  {
    id: 'TC001',
    name: '无效对话ID测试',
    description: '测试使用不存在的对话ID',
    command: ['show', 'conv-nonexistent-12345'],
    expectedBehavior: '应返回错误提示，而非崩溃'
  },
  {
    id: 'TC002',
    name: '无效模型名称测试',
    description: '测试使用不存在的模型名称',
    command: ['models', '--model', 'nonexistent-model'],
    expectedBehavior: '应忽略无效参数或返回错误'
  },
  {
    id: 'TC003',
    name: '空消息测试',
    description: '测试发送空消息',
    command: ['chat', ''],
    expectedBehavior: '应拒绝空消息或给出明确提示'
  },
  {
    id: 'TC004',
    name: '超长消息测试',
    description: '测试发送超长消息（10000字符）',
    command: ['chat', 'A'.repeat(10000)],
    expectedBehavior: '应处理长消息或给出长度限制提示'
  },
  {
    id: 'TC005',
    name: '特殊字符测试',
    description: '测试包含特殊字符和Unicode的消息',
    command: ['chat', '测试🚀\n\r\t<script>alert(1)</script>&lt;&gt;"\''],
    expectedBehavior: '应正确处理特殊字符，不注入攻击'
  },
  {
    id: 'TC006',
    name: '负数限制测试',
    description: '测试使用负数的--limit参数',
    command: ['history', '--limit', '-5'],
    expectedBehavior: '应拒绝负数或使用默认值'
  },
  {
    id: 'TC007',
    name: '不存在的文件路径测试',
    description: '测试batch命令使用不存在的文件',
    command: ['batch', '/nonexistent/path/file.txt'],
    expectedBehavior: '应返回文件不存在错误'
  },
  {
    id: 'TC008',
    name: '缺少必需参数测试',
    description: '测试show命令缺少ID参数',
    command: ['show'],
    expectedBehavior: '应提示缺少必需参数'
  },
  {
    id: 'TC009',
    name: '重复参数测试',
    description: '测试重复使用同一参数',
    command: ['history', '--limit', '5', '--limit', '10'],
    expectedBehavior: '应使用最后一个值或拒绝重复'
  },
  {
    id: 'TC010',
    name: '并发历史查询测试',
    description: '测试多次并发查询历史',
    command: ['history', '--limit', '100'],
    expectedBehavior: '应正确处理并发请求，无竞态条件'
  }
];

console.log('🧪 DeepSeek CLI 综合测试');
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
    stdio: ['ignore', 'pipe', 'pipe']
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
      stdout: stdout.substring(0, 500), // 限制输出长度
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
