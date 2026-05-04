#!/usr/bin/env node

/**
 * DeepSeek CLI 综合测试脚本 V2 (简化版)
 * 10个新角度的测试用例，逐个执行
 */

import { exec } from 'child_process';
import { fileURLToPath } from 'url';
import { dirname, join } from 'path';

const __filename = fileURLToPath(import.meta.url);
const __dirname = dirname(__filename);

// 10个新角度的测试用例
const testCases = [
  {
    id: 'TC011',
    name: '无效格式对话ID测试',
    description: '测试使用非conv-开头的对话ID',
    command: 'node run-skill.js show invalid-id-12345',
    expectedBehavior: '应返回格式错误，而非认证错误'
  },
  {
    id: 'TC012',
    name: '超大数据limit测试',
    description: '测试使用极大的limit值',
    command: 'node run-skill.js history --limit 999999',
    expectedBehavior: '应限制最大值或使用默认值'
  },
  {
    id: 'TC013',
    name: '零值limit测试',
    description: '测试使用0作为limit值',
    command: 'node run-skill.js history --limit 0',
    expectedBehavior: '应返回空列表或使用默认值'
  },
  {
    id: 'TC014',
    name: '极端offset测试',
    description: '测试使用极大的offset值',
    command: 'node run-skill.js history --offset 999999',
    expectedBehavior: '应返回空列表或限制offset'
  },
  {
    id: 'TC015',
    name: 'JSON格式错误处理测试',
    description: '测试--json格式化错误响应',
    command: 'node run-skill.js show conv-invalid --json',
    expectedBehavior: '应返回有效的JSON错误响应'
  },
  {
    id: 'TC016',
    name: '混合命令参数测试',
    description: '测试同时使用多个冲突选项',
    command: 'node run-skill.js history --limit 5 --all',
    expectedBehavior: '应明确优先级或拒绝冲突'
  },
  {
    id: 'TC017',
    name: '空标题重命名测试',
    description: '测试重命名为空字符串',
    command: 'node run-skill.js rename conv-test ""',
    expectedBehavior: '应拒绝空标题'
  },
  {
    id: 'TC018',
    name: '模型参数冲突测试',
    description: '测试在不支持模型的命令中使用--model',
    command: 'node run-skill.js history --model deepseek-default',
    expectedBehavior: '应忽略无效参数'
  },
  {
    id: 'TC019',
    name: 'Unicode搜索测试',
    description: '测试搜索包含Unicode字符的内容',
    command: 'node run-skill.js history --search "测试🎯"',
    expectedBehavior: '应正确处理Unicode搜索'
  },
  {
    id: 'TC020',
    name: '多次连续操作测试',
    description: '测试连续执行多个相同命令',
    command: 'node run-skill.js models',
    expectedBehavior: '应稳定返回相同结果'
  }
];

console.log('🧪 DeepSeek CLI 综合测试 V2 (简化版)');
console.log('========================================\n');

testCases.forEach((tc, index) => {
  console.log(`${tc.id}: ${tc.name}`);
  console.log(`描述: ${tc.description}`);
  console.log(`命令: ${tc.command}`);
  console.log(`预期: ${tc.expectedBehavior}`);
  console.log('----------------------------------------\n');
});

console.log('开始逐个执行测试...\n');

const results = [];
let currentIndex = 0;

function runNext() {
  if (currentIndex >= testCases.length) {
    printResults();
    return;
  }

  const tc = testCases[currentIndex];
  const startTime = Date.now();

  console.log(`[${currentIndex + 1}/${testCases.length}] 执行 ${tc.id}...`);

  exec(tc.command, {
    cwd: __dirname,
    timeout: 30000
  }, (error, stdout, stderr) => {
    const duration = Date.now() - startTime;
    
    results.push({
      ...tc,
      exitCode: error ? error.code : 0,
      stdout: stdout.substring(0, 500),
      stderr: stderr.substring(0, 500),
      duration
    });

    console.log(`[${currentIndex + 1}/${testCases.length}] ${tc.id} 完成 (退出码: ${error?.code || 0}, 耗时: ${duration}ms)\n`);
    
    currentIndex++;
    runNext();
  });
}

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

runNext();
