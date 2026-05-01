import fs from 'fs';

const SESSION_FILE = new URL('../.sessions/kimi.json', import.meta.url).pathname;
const sessionData = JSON.parse(fs.readFileSync(SESSION_FILE, 'utf8'));
const cookieHeader = sessionData.cookies.map(c => c.name + '=' + c.value).join('; ');

const BASE = 'https://www.kimi.com';
const API_BASE = 'https://www.kimi.com/apiv2';
const deviceId = Math.random().toString(36).substring(2, 15) + Date.now();

const base = {
  'origin':BASE,'referer':BASE+'/',
  'user-agent':'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 Chrome/136.0.0.0 Safari/537.36',
  'x-msh-platform':'web','x-msh-device-id':deviceId,'x-msh-version':'1.0.0','x-traffic-id':deviceId,
  'cookie': cookieHeader
};

function grpcEncode(obj) {
  const json = JSON.stringify(obj);
  const data = new TextEncoder().encode(json);
  const len = new Uint8Array(4);
  new DataView(len.buffer).setUint32(0, data.length, false);
  const combined = new Uint8Array(5 + data.length);
  combined[0] = 0x00;
  combined.set(len, 1);
  combined.set(data, 5);
  return combined;
}

function grpcDecode(bytes) {
  let offset = 0;
  const msgs = [];
  while (offset + 5 <= bytes.length) {
    const flag = bytes[offset];
    const len = new DataView(bytes.buffer, offset + 1, 4).getUint32(0, false);
    offset += 5;
    if (offset + len > bytes.length) break;
    try { msgs.push(JSON.parse(new TextDecoder().decode(bytes.slice(offset, offset + len)))); } catch {}
    offset += len;
  }
  return msgs;
}

// 1. Register device + get token
let r = await fetch(BASE + '/api/device/register', { method:'POST', headers:{...base,'content-type':'application/json'}, body:'{}' });
const regData = await r.json();
const token = regData.access_token;
console.log('Device registered, token:', token ? token.substring(0,30)+'...' : 'NONE');

// 2. List conversations
const listBody = grpcEncode({project_id:'', page_size:5, query:''});
r = await fetch(API_BASE + '/kimi.chat.v1.ChatService/ListChats', {
  method:'POST', headers:{...base,'content-type':'application/connect+json','connect-protocol-version':'1','authorization':'Bearer '+token},
  body: listBody
});
if (r.ok) {
  const buf = await r.arrayBuffer();
  const msgs = grpcDecode(new Uint8Array(buf));
  console.log('ListChats:', JSON.stringify(msgs).substring(0,300));
}

// 3. Send chat message
const chatBody = { scenario:'SCENARIO_K2D5', tools:[{type:'TOOL_TYPE_SEARCH',search:{}}],
  message:{role:'user',blocks:[{message_id:'',text:{content:'hi 1+1=?'}}],scenario:'SCENARIO_K2D5'},
  options:{thinking:false} };

r = await fetch(API_BASE + '/kimi.gateway.chat.v1.ChatService/Chat', {
  method:'POST', headers:{...base,'content-type':'application/connect+json','connect-protocol-version':'1','authorization':'Bearer '+token},
  body: grpcEncode(chatBody)
});
console.log('Chat status:', r.status);
if (r.ok) {
  const buf = await r.arrayBuffer();
  const msgs = grpcDecode(new Uint8Array(buf));
  console.log('Chat messages:', JSON.stringify(msgs).substring(0,500));
} else {
  console.log('Chat error:', await r.text());
}
