import http from 'http';

process.env.OPENAI_PROXY_MOCK = 'true';
process.env.OPENAI_PROXY_PORT = '3999';

const PORT = 3999;
const API_KEY = process.env.OPENAI_PROXY_API_KEY || 'sk-proxy';
const BASE = `http://localhost:${PORT}`;

let passCount = 0;
let failCount = 0;
let serverInstance = null;

function req(method, path, body = null, headers = {}) {
  return new Promise((resolve, reject) => {
    const opts = {
      hostname: 'localhost',
      port: PORT,
      path,
      method,
      headers: {
        'Content-Type': 'application/json',
        'Authorization': `Bearer ${API_KEY}`,
        ...headers
      }
    };
    const r = http.request(opts, (res) => {
      let data = '';
      res.on('data', chunk => { data += chunk; });
      res.on('end', () => {
        try { resolve({ status: res.statusCode, data: JSON.parse(data), raw: data }); }
        catch { resolve({ status: res.statusCode, data: data, raw: data }); }
      });
    });
    r.on('error', reject);
    if (body) r.write(JSON.stringify(body));
    r.end();
  });
}

function assert(cond, msg) {
  if (cond) { console.log(`  ✅ PASS: ${msg}`); passCount++; }
  else { console.log(`  ❌ FAIL: ${msg}`); failCount++; }
}

async function runTests() {
  console.log('🧪 OpenAI Proxy Mock Tests\n');

  // Test 1: Health endpoint
  console.log('Test 1: GET /health');
  const health = await req('GET', '/health');
  assert(health.status === 200, `status 200 (got ${health.status})`);
  assert(health.data?.status === 'ok', 'status field is "ok"');
  assert(health.data?.providers?.mock?.status === 'ok', 'mock provider is healthy');

  // Test 2: Unauthorized
  console.log('\nTest 2: Unauthorized request');
  const noAuth = await req('GET', '/v1/models', null, { Authorization: 'Bearer wrong-key' });
  assert(noAuth.status === 401, `status 401 (got ${noAuth.status})`);
  assert(noAuth.data?.error?.message?.includes('Invalid API key'), 'error message mentions invalid key');

  // Test 3: CORS preflight
  console.log('\nTest 3: CORS OPTIONS');
  const cors = await req('OPTIONS', '/v1/chat/completions');
  assert(cors.status === 200, `status 200 (got ${cors.status})`);

  // Test 4: Models list
  console.log('\nTest 4: GET /v1/models');
  const models = await req('GET', '/v1/models');
  assert(models.status === 200, `status 200 (got ${models.status})`);
  assert(Array.isArray(models.data?.data), 'data is an array');
  assert(models.data.data.length > 0, 'has at least one model');
  assert(models.data.data.some(m => m.id === 'gpt-4'), 'includes gpt-4');
  assert(models.data.data.some(m => m.id === 'gemini-pro'), 'includes gemini-pro');

  // Test 5: Chat completion non-streaming
  console.log('\nTest 5: POST /v1/chat/completions (non-stream)');
  const chat1 = await req('POST', '/v1/chat/completions', {
    model: 'gpt-4',
    messages: [{ role: 'user', content: 'Hello mock' }]
  });
  assert(chat1.status === 200, `status 200 (got ${chat1.status})`);
  assert(chat1.data?.object === 'chat.completion', 'object is chat.completion');
  assert(typeof chat1.data?.choices?.[0]?.message?.content === 'string', 'has content');
  assert(chat1.data.choices[0].message.content.includes('Mock gpt-4'), 'content includes mock prefix');
  assert(chat1.data?.usage?.total_tokens >= 0, 'has usage tokens');

  // Test 6: Chat completion with deepseek model
  console.log('\nTest 6: Chat with deepseek-chat');
  const chat2 = await req('POST', '/v1/chat/completions', {
    model: 'deepseek-chat',
    messages: [{ role: 'user', content: 'test' }]
  });
  assert(chat2.status === 200, `status 200 (got ${chat2.status})`);
  assert(chat2.data?.choices?.[0]?.message?.content?.includes('Mock deepseek-chat'), 'content includes mock prefix for deepseek');

  // Test 7: Missing messages
  console.log('\nTest 7: Missing messages (validation)');
  const invalid = await req('POST', '/v1/chat/completions', { model: 'gpt-4' });
  assert(invalid.status === 400, `status 400 (got ${invalid.status})`);
  assert(invalid.data?.error?.message?.includes('messages'), 'error mentions messages');

  // Test 8: Chat completion streaming (basic check)
  console.log('\nTest 8: POST /v1/chat/completions (stream)');
  const streamRes = await new Promise((resolve, reject) => {
    const opts = {
      hostname: 'localhost', port: PORT, path: '/v1/chat/completions', method: 'POST',
      headers: { 'Content-Type': 'application/json', 'Authorization': `Bearer ${API_KEY}` }
    };
    const r = http.request(opts, (res) => {
      let raw = '';
      res.on('data', chunk => { raw += chunk; });
      res.on('end', () => resolve({ status: res.statusCode, raw }));
    });
    r.on('error', reject);
    r.write(JSON.stringify({ model: 'gpt-4', messages: [{ role: 'user', content: 'stream test' }], stream: true }));
    r.end();
  });
  assert(streamRes.status === 200, `status 200 (got ${streamRes.status})`);
  assert(streamRes.raw.includes('data:'), 'has SSE data lines');
  assert(streamRes.raw.includes('[DONE]'), 'has [DONE] terminator');

  // Test 9: Unknown endpoint
  console.log('\nTest 9: Unknown endpoint');
  const unknown = await req('GET', '/unknown');
  assert(unknown.status === 404, `status 404 (got ${unknown.status})`);

  // Summary
  console.log(`\n━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━`);
  console.log(`Total: ${passCount + failCount} | ✅ ${passCount} | ❌ ${failCount}`);
  console.log(`━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━`);
  process.exit(failCount > 0 ? 1 : 0);
}

async function main() {
  try {
    const { startServer } = await import('./index.js');
    serverInstance = await startServer();
    // Wait for server to be ready
    await new Promise(r => setTimeout(r, 500));
    await runTests();
  } catch (err) {
    console.error('Test runner error:', err);
    process.exitCode = 1;
  } finally {
    if (serverInstance) {
      serverInstance.close(() => {
        console.log('\n🔌 Server closed');
        process.exit(process.exitCode || 0);
      });
    } else {
      process.exit(process.exitCode || 0);
    }
  }
}

main();
