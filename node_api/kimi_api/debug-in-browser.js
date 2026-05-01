import { chromium } from 'playwright';
import path from 'path';

const profilePath = path.join(process.env.HOME, 'Library/Application Support/Google/Chrome/Default');

(async () => {
  const browser = await chromium.launchPersistentContext(profilePath, { headless: true, args: ['--no-sandbox'] });
  const page = browser.pages()[0] || await browser.newPage();

  await page.goto('https://kimi.com/', { waitUntil: 'load', timeout: 30000 });
  await page.waitForTimeout(5000);

  // Call the chat API directly within the browser context
  const result = await page.evaluate(async () => {
    const BASE = 'https://www.kimi.com';
    const API_BASE = 'https://www.kimi.com/apiv2';

    async function getToken() {
      // Device register
      const r1 = await fetch(BASE + '/api/device/register', {
        method: 'POST',
        headers: {
          'content-type': 'application/json',
          'x-msh-platform': 'web',
          'x-msh-device-id': 'test123',
          'x-msh-version': '1.0.0',
          'x-traffic-id': 'test123'
        },
        body: '{}'
      });
      const d = await r1.json();
      return d.access_token;
    }

    const token = await getToken();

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

    // Send chat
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

    const response = await fetch(API_BASE + '/kimi.gateway.chat.v1.ChatService/Chat', {
      method: 'POST',
      headers: {
        'content-type': 'application/connect+json',
        'connect-protocol-version': '1',
        'origin': BASE,
        'x-msh-platform': 'web',
        'x-msh-device-id': 'test123',
        'x-msh-version': '1.0.0',
        'x-traffic-id': 'test123',
        'authorization': 'Bearer ' + token
      },
      body: grpcEncode(body)
    });

    const buf = await response.arrayBuffer();
    const bytes = new Uint8Array(buf);

    let offset = 0;
    const messages = [];
    while (offset + 5 <= bytes.length) {
      const flag = bytes[offset];
      const len = new DataView(bytes.buffer, offset + 1, 4).getUint32(0, false);
      offset += 5;
      const msg = new TextDecoder().decode(bytes.slice(offset, offset + len));
      messages.push({ flag, msg });
      offset += len;
    }

    return { token: token ? token.substring(0, 20) + '...' : null, messages };
  });

  console.log('Token:', result.token);
  console.log('Messages:');
  for (const m of result.messages) {
    console.log(`  [flag=${m.flag}]:`, m.msg);
  }
  console.log('Messages count:', result.messages.length);

  await browser.close();
})();