#!/usr/bin/env node
import { JoinQuantStrategyClient } from './request/joinquant-strategy-client.js';
import { ensureJoinQuantSession } from './request/ensure-session.js';

async function main() {
  console.log('🔍 Fetching strategy edit page to find frequency options\n');
  
  await ensureJoinQuantSession({ headed: false, headless: true });
  const client = new JoinQuantStrategyClient();
  
  const algorithmId = 'a99ae6e5cfd117b5f931edd2085fea88';
  const url = `/algorithm/index/edit?algorithmId=${algorithmId}`;
  
  console.log(`Fetching: ${url}`);
  const html = await client.request(url, { method: 'GET' });
  
  // Look for frequency-related elements
  console.log('\n🔍 Looking for frequency options in HTML...');
  
  // Look for select elements, options, or any frequency-related text
  const frequencyPatterns = [
    /frequency/i,
    /频率/i,
    /backtest\[frequency\]/i,
    /select.*name/i
  ];
  
  for (const pattern of frequencyPatterns) {
    const matches = html.match(new RegExp(`.{0,200}${pattern.source}.{0,200}`, 'gi'));
    if (matches) {
      console.log(`\nFound matches for pattern '${pattern}':`);
      matches.forEach((match, i) => {
        console.log(`\n[${i + 1}] ${match}`);
      });
    }
  }
  
  // Also save the HTML to a file for debugging
  const debugFile = client.writeArtifact(`strategy-page-${algorithmId}`, html, 'html');
  console.log(`\n💾 Full HTML saved to: ${debugFile}`);
}

main().catch(console.error);