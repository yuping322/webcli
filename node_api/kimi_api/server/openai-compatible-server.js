#!/usr/bin/env node

import http from 'http';
import { ensureKimiSession } from '../request/ensure-session.js';
import { KimiClient } from '../request/kimi-client.js';

const PORT = process.env.KIMI_PORT || process.env.PORT || 3000;
const API_KEY = process.env.KIMI_API_KEY || process.env.API_KEY || 'sk-kimi-proxy';

let client = null;

async function initClient() {
  const auth = await ensureKimiSession();
  client = new KimiClient({ cookies: auth.cookies });
  console.log('✅ Kimi 认证成功');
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

const MODEL_MAP = {
  'moonshot-v1-8k': 'moonshot-v1-8k',
  'moonshot-v1-32k': 'moonshot-v1-32k',
  'moonshot-v1-128k': 'moonshot-v1-128k',
};

function mapModel(model) {
  return MODEL_MAP[model] || process.env.DEFAULT_MODEL || 'moonshot-v1-8k';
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

    const targetModel = mapModel(model);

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
        owned_by: 'kimi',
        permission: [],
        root: m.slug || m.id || m,
        parent: null
      }))
    });
  } catch (error) {
    const defaultModels = ['moonshot-v1-8k', 'moonshot-v1-32k', 'moonshot-v1-128k'];
    sendJSON(res, 200, {
      object: 'list',
      data: defaultModels.map(id => ({
        id,
        object: 'model',
        created: Math.floor(Date.now() / 1000),
        owned_by: 'kimi'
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
    sendJSON(res, 200, { status: 'ok', provider: 'kimi' });
  } else {
    sendJSON(res, 404, { error: { message: 'Not found', type: 'invalid_request_error' } });
  }
}

async function startServer() {
  console.log('🚀 启动 Kimi OpenAI 兼容服务器...\n');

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
    console.log(`🤖 Provider: KIMI`);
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
    console.log(`    -d '{"model":"moonshot-v1-8k","messages":[{"role":"user","content":"你好"}]}'`);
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
