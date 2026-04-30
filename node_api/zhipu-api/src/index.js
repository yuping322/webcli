#!/usr/bin/env node

import http from 'http';
import dotenv from 'dotenv';
import { fileURLToPath } from 'url';
import { dirname, join } from 'path';

const __dirname = dirname(fileURLToPath(import.meta.url));

dotenv.config({ path: join(__dirname, '..', '.env') });

import { ZhipuClient } from './zhipu-client.js';

const PORT = process.env.PORT || 8001;
const API_KEY = process.env.API_KEY || 'sk-zhipu';

let client = null;

async function initClient() {
    client = new ZhipuClient();
    console.log('✅ Zhipu 客户端已初始化');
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
    const { messages, model, stream = false, temperature, max_tokens, thinking } = body;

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

    const targetModel = model || 'glm-5.1';

    try {
        const response = await client.sendMessage({
            messages,
            model: targetModel,
            stream,
            temperature: temperature ?? 1.0,
            max_tokens: max_tokens ?? 1024,
            thinking: thinking || null
        });

        if (stream) {
            res.writeHead(200, {
                'Content-Type': 'text/event-stream',
                'Cache-Control': 'no-cache',
                'Connection': 'keep-alive',
                'Access-Control-Allow-Origin': '*'
            });

            const chatId = 'chatcmpl-' + Date.now();

            response.body.on('data', (chunk) => {
                const text = chunk.toString();
                const lines = text.split('\n');

                for (const line of lines) {
                    if (!line.startsWith('data: ')) continue;
                    const data = line.slice(6).trim();
                    if (data === '[DONE]') {
                        res.write('data: [DONE]\n\n');
                        return;
                    }
                    try {
                        const json = JSON.parse(data);
                        const delta = json.choices?.[0]?.delta;
                        if (delta?.content) {
                            sendSSE(res, {
                                id: chatId,
                                object: 'chat.completion.chunk',
                                created: Math.floor(Date.now() / 1000),
                                model: targetModel,
                                choices: [{ index: 0, delta: { content: delta.content }, finish_reason: null }]
                            });
                        }
                        if (delta?.reasoning_content) {
                            sendSSE(res, {
                                id: chatId,
                                object: 'chat.completion.chunk',
                                created: Math.floor(Date.now() / 1000),
                                model: targetModel,
                                choices: [{ index: 0, delta: { reasoning_content: delta.reasoning_content }, finish_reason: null }]
                            });
                        }
                    } catch (e) {}
                }
            });

            response.body.on('end', () => { res.end(); });
            response.body.on('error', () => { res.end(); });
        } else {
            sendJSON(res, 200, {
                id: response.id || 'chatcmpl-' + Date.now(),
                object: 'chat.completion',
                created: Math.floor(Date.now() / 1000),
                model: targetModel,
                choices: [{
                    index: 0,
                    message: {
                        role: 'assistant',
                        content: response.content,
                        reasoning_content: response.reasoning_content || undefined
                    },
                    finish_reason: response.finish_reason || 'stop'
                }],
                usage: response.usage || {
                    prompt_tokens: Math.ceil(messages.reduce((acc, m) => acc + (m.content?.length || 0), 0) / 4),
                    completion_tokens: Math.ceil(response.content.length / 4),
                    total_tokens: Math.ceil(messages.reduce((acc, m) => acc + (m.content?.length || 0), 0) / 4 + response.content.length / 4)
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
                owned_by: 'zhipu'
            }))
        });
    } catch (error) {
        sendJSON(res, 200, {
            object: 'list',
            data: [
                { id: 'glm-5.1', object: 'model', created: Math.floor(Date.now() / 1000), owned_by: 'zhipu' },
                { id: 'glm-5', object: 'model', created: Math.floor(Date.now() / 1000), owned_by: 'zhipu' },
                { id: 'glm-4.7', object: 'model', created: Math.floor(Date.now() / 1000), owned_by: 'zhipu' },
                { id: 'glm-5v-turbo', object: 'model', created: Math.floor(Date.now() / 1000), owned_by: 'zhipu' }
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
        sendJSON(res, 200, { status: 'ok', provider: 'zhipu' });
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
                { id: 'zhipu-compatible', object: 'model', created: Math.floor(Date.now() / 1000), owned_by: 'zhipu' }
            ]
        });
    } else {
        sendJSON(res, 404, { error: { message: 'Not found', type: 'invalid_request_error' } });
    }
}

export async function startServer() {
    console.log('\n🚀 Zhipu 兼容代理服务器...\n');

    try {
        await initClient();
    } catch (error) {
        console.error('❌ 初始化失败:', error.message);
        process.exit(1);
    }

    const server = http.createServer(handleRequest);

    server.listen(PORT, () => {
        console.log('\n━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━');
        console.log('✅ Zhipu Proxy 服务器已启动！');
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
        console.log('');
        console.log(`  curl http://localhost:${PORT}/v1/chat/completions \\`);
        console.log(`    -H "Content-Type: application/json" \\`);
        console.log(`    -H "Authorization: Bearer ${API_KEY}" \\`);
        console.log(`    -d '{"model":"glm-5.1","messages":[{"role":"user","content":"你好"}]}'`);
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