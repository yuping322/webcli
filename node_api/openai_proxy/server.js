#!/usr/bin/env node

/**
 * OpenAI 兼容 API 代理服务器
 * 统一入口，支持 ChatGPT 和 Gemini
 * 使用 common_auth 进行统一认证
 */

import http from 'http';
import dotenv from 'dotenv';
import { fileURLToPath } from 'url';
import { dirname, join } from 'path';

const __dirname = dirname(fileURLToPath(import.meta.url));

dotenv.config({ path: join(__dirname, '..', 'common_auth', '.env') });

import { ensureAuth, loadAuth } from '../common_auth/auto-login.js';
import { ChatGPTClient } from '../chatgpt_api/request/chatgpt-client.js';
import { GeminiClient } from '../gemini_api/request/gemini-client.js';

const PORT = process.env.OPENAI_PROXY_PORT || process.env.PORT || 3000;
const API_KEY = process.env.OPENAI_PROXY_API_KEY || process.env.API_KEY || 'sk-proxy';
const PROVIDER = (process.env.OPENAI_PROXY_PROVIDER || process.env.PROVIDER || 'chatgpt').toLowerCase();

let client = null;
let userAgent = null;

async function initClient() {
  if (PROVIDER === 'gemini') {
    const auth = await ensureAuth('gemini');
    client = new GeminiClient({ cookies: auth.cookies });
    console.log('✅ Gemini 认证成功');
  } else {
    const auth = await ensureAuth('chatgpt');
    client = new ChatGPTClient({ 
      cookies: auth.cookies,
      userAgent: auth.userAgent 
    });
    userAgent = auth.userAgent;
    console.log('✅ ChatGPT 认证成功');
  }
}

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

function verifyApiKey(req) {
  const authHeader = req.headers.authorization;
  if (!authHeader) return false;
  const token = authHeader.replace('Bearer ', '');
  return token === API_KEY;
}

function sendJSON(res, statusCode, data) {
  res.writeHead(statusCode, {
    'Content-Type': 'application/json',
    'Access-Control-Allow-Origin': '*',
    'Access-Control-Allow-Methods': 'GET, POST, OPTIONS',
    'Access-Control-Allow-Headers': 'Content-Type, Authorization'
  });
  res.end(JSON.stringify(data));
}

function sendSSE(res, data) {
  res.write(`data: ${JSON.stringify(data)}\n\n`);
}

async function handleChatCompletions(req, res, body) {
  const { messages, model, stream = false } = body;

  if (!messages || !Array.isArray(messages)) {
    return sendJSON(res, 400, {
      error: { message: 'messages is required and must be an array', type: 'invalid_request_error' }
    });
  }

  try {
    const userMessages = messages.filter(m => m.role === 'user');
    const lastMessage = userMessages[userMessages.length - 1];
    
    if (!lastMessage) {
      return sendJSON(res, 400, {
        error: { message: 'No user message found', type: 'invalid_request_error' }
      });
    }

    let targetModel = model;
    if (PROVIDER === 'gemini') {
      targetModel = model?.includes('gemini') ? model : 'gemini-pro';
    } else {
      targetModel = model?.includes('gpt-4') ? 'gpt-4' : 'gpt-3.5-turbo';
    }

    const response = await client.sendMessage({
      message: lastMessage.content,
      model: targetModel
    });

    if (stream) {
      res.writeHead(200, {
        'Content-Type': 'text/event-stream',
        'Cache-Control': 'no-cache',
        'Connection': 'keep-alive',
        'Access-Control-Allow-Origin': '*'
      });

      const chunks = (response.content || '').split(' ').filter(c => c.length > 0);
      
      for (let i = 0; i < chunks.length; i++) {
        sendSSE(res, {
          id: `chatcmpl-${response.messageId || 'x'}`,
          object: 'chat.completion.chunk',
          created: Math.floor(Date.now() / 1000),
          model: model || targetModel,
          choices: [{
            index: 0,
            delta: { content: (i > 0 ? ' ' : '') + chunks[i] },
            finish_reason: null
          }]
        });
        await new Promise(r => setTimeout(r, 50));
      }

      sendSSE(res, {
        id: `chatcmpl-${response.messageId || 'x'}`,
        object: 'chat.completion.chunk',
        created: Math.floor(Date.now() / 1000),
        model: model || targetModel,
        choices: [{ index: 0, delta: {}, finish_reason: 'stop' }]
      });

      res.write('data: [DONE]\n\n');
      res.end();
    } else {
      sendJSON(res, 200, {
        id: `chatcmpl-${response.messageId || 'x'}`,
        object: 'chat.completion',
        created: Math.floor(Date.now() / 1000),
        model: model || targetModel,
        choices: [{
          index: 0,
          message: { role: 'assistant', content: response.content },
          finish_reason: 'stop'
        }],
        usage: {
          prompt_tokens: Math.ceil(lastMessage.content.length / 4),
          completion_tokens: Math.ceil((response.content || '').length / 4),
          total_tokens: Math.ceil((lastMessage.content.length + (response.content || '').length) / 4)
        }
      });
    }
  } catch (error) {
    console.error('Error:', error);
    sendJSON(res, 500, { error: { message: error.message, type: 'server_error' } });
  }
}

async function handleModels(req, res) {
  try {
    const models = await client.getModels();
    sendJSON(res, 200, {
      object: 'list',
      data: models.map(m => ({
        id: m.slug || m.id || m,
        object: 'model',
        created: Math.floor(Date.now() / 1000),
        owned_by: 'openai',
        permission: [],
        root: m.slug || m.id || m,
        parent: null
      }))
    });
  } catch (error) {
    const defaultModels = PROVIDER === 'gemini'
      ? ['gemini-pro', 'gemini-pro-vision']
      : ['gpt-4', 'gpt-3.5-turbo'];
    
    sendJSON(res, 200, {
      object: 'list',
      data: defaultModels.map(id => ({
        id,
        object: 'model',
        created: Math.floor(Date.now() / 1000),
        owned_by: 'openai'
      }))
    });
  }
}

async function handleRequest(req, res) {
  const { method, url } = req;

  if (method === 'OPTIONS') {
    res.writeHead(200, {
      'Access-Control-Allow-Origin': '*',
      'Access-Control-Allow-Methods': 'GET, POST, OPTIONS',
      'Access-Control-Allow-Headers': 'Content-Type, Authorization'
    });
    res.end();
    return;
  }

  if (!verifyApiKey(req)) {
    return sendJSON(res, 401, { error: { message: 'Invalid API key', type: 'invalid_request_error' } });
  }

  if (url === '/v1/chat/completions' && method === 'POST') {
    const body = await parseBody(req);
    await handleChatCompletions(req, res, body);
  } else if (url === '/v1/models' && method === 'GET') {
    await handleModels(req, res);
  } else if (url === '/health' && method === 'GET') {
    sendJSON(res, 200, { status: 'ok', provider: PROVIDER });
  } else if (url === '/v1' && method === 'GET') {
    sendJSON(res, 200, {
      object: 'list',
      data: [
        { id: 'openai-compatible', object: 'model', created: Math.floor(Date.now() / 1000), owned_by: 'openai' }
      ]
    });
  } else {
    sendJSON(res, 404, { error: { message: 'Not found', type: 'invalid_request_error' } });
  }
}

export async function startServer() {
  console.log('🚀 启动 OpenAI 兼容代理服务器...\n');
  console.log(`Provider: ${PROVIDER.toUpperCase()}`);

  try {
    await initClient();
  } catch (error) {
    console.error('❌ 认证失败:', error.message);
    console.log('💡 请先确保已登录: node run-skill.js --login\n');
    process.exit(1);
  }

  const server = http.createServer(handleRequest);

  server.listen(PORT, () => {
    console.log('\n━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━');
    console.log('✅ 服务器已启动！');
    console.log('━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━');
    console.log(`📡 端口: ${PORT}`);
    console.log(`🔑 API Key: ${API_KEY}`);
    console.log(`🤖 Provider: ${PROVIDER.toUpperCase()}`);
    console.log('');
    console.log('端点:');
    console.log(`  POST http://localhost:${PORT}/v1/chat/completions`);
    console.log(`  GET  http://localhost:${PORT}/v1/models`);
    console.log(`  GET  http://localhost:${PORT}/health`);
    console.log('');
    console.log('使用示例:');
    console.log('');
    console.log(`  curl http://localhost:${PORT}/v1/chat/completions \\`);
    console.log(`    -H "Content-Type: application/json" \\`);
    console.log(`    -H "Authorization: Bearer ${API_KEY}" \\`);
    console.log(`    -d '{"model":"gpt-4","messages":[{"role":"user","content":"你好"}]}'`);
    console.log('');
    console.log('OpenAI SDK 配置:');
    console.log('');
    console.log('  import OpenAI from "openai";');
    console.log('  ');
    console.log('  const openai = new OpenAI({');
    console.log(`    apiKey: "${API_KEY}",`);
    console.log(`    baseURL: "http://localhost:${PORT}/v1"`);
    console.log('  });');
    console.log('');
    console.log('━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━');
  });

  server.on('error', (error) => {
    console.error('❌ 服务器错误:', error.message);
    process.exit(1);
  });

  process.on('SIGINT', () => {
    console.log('\n\n🛑 正在关闭服务器...');
    server.close(() => {
      console.log('✅ 服务器已关闭');
      process.exit(0);
    });
  });
}

startServer().catch(error => {
  console.error('❌ 启动失败:', error);
  process.exit(1);
});
