#!/usr/bin/env node

/**
 * DeepSeek OpenAI 兼容服务器
 * 基于 openai_proxy 架构，提供 OpenAI 兼容的 HTTP API
 */

import http from 'http';
import dotenv from 'dotenv';
import { fileURLToPath } from 'url';
import { dirname, join } from 'path';

const __dirname = dirname(fileURLToPath(import.meta.url));

dotenv.config({ path: join(__dirname, '..', '..', 'common_auth', '.env') });

import { ensureAuth } from '../../common_auth/auto-login.js';
import { DeepSeekClient } from '../src/deepseek-client.js';

const PORT = process.env.DEEPSEEK_PORT || process.env.PORT || 8000;
const API_KEY = process.env.DEEPSEEK_API_KEY || process.env.API_KEY || 'sk-deepseek';

let client = null;
let userAgent = null;

async function initClient() {
  const auth = await ensureAuth('deepseek');
  client = new DeepSeekClient({
    cookies: auth.cookies,
    token: auth.token,
    userAgent: auth.userAgent
  });
  userAgent = auth.userAgent;
  console.log('✅ DeepSeek 认证成功');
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
  const { messages, model, stream = false, temperature, max_tokens } = body;

  if (!messages || !Array.isArray(messages)) {
    return sendJSON(res, 400, {
      error: { message: 'messages is required and must be an array', type: 'invalid_request_error' }
    });
  }

  const userMessages = messages.filter(m => m.role === 'user');
  const lastMessage = userMessages[userMessages.length - 1];

  if (!lastMessage) {
    return sendJSON(res, 400, {
      error: { message: 'No user message found', type: 'invalid_request_error' }
    });
  }

  const thinking = model && model.includes('reasoner') || false;
  const search = model && model.includes('search') || false;
  const targetModel = model || 'deepseek-default';

  try {
    const response = await client.sendMessage({
      message: lastMessage.content,
      model: targetModel,
      thinking,
      search,
      stream
    });

    if (stream) {
      res.writeHead(200, {
        'Content-Type': 'text/event-stream',
        'Cache-Control': 'no-cache',
        'Connection': 'keep-alive',
        'Access-Control-Allow-Origin': '*'
      });

      const chatId = 'chatcmpl-' + Date.now();

      response.data.on('data', (chunk) => {
        const lines = chunk.toString().split('\n');
        lines.forEach((line) => {
          if (line.indexOf('data: ') !== 0) return;
          const data = line.slice(6).trim();
          if (data === '[DONE]') {
            res.write('data: [DONE]\n\n');
            return;
          }
          try {
            const obj = JSON.parse(data);
            const content = obj.v || '';
            if (content) {
              sendSSE(res, {
                id: chatId,
                object: 'chat.completion.chunk',
                created: Math.floor(Date.now() / 1000),
                model: targetModel,
                choices: [{ index: 0, delta: { content }, finish_reason: null }]
              });
            }
          } catch (e) {}
        });
      });

      response.data.on('end', () => {
        sendSSE(res, {
          id: chatId,
          object: 'chat.completion.chunk',
          created: Math.floor(Date.now() / 1000),
          model: targetModel,
          choices: [{ index: 0, delta: {}, finish_reason: 'stop' }]
        });
        res.end();
      });
      response.data.on('error', () => { res.end(); });
    } else {
      sendJSON(res, 200, {
        id: 'chatcmpl-' + Date.now(),
        object: 'chat.completion',
        created: Math.floor(Date.now() / 1000),
        model: targetModel,
        choices: [{
          index: 0,
          message: {
            role: 'assistant',
            content: response.content,
            reasoning_content: response.thinkingContent || undefined
          },
          finish_reason: 'stop'
        }],
        usage: {
          prompt_tokens: Math.ceil(lastMessage.content.length / 4),
          completion_tokens: Math.ceil(response.content.length / 4),
          total_tokens: Math.ceil((lastMessage.content.length + response.content.length) / 4)
        }
      });
    }
  } catch (error) {
    console.error('[Chat] Error:', error);
    sendJSON(res, 500, { error: { message: error.message, type: 'server_error' } });
  }
}

async function handleModels(req, res) {
  try {
    const models = await client.getModels();
    sendJSON(res, 200, {
      object: 'list',
      data: models.map(m => ({
        id: m.slug,
        object: 'model',
        created: Math.floor(Date.now() / 1000),
        owned_by: 'deepseek'
      }))
    });
  } catch (error) {
    sendJSON(res, 200, {
      object: 'list',
      data: [
        { id: 'deepseek-default', object: 'model', created: Math.floor(Date.now() / 1000), owned_by: 'deepseek' },
        { id: 'deepseek-reasoner', object: 'model', created: Math.floor(Date.now() / 1000), owned_by: 'deepseek' },
        { id: 'deepseek-search', object: 'model', created: Math.floor(Date.now() / 1000), owned_by: 'deepseek' }
      ]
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
    sendJSON(res, 200, { status: 'ok', provider: 'deepseek' });
  } else if (url === '/v1' && method === 'GET') {
    sendJSON(res, 200, {
      object: 'list',
      data: [
        { id: 'deepseek-compatible', object: 'model', created: Math.floor(Date.now() / 1000), owned_by: 'deepseek' }
      ]
    });
  } else {
    sendJSON(res, 404, { error: { message: 'Not found', type: 'invalid_request_error' } });
  }
}

export async function startServer(portOverride) {
  const port = portOverride || PORT;

  console.log('\n🚀 启动 DeepSeek OpenAI 兼容服务器...\n');

  try {
    await initClient();
  } catch (error) {
    console.error('❌ 认证失败:', error.message);
    console.log('💡 请先确保已登录: node run-skill.js login\n');
    process.exit(1);
  }

  const server = http.createServer(handleRequest);

  server.listen(port, () => {
    console.log('\n━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━');
    console.log('✅ DeepSeek OpenAI 兼容服务器已启动！');
    console.log('━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━');
    console.log(`📡 端口: ${port}`);
    console.log(`🔑 API Key: ${API_KEY}`);
    console.log(`🤖 Provider: DeepSeek`);
    console.log('');
    console.log('端点:');
    console.log(`  POST http://localhost:${port}/v1/chat/completions`);
    console.log(`  GET  http://localhost:${port}/v1/models`);
    console.log(`  GET  http://localhost:${port}/health`);
    console.log('');
    console.log('使用示例:');
    console.log('');
    console.log('  curl http://localhost:' + port + '/v1/chat/completions \\');
    console.log('    -H "Content-Type: application/json" \\');
    console.log('    -H "Authorization: Bearer ' + API_KEY + '" \\');
    console.log('    -d \'{"model":"deepseek-reasoner","messages":[{"role":"user","content":"hello"}]}\'');
    console.log('');
    console.log('OpenAI SDK 配置:');
    console.log('');
    console.log('  import OpenAI from "openai";');
    console.log('  ');
    console.log('  const openai = new OpenAI({');
    console.log(`    apiKey: "${API_KEY}",`);
    console.log(`    baseURL: "http://localhost:${port}/v1"`);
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

  return server;
}

const thisFile = new URL(import.meta.url).pathname;
const isMainModule = process.argv[1] && thisFile.endsWith(process.argv[1]);
if (isMainModule) {
  startServer().catch(error => {
    console.error('❌ 启动失败:', error);
    process.exit(1);
  });
}
