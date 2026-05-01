import fs from 'fs';

const SESSION_FILE = new URL('../.sessions/kimi.json', import.meta.url).pathname;
const sessionData = JSON.parse(fs.readFileSync(SESSION_FILE, 'utf8'));
const cookieHeader = sessionData.cookies.map(c => `${c.name}=${c.value}`).join('; ');

const BASE = 'https://www.kimi.com';
const API_BASE = 'https://www.kimi.com/apiv2';
const deviceId = Math.random().toString(36).substring(2, 15) + Date.now().toString(36);

const baseHeaders = {
  'content-type': 'application/json',
  'origin': BASE,
  'referer': BASE + '/',
  'user-agent': 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 Chrome/136.0.0.0 Safari/537.36',
  'accept': 'application/json, text/plain, */*',
  'x-msh-platform': 'web',
  'x-msh-device-id': deviceId,
  'x-msh-version': '1.0.0',
  'x-msh-session-id': '',
  'x-language': 'zh-CN',
  'r-timezone': 'Asia/Shanghai',
  'x-traffic-id': deviceId,
  'cookie': cookieHeader
};

// 1. Register device
console.log('=== Step 1: Register device ===');
let r = await fetch(BASE + '/api/device/register', { method: 'POST', headers: baseHeaders, body: '{}' });
console.log('Status:', r.status);
if (r.ok) {
  const respBody = await r.text();
  console.log('Response:', respBody.substring(0, 200));
}

// 2. Get access token
console.log('\n=== Step 2: Get access token ===');
r = await fetch(BASE + '/api/config', { method: 'POST', headers: baseHeaders, body: JSON.stringify({ keys: [] }) });
const configData = await r.json();
console.log('Status:', r.status);
console.log('Config keys:', Object.keys(configData));

const accessToken = configData.access_token;
console.log('Access token:', accessToken ? accessToken.substring(0, 50) + '...' : 'NONE');

// 3. Check user
console.log('\n=== Step 3: Get user info ===');
r = await fetch(BASE + '/api/user', { method: 'GET', headers: baseHeaders });
console.log('Status:', r.status);
if (r.ok) {
  const userData = await r.json();
  console.log('User:', JSON.stringify(userData).substring(0, 200));
}

// 4. Send chat message
console.log('\n=== Step 4: Send chat message ===');
const chatHeaders = { ...baseHeaders, 'content-type': 'application/connect+json', 'connect-protocol-version': '1' };
if (accessToken) chatHeaders['authorization'] = 'Bearer ' + accessToken;

const body = {
  scenario: 'SCENARIO_K2D5',
  tools: [{ type: 'TOOL_TYPE_SEARCH', search: {} }],
  message: {
    role: 'user',
    blocks: [{ message_id: '', text: { content: 'hello, 1+1=?' } }],
    scenario: 'SCENARIO_K2D5'
  },
  options: { thinking: false }
};

console.log('Request headers:', JSON.stringify(chatHeaders, null, 2).substring(0, 500));
r = await fetch(API_BASE + '/kimi.gateway.chat.v1.ChatService/Chat', {
  method: 'POST',
  headers: chatHeaders,
  body: JSON.stringify(body)
});

console.log('\nStatus:', r.status);
console.log('Response headers:', JSON.stringify(Object.fromEntries(r.headers), null, 2));
const text = await r.text();
console.log('Response length:', text.length);
console.log('Response text (first 2000 chars):', text.substring(0, 2000));
