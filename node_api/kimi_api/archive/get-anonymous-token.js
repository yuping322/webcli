import { chromium } from 'playwright';
import path from 'path';
import fs from 'fs';

const profilePath = path.join(process.env.HOME, 'Library/Application Support/Google/Chrome/Default');
const SESSION_FILE = path.join(import.meta.dirname, '../.sessions', 'kimi.json');

(async () => {
  const browser = await chromium.launchPersistentContext(profilePath, { headless: true, args: ['--no-sandbox'] });
  const page = browser.pages()[0] || await browser.newPage();

  await page.goto('https://kimi.com/', { waitUntil: 'load', timeout: 30000 });
  await page.waitForTimeout(5000);

  // Get anonymous token and cookies from the browser context
  const result = await page.evaluate(async () => {
    const anonToken = localStorage.getItem('anonymous_access_token');
    const anonRefresh = localStorage.getItem('anonymous_refresh_token');
    return { anonToken, anonRefresh };
  });

  const cookies = await browser.cookies();

  console.log('Anonymous token found:', !!result.anonToken);
  if (result.anonToken) {
    console.log('Token (first 30):', result.anonToken.substring(0, 30));
  }

  // Save the anonymous token alongside cookies
  const session = {
    cookies,
    timestamp: Date.now(),
    capturedAt: new Date().toISOString(),
    url: 'https://kimi.com/',
    user: 'kimi-user',
    login: { loggedIn: true, mode: 'anonymous' },
    anonymousAccessToken: result.anonToken,
    anonymousRefreshToken: result.anonRefresh
  };

  if (!fs.existsSync(path.dirname(SESSION_FILE))) {
    fs.mkdirSync(path.dirname(SESSION_FILE), { recursive: true });
  }
  fs.writeFileSync(SESSION_FILE, JSON.stringify(session, null, 2));
  console.log('Session saved to', SESSION_FILE);

  // Now test the Chat API using this anonymous token
  const testResult = await page.evaluate(async ({ anonToken }) => {
    const deviceId = Math.random().toString(36).substring(2, 15) + Date.now().toString(36);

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

    const body = { scenario:'SCENARIO_K2D5', tools:[{type:'TOOL_TYPE_SEARCH',search:{}}],
      message:{role:'user',blocks:[{message_id:'',text:{content:'hi 1+1=?'}}],scenario:'SCENARIO_K2D5'},
      options:{thinking:false} };

    const headers = {
      'content-type':'application/connect+json', 'connect-protocol-version':'1',
      'origin':'https://www.kimi.com',
      'x-msh-platform':'web', 'x-msh-device-id':deviceId, 'x-msh-version':'1.0.0', 'x-traffic-id':deviceId,
      'authorization':'Bearer ' + anonToken
    };

    const r = await fetch('https://www.kimi.com/apiv2/kimi.gateway.chat.v1.ChatService/Chat', {
      method:'POST', headers, body: grpcEncode(body)
    });

    if (!r.ok) return { status: r.status, error: await r.text() };
    const buf = await r.arrayBuffer();
    return { status: r.status, messages: grpcDecode(new Uint8Array(buf)) };
  }, { anonToken: result.anonToken });

  console.log('\nChat API test:');
  if (testResult.messages) {
    for (const m of testResult.messages) {
      if (m.error) {
        console.log('  Error:', m.error.details?.[0]?.debug?.reason || m.error.code);
        console.log('  Detail:', m.error.details?.[0]?.debug?.localizedMessage?.message || '');
      } else if (m.text) {
        console.log('  Text:', m.text);
      } else {
        console.log('  Result:', JSON.stringify(m).substring(0, 100));
      }
    }
  } else {
    console.log('  Failed:', JSON.stringify(testResult));
  }

  await browser.close();
})();