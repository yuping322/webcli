#!/usr/bin/env node
import { spawn } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import path from 'node:path';
import fs from 'node:fs';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const RUN_SKILL = path.join(__dirname, 'node_api/data_source/joinquant/run-skill.js');

const WORK_DIR = '/Users/yuping/Downloads/git/newwebcli/webcli-final';

console.log('尝试测试 JoinQuant 接口...');
console.log('工作目录:', WORK_DIR);
console.log('脚本路径:', RUN_SKILL);

// 尝试列出方法
console.log('\n1. 列出可用方法...');
const child = spawn('node', [RUN_SKILL, 'list-methods'], { 
  cwd: WORK_DIR,
  stdio: 'pipe'
});

child.stdout.on('data', data => console.log('STDOUT:', data.toString()));
child.stderr.on('data', data => console.error('STDERR:', data.toString()));
child.on('close', code => console.log('Exit code:', code));
