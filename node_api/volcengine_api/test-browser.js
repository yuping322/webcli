#!/usr/bin/env node

import { ensureVolcengineSession } from './request/ensure-session.js';
import { VolcengineBrowserClient } from './browser/volcengine-browser-client.js';

async function main() {
  const message = process.argv.slice(2).join(' ') || '测试排序算法有哪些';

  console.log(`\n=== Volcengine Browser Test ===`);
  console.log(`message: ${message}\n`);

  console.log('ensuring login session...');
  const auth = await ensureVolcengineSession();
  console.log(`logged in as: ${auth.user}\n`);

  const client = new VolcengineBrowserClient({ headless: false });

  try {
    await client.launch();

    const response = await client.sendMessage(message, { waitForResponse: true });

    console.log('\n=== Response ===');
    console.log(response.content);
    console.log('\n=== End ===\n');

    await client.keepAlive();

  } catch (error) {
    console.error('\nerror:', error.message);
    process.exit(1);
  }
}

main();