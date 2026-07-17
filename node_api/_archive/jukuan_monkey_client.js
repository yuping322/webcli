#!/usr/bin/env node
import fs from 'node:fs';
import { ensureJoinQuantSession } from './joinquant_strategy/request/ensure-session.js';
import { JoinQuantStrategyClient } from './joinquant_strategy/request/joinquant-strategy-client.js';

async function main() {
  await ensureJoinQuantSession({ headed: true });
  const client = new JoinQuantStrategyClient();
  
  // Monkey-patch the request method to debug
  const origRequest = client.request.bind(client);
  client.request = async (url, options, retryCount = 0) => {
    const result = await origRequest(url, options, retryCount);
    if (url.includes('build')) {
      console.log('BUILD RAW RESPONSE TYPE:', typeof result);
      console.log('BUILD RAW RESPONSE:', JSON.stringify(result).slice(0, 500));
    }
    return result;
  };
  
  const algorithmId = 'a006b2c3368c6761d02fb651dc6ee19c';
  const context = await client.getStrategyContext(algorithmId);
  console.log('Context:', JSON.stringify(context, null, 2));
  
  const code = 'def initialize(context):\n    run_daily(handle, time="14:50")\ndef handle(context):\n    pass';
  await client.saveStrategy(algorithmId, 'test', code, context);
  
  try {
    const buildResult = await client.runBacktest(algorithmId, code, {
      startTime: '2024-01-01',
      endTime: '2024-02-01',
      baseCapital: '1000000',
      frequency: 'day'
    }, context);
    console.log('BUILD RESULT:', JSON.stringify(buildResult));
  } catch (e) {
    console.log('BUILD ERROR:', e.message);
  }
}

main().catch(e => { console.error(e); process.exit(1); });
