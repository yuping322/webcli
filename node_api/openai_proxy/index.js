#!/usr/bin/env node

/**
 * OpenAI 兼容 API 代理服务器 v2.0
 * 工业级多模型网关：支持 ChatGPT、Gemini、Kimi、DeepSeek、Doubao、Volcengine、Zhipu、ChatGLM
 * 基于 model 前缀智能路由，支持 fallback 降级与流式响应
 */

import http from 'http';
import { PORT, API_KEY, PROVIDER_MODELS, MOCK_MODE } from './src/config.js';
import { routeChat, healthCheckAll } from './src/router.js';
import { verifyApiKey } from './src/middleware/auth.js';
import { handlePreflight, setCORSHeaders } from './src/middleware/cors.js';
import { logRequest } from './src/middleware/logger.js';
import { sendError } from './src/middleware/error-handler.js';
import { buildOpenAIMessage, buildOpenAIStreamChunk, buildOpenAIUsage } from './src/utils/transformers.js';
import { writeSSEHeader, sendSSE, sendSSEDone, sendSSEError } from './src/utils/sse.js';

function parseBody(req) {
  return new Promise((resolve, reject) => {
    let body = '';
    req.on('data', chunk => { body += chunk.toString(); });
    req.on('end', () => {
      try { resolve(JSON.parse(body)); }
      catch (e) { reject(e); }
    });
    req.on('error', reject);
  });
}

function sendJSON(res, statusCode, data) {
  setCORSHeaders(res);
  res.writeHead(statusCode, { 'Content-Type': 'application/json' });
  res.end(JSON.stringify(data));
}

async function simulateSSE(res, text, id, model) {
  const chunks = text.split(/(?=[\s\n])|(?<=[\s\n])/).filter(c => c.length > 0);
  for (let i = 0; i < chunks.length; i++) {
    sendSSE(res, buildOpenAIStreamChunk(id, model, chunks[i], null));
    await new Promise(r => setTimeout(r, 15));
  }
  sendSSE(res, buildOpenAIStreamChunk(id, model, '', 'stop'));
  sendSSEDone(res);
}

async function handleChatCompletions(req, res, body) {
  const startTime = Date.now();
  const { messages, model, stream = false } = body;

  if (!messages || !Array.isArray(messages)) {
    return sendError(res, 400, 'messages is required and must be an array');
  }

  const userMessages = messages.filter(m => m.role === 'user');
  const lastMessage = userMessages[userMessages.length - 1];
  if (!lastMessage) {
    return sendError(res, 400, 'No user message found');
  }

  let providerName = null;
  try {
    const routed = await routeChat(model);
    providerName = routed.name;
    const response = await routed.provider.sendChat({ messages, model, stream: false });

    logRequest(req, { provider: providerName, model, status: 200, latency: Date.now() - startTime });

    if (stream) {
      writeSSEHeader(res);
      await simulateSSE(res, response.content || '', response.messageId || 'x', model || response.model || 'unknown');
    } else {
      const usage = buildOpenAIUsage(lastMessage.content, response.content);
      const payload = buildOpenAIMessage(
        response.messageId || 'x',
        model || response.model || 'unknown',
        response.content,
        'stop'
      );
      payload.usage = usage;
      sendJSON(res, 200, payload);
    }
  } catch (error) {
    console.error(`[Chat] ${providerName || 'unknown'} error:`, error.message);
    logRequest(req, { provider: providerName || 'unknown', model, status: 500, latency: Date.now() - startTime });
    if (stream && !res.headersSent) {
      writeSSEHeader(res);
      sendSSEError(res, error);
    } else {
      sendError(res, 500, error.message);
    }
  }
}

async function handleModels(req, res) {
  const allModels = [];
  for (const [provider, models] of Object.entries(PROVIDER_MODELS)) {
    for (const id of models) {
      allModels.push({
        id,
        object: 'model',
        created: Math.floor(Date.now() / 1000),
        owned_by: provider
      });
    }
  }
  sendJSON(res, 200, { object: 'list', data: allModels });
}

async function handleHealth(req, res) {
  const health = await healthCheckAll();
  sendJSON(res, 200, { status: 'ok', providers: health, timestamp: new Date().toISOString() });
}

async function handleRequest(req, res) {
  if (handlePreflight(req, res)) return;

  if (!verifyApiKey(req)) {
    return sendError(res, 401, 'Invalid API key');
  }

  const { method, url } = req;

  try {
    if (url === '/v1/chat/completions' && method === 'POST') {
      const body = await parseBody(req);
      await handleChatCompletions(req, res, body);
    } else if (url === '/v1/models' && method === 'GET') {
      await handleModels(req, res);
    } else if (url === '/health' && method === 'GET') {
      await handleHealth(req, res);
    } else if (url === '/v1' && method === 'GET') {
      sendJSON(res, 200, { object: 'list', data: [{ id: 'openai-compatible', object: 'model', created: Math.floor(Date.now() / 1000), owned_by: 'openai' }] });
    } else {
      sendError(res, 404, 'Not found');
    }
  } catch (error) {
    console.error('[Server] Request error:', error);
    sendError(res, 500, error.message);
  }
}

export async function startServer() {
  console.log('🚀 启动 OpenAI 兼容代理服务器 v2.0...\n');
  console.log('支持 Provider: ChatGPT, Gemini, Kimi, DeepSeek, Doubao, Volcengine, Zhipu, ChatGLM');
  if (MOCK_MODE) console.log('🧪 MOCK 模式: 所有 Provider 使用模拟响应（无需真实认证）\n');
  else console.log('');

  const server = http.createServer(handleRequest);

  return new Promise((resolve, reject) => {
    server.listen(PORT, () => {
      console.log('━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━');
      console.log('✅ 服务器已启动！');
      console.log('━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━');
      console.log(`📡 端口: ${PORT}`);
      console.log(`🔑 API Key: ${API_KEY}`);
      console.log('');
      console.log('端点:');
      console.log(`  POST http://localhost:${PORT}/v1/chat/completions`);
      console.log(`  GET  http://localhost:${PORT}/v1/models`);
      console.log(`  GET  http://localhost:${PORT}/health`);
      console.log('');
      console.log('使用示例:');
      console.log(`  curl http://localhost:${PORT}/v1/chat/completions \\\n    -H "Content-Type: application/json" \\\n    -H "Authorization: Bearer ${API_KEY}" \\\n    -d '{"model":"gpt-4","messages":[{"role":"user","content":"你好"}]}'`);
      console.log('');
      console.log('OpenAI SDK 配置:');
      console.log('  import OpenAI from "openai";');
      console.log('  const openai = new OpenAI({');
      console.log(`    apiKey: "${API_KEY}",`);
      console.log(`    baseURL: "http://localhost:${PORT}/v1"`);
      console.log('  });');
      console.log('');
      console.log('━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━');
      resolve(server);
    });

    server.on('error', (error) => {
      console.error('❌ 服务器错误:', error.message);
      reject(error);
    });

    process.on('SIGINT', () => {
      console.log('\n\n🛑 正在关闭服务器...');
      server.close(() => {
        console.log('✅ 服务器已关闭');
        process.exit(0);
      });
    });
  });
}

if (import.meta.url === `file://${process.argv[1]}`) {
  startServer().catch(error => {
    console.error('❌ 启动失败:', error);
    process.exit(1);
  });
}
