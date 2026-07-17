import fs from 'node:fs';
import { ensureJoinQuantSession } from '/Users/fengzhi/Downloads/git/webcli/node_api/examples/joinquant_strategy/request/ensure-session.js';
import { JoinQuantStrategyClient } from '/Users/fengzhi/Downloads/git/webcli/node_api/examples/joinquant_strategy/request/joinquant-strategy-client.js';

const DIR = '/Users/fengzhi/Downloads/git/webcli/jqtest/jukuan_mix';

await ensureJoinQuantSession({ headed: false, headless: true });
const client = new JoinQuantStrategyClient();

// Read local code
const localCode = fs.readFileSync(DIR + '/jq_best9f_csi1000_k10.py', 'utf8');
console.log('LOCAL has is_st_stock:', localCode.includes('is_st_stock'));
console.log('LOCAL has getattr(cd[s]', localCode.includes("getattr(cd[s]"));
console.log('LOCAL first 100 chars:', localCode.substring(0, 100));

// Read from JQ
console.log('\nFetching from JQ...');
try {
  const algoId = '8859c7e59f1c667e5ad5d159248d658e';
  const ctx = await client.getStrategyContext(algoId);
  console.log('Context fetched OK. ctx type:', typeof ctx, ctx ? 'exists' : 'null');
  
  // Try to save
  const result = await client.saveStrategy(algoId, 'mix_jq_best9f_csi1000_k10', localCode, ctx);
  console.log('Save result:', JSON.stringify(result).substring(0, 200));
  
  // Read back
  const ctx2 = await client.getStrategyContext(algoId);
  console.log('After save, ctx type:', typeof ctx2, ctx2 ? 'exists' : 'null');
  
} catch(e) {
  console.log('Error:', e.message);
  console.log('Stack:', e.stack?.substring(0, 300));
}
