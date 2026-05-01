#!/usr/bin/env node
import { startServer } from '../server/openai-compatible-server.js';

startServer().catch(error => {
  console.error('❌ 启动失败:', error);
  process.exit(1);
});
