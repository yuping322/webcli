import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'url';
import {
  createNewStockStrategy,
  launchBrowserWithSession,
} from '../../node_api/joinquant_strategy/utils/browser-session.js';
import { JoinQuantStrategyClient } from '../../node_api/examples/joinquant_strategy/request/joinquant-strategy-client.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ID_MAP_PATH = path.join(__dirname, '.algorithm_ids.json');
const ID_MAP = JSON.parse(fs.readFileSync(ID_MAP_PATH, 'utf8'));

const sleep = (ms) => new Promise(r => setTimeout(r, ms));

const TARGETS = [
  { name: 'jukuan_alpha_zoo_top3_csi1000', file: 'alpha_zoo_top3_csi1000.py' },
  { name: 'jukuan_moneyflow_atr_davol_csi1000', file: 'moneyflow_atr_davol_csi1000.py' },
  { name: 'jukuan_final_alpha_v7_csi500', file: 'final_alpha_v7_csi500.py' },
  { name: 'jukuan_north_smart_money_hs300', file: 'north_smart_money_hs300.py' },
];

const runDir = path.join(__dirname, '.v5_create');
fs.mkdirSync(runDir, { recursive: true });

console.log('Launching browser to create 4 strategies on JQ...');
const { browser, context, page } = await launchBrowserWithSession({ headed: false });

const created = [];
for (let i = 0; i < TARGETS.length; i++) {
  const t = TARGETS[i];
  if (ID_MAP[t.name] && ID_MAP[t.name].algorithmId) {
    console.log(`[${i+1}/4] ${t.name}: ALREADY EXISTS ${ID_MAP[t.name].algorithmId}`);
    created.push({ ...t, ...ID_MAP[t.name] });
    continue;
  }
  const debugPrefix = `create_${String(i+1).padStart(2,'0')}`;
  try {
    const result = await createNewStockStrategy({
      page,
      browserContext: context,
      runDir,
      debugPrefix,
    });
    console.log(`[${i+1}/4] ${t.name}: CREATED ${result.algorithmId}`);
    ID_MAP[t.name] = { algorithmId: result.algorithmId, file: t.file };
    created.push({ ...t, algorithmId: result.algorithmId });
  } catch (e) {
    console.log(`[${i+1}/4] ${t.name}: FAILED ${e.message}`);
    // We need to navigate away before retrying
    await page.goto('https://www.joinquant.com/algorithm/index/list', { waitUntil: 'domcontentloaded' });
    await sleep(2000);
  }
  await sleep(3000); // small delay between creates
}

// Save new IDs
fs.writeFileSync(ID_MAP_PATH, JSON.stringify(ID_MAP, null, 2));
console.log('\nUpdated .algorithm_ids.json');
for (const c of created) {
  console.log(`  ${c.name}: ${c.algorithmId}`);
}

await browser.close();
