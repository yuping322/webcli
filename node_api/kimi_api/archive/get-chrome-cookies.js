import { chromium } from 'playwright';
import path from 'path';
import fs from 'fs';

const profilePath = path.join(process.env.HOME, 'Library/Application Support/Google/Chrome/Default');

(async () => {
  const browser = await chromium.launchPersistentContext(profilePath, { headless: false, args: ['--no-sandbox'] });
  const page = browser.pages()[0] || await browser.newPage();

  await page.goto('https://kimi.com/', { waitUntil: 'load', timeout: 30000 });
  await page.waitForTimeout(3000);

  // Get fresh cookies from the profile
  const cookies = await browser.cookies();

  const cookieHeader = cookies.map(c => c.name + '=' + c.value).join('; ');
  const deviceId = Math.random().toString(36).substring(2, 15) + Date.now();

  const base = {
    'content-type':'application/json', 'origin':'https://www.kimi.com', 'referer':'https://www.kimi.com/',
    'user-agent':'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 Chrome/136.0.0.0 Safari/537.36',
    'x-msh-platform':'web', 'x-msh-device-id':deviceId, 'x-msh-version':'1.0.0', 'x-traffic-id':deviceId,
    'cookie': cookieHeader
  };

  function grpcEncode(obj) {
    const json = JSON.stringify(obj);
    const data = new TextEncoder().encode(json);
    const len = new Uint8Array(4);
    new DataView(len.buffer).setUint32(0, data.length, false);
    const combined = new Uint8Array(5 + data.length);
    combined[0] = 0x00; combined.set(len, 1); combined.set(data, 5);
    return combined;
  }
  function grpcDecode(bytes) {
    let off = 0; const msgs = [];
    while (off + 5 <= bytes.length) {
      const len = new DataView(bytes.buffer, off + 1, 4).getUint32(0, false);
      off += 5;
      try { msgs.push(JSON.parse(new TextDecoder().decode(bytes.slice(off, off + len)))); } catch {}
      off += len;
    }
    return msgs;
  }

  // Register device + get token
  let r = await fetch('https://www.kimi.com/api/device/register', { method:'POST', headers:base, body:'{}' });
  const reg = await r.json();
  const token = reg.access_token;
  console.log('Token:', token ? token.substring(0,30)+'...' : 'NONE');

  // Save these fresh cookies
  const session = {
    cookies,
    timestamp: Date.now(),
    capturedAt: new Date().toISOString(),
    url: 'https://kimi.com/',
    user: 'chrome-profile',
    login: { loggedIn: true, mode: 'chrome-profile' }
  };
  const sessionRoot = path.join(import.meta.dirname, '../.sessions');
  if (!fs.existsSync(sessionRoot)) fs.mkdirSync(sessionRoot, { recursive: true });
  fs.writeFileSync(path.join(sessionRoot, 'kimi.json'), JSON.stringify(session, null, 2));
  console.log('Cookies saved!');

  // Try Chat with fresh cookies + token
  const chatHeaders = {
    ...base, 'content-type':'application/connect+json', 'connect-protocol-version':'1',
    'authorization':'Bearer '+token
  };
  const chatBody = { scenario:'SCENARIO_K2D5', tools:[{type:'TOOL_TYPE_SEARCH',search:{}}],
    message:{role:'user',blocks:[{message_id:'',text:{content:'hello, 1+1=?'}}],scenario:'SCENARIO_K2D5'},
    options:{thinking:false} };

  r = await fetch('https://www.kimi.com/apiv2/kimi.gateway.chat.v1.ChatService/Chat', {
    method:'POST', headers:chatHeaders, body:grpcEncode(chatBody)
  });

  if (r.ok) {
    const buf = await r.arrayBuffer();
    const msgs = grpcDecode(new Uint8Array(buf));
    console.log('\nChat results:');
    for (const m of msgs) {
      if (m.error) console.log('ERROR:', JSON.stringify(m.error));
      else console.log('MSG:', JSON.stringify(m).substring(0, 200));
    }
  } else {
    console.log('Chat error:', await r.text());
  }

  await browser.close();
})();