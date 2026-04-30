#!/usr/bin/env node
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { JoinQuantStrategyClient } from './request/joinquant-strategy-client.js';
import { ensureJoinQuantSession } from './request/ensure-session.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));

const FREQUENCY_CANDIDATES = [
  '1d',
  'daily', 
  'D',
  'day',
  'minute',
  '1m',
  'min',
  '日线',
  'tick'
];

const BACKTEST_CONFIG = {
  startTime: '2024-01-01',
  endTime: '2024-06-01',
  baseCapital: '100000'
};

async function testFrequency(frequency, client, algorithmId, context, code) {
  console.log(`\nTesting frequency: '${frequency}'`);
  try {
    const buildResult = await client.runBacktest(algorithmId, code, {
      ...BACKTEST_CONFIG,
      frequency
    }, context);
    
    console.log(`✅ SUCCESS! Frequency '${frequency}' works!`);
    console.log(`   Backtest ID: ${buildResult.backtestId}`);
    return true;
  } catch (error) {
    console.log(`❌ FAILED: ${error.message}`);
    return false;
  }
}

async function main() {
  console.log('🔍 Testing JoinQuant frequency values\n');
  
  await ensureJoinQuantSession({ headed: false, headless: true });
  const client = new JoinQuantStrategyClient();
  
  const algorithmId = 'a99ae6e5cfd117b5f931edd2085fea88';
  console.log(`Getting strategy context for: ${algorithmId}`);
  const context = await client.getStrategyContext(algorithmId);
  
  const testStrategyPath = path.join(__dirname, 'test_strategy.py');
  console.log(`Reading test strategy from: ${testStrategyPath}`);
  const code = fs.readFileSync(testStrategyPath, 'utf8');
  
  console.log('\nSaving test strategy...');
  await client.saveStrategy(algorithmId, 'Frequency_Test_Strategy', code, context);
  
  console.log(`\nTrying ${FREQUENCY_CANDIDATES.length} frequency candidates...`);
  
  for (const frequency of FREQUENCY_CANDIDATES) {
    const worked = await testFrequency(frequency, client, algorithmId, context, code);
    if (worked) {
      console.log(`\n🎉 Found working frequency: '${frequency}'`);
      return frequency;
    }
    await new Promise(resolve => setTimeout(resolve, 1000));
  }
  
  console.log('\n❌ None of the frequency candidates worked!');
  return null;
}

main().catch(console.error);