#!/usr/bin/env node

import http from 'http';
import dotenv from 'dotenv';
import { fileURLToPath } from 'url';
import { dirname, join } from 'path';
import { ensureAuth } from '../../common_auth/auto-login.js';
import { VolcengineClient } from '../request/volcengine-client.js';

const __dirname = dirname(fileURLToPath(import.meta.url));
dotenv.config({ path: join(__dirname, '..', '..', 'common_auth', '.env') });

const PORT = process.env.VOLCENGINE_PORT || process.env.PORT || 8020;
const API_KEY = process.env.VOLCENGINE_API_KEY || process.env.API_KEY || 'sk-volcengine';
const USE_MULTI_ACCOUNT = (process.env.VOLCENGINE_USE_MULTI_ACCOUNT || process.env.USE_MULTI_ACCOUNT) === 'true';

let clients = [];
let currentClientIndex = 0;

function getClient() {
  if (clients.length === 0) return null;
  if (USE_MULTI_ACCOUNT && clients.length > 1) {
    const client = clients[currentClientIndex % clients.length];
    currentClientIndex++;
    return client;
  }
  return clients[0];
}

async function initClients() {
  if (USE_MULTI_ACCOUNT) {
    const { MultiAccountManager } = await import('../../chatgpt_api/browser/multi-account-manager.js');
    const manager = new MultiAccountManager('volcengine');
    const accounts = manager.loadAccounts();
    if (accounts.length > 0) {
      for (const account of accounts) {
        if (account.enabled !== false) {
          // Each account re-uses shared auth (session file)
          const client = new VolcengineClient();
          await client.ensureAuthenticated();
          clients.push(client);
        }
      }
    }
  }
  if (clients.length === 0) {
    const client = new VolcengineClient();
    await client.ensureAuthenticated();
    clients.push(client);
  }
  console.log(`initialized ${clients.length} client(s)`);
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
  return authHeader.replace('Bearer ', '') === API_KEY;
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

  const userMessages = messages.filter(m => m.role === 'user');
  const lastMessage = userMessages[userMessages.length - 1];

  if (!lastMessage) {
    return sendJSON(res, 400, {
      error: { message: 'No user message found', type: 'invalid_request_error' }
    });
  }

  const targetModel = model || 'doubao-seed-2-0-pro-260215';

  try {
    const client = getClient();
    if (!client) {
      return sendJSON(res, 500, {
        error: { message: 'No available client', type: 'server_error' }
      });
    }

    const response = await client.sendMessage({
      message: lastMessage.content,
      model: targetModel,
      stream
    });

    if (stream) {
      res.writeHead(200, {
        'Content-Type': 'text/event-stream',
        'Cache-Control': 'no-cache',
        'Connection': 'keep-alive',
        'Access-Control-Allow-Origin': '*'
      });

      if (response && typeof response.on === 'function') {
        response.on('data', (chunk) => {
          const lines = chunk.toString().split('\n');
          for (const line of lines) {
            if (!line.startsWith('data: ')) continue;
            const data = line.slice(6).trim();
            if (data === '[DONE]') {
              res.write('data: [DONE]\n\n');
              return;
            }
            try {
              const obj = JSON.parse(data);
              const content = obj.text || obj.content || obj.message || obj.choices?.[0]?.delta?.content || '';
              if (content) {
                sendSSE(res, {
                  id: 'chatcmpl-' + Date.now(),
                  object: 'chat.completion.chunk',
                  created: Math.floor(Date.now() / 1000),
                  model: targetModel,
                  choices: [{ index: 0, delta: { content }, finish_reason: null }]
                });
              }
            } catch (e) {}
          }
        });
        response.on('end', () => res.end());
        response.on('error', () => res.end());
      } else {
        const chunks = (response.content || '').split(' ').filter(c => c.length > 0);
        for (let i = 0; i < chunks.length; i++) {
          sendSSE(res, {
            id: 'chatcmpl-' + Date.now(),
            object: 'chat.completion.chunk',
            created: Math.floor(Date.now() / 1000),
            model: targetModel,
            choices: [{ index: 0, delta: { content: (i > 0 ? ' ' : '') + chunks[i] }, finish_reason: null }]
          });
          await new Promise(r => setTimeout(r, 30));
        }
        sendSSE(res, {
          id: 'chatcmpl-' + Date.now(),
          object: 'chat.completion.chunk',
          created: Math.floor(Date.now() / 1000),
          model: targetModel,
          choices: [{ index: 0, delta: {}, finish_reason: 'stop' }]
        });
        res.write('data: [DONE]\n\n');
        res.end();
      }
    } else {
      sendJSON(res, 200, {
        id: 'chatcmpl-' + Date.now(),
        object: 'chat.completion',
        created: Math.floor(Date.now() / 1000),
        model: targetModel,
        choices: [{
          index: 0,
          message: { role: 'assistant', content: response.content },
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
    console.error('[Chat] error:', error);
    sendJSON(res, 500, { error: { message: error.message, type: 'server_error' } });
  }
}

async function handleModels(req, res) {
  try {
    const client = getClient();
    const models = client ? await client.getModels() : [];
    sendJSON(res, 200, {
      object: 'list',
      data: models.map(m => ({
        id: m.slug,
        object: 'model',
        created: Math.floor(Date.now() / 1000),
        owned_by: 'volcengine'
      }))
    });
  } catch (error) {
    sendJSON(res, 200, {
      object: 'list',
      data: [
        { id: 'doubao-seed-2-0-pro-260215', object: 'model', created: Math.floor(Date.now() / 1000), owned_by: 'volcengine' },
        { id: 'doubao-1-5-pro-256225', object: 'model', created: Math.floor(Date.now() / 1000), owned_by: 'volcengine' },
        { id: 'doubao-1-5-lite-32k-250115', object: 'model', created: Math.floor(Date.now() / 1000), owned_by: 'volcengine' }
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

  if (url === '/health' && method === 'GET') {
    sendJSON(res, 200, { status: 'ok', provider: 'volcengine', clients: clients.length });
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
  } else if (url === '/v1' && method === 'GET') {
    sendJSON(res, 200, {
      object: 'list',
      data: [
        { id: 'volcengine-compatible', object: 'model', created: Math.floor(Date.now() / 1000), owned_by: 'volcengine' }
      ]
    });
  } else {
    sendJSON(res, 404, { error: { message: 'Not found', type: 'invalid_request_error' } });
  }
}

export async function startServer() {
  console.log('volcengine openai-compatible server starting...\n');

  try {
    await initClients();
  } catch (error) {
    console.error('init failed:', error.message);
    console.log('run: node run-skill.js --login\n');
    process.exit(1);
  }

  const server = http.createServer(handleRequest);

  server.listen(PORT, () => {
    console.log('volcengine server running');
    console.log(`port: ${PORT}`);
    console.log(`api key: ${API_KEY}`);
    console.log(`multi-account: ${USE_MULTI_ACCOUNT} (${clients.length} client(s))`);
    console.log(`\nPOST http://localhost:${PORT}/v1/chat/completions`);
    console.log(`GET  http://localhost:${PORT}/v1/models`);
    console.log(`GET  http://localhost:${PORT}/health`);
    console.log(`\ncurl http://localhost:${PORT}/v1/chat/completions \\`);
    console.log(`  -H "Content-Type: application/json" \\`);
    console.log(`  -H "Authorization: Bearer ${API_KEY}" \\`);
    console.log(`  -d '{"model":"doubao-seed-2-0-pro-260215","messages":[{"role":"user","content":"hello"}]}'`);
  });

  server.on('error', (error) => {
    console.error('server error:', error.message);
    process.exit(1);
  });

  process.on('SIGINT', () => {
    console.log('\nshutting down...');
    server.close(() => {
      console.log('server closed');
      process.exit(0);
    });
  });
}

// Auto-start when run directly
if (import.meta.url === `file://${process.argv[1]}`) {
  startServer().catch(error => {
    console.error('start failed:', error);
    process.exit(1);
  });
}
