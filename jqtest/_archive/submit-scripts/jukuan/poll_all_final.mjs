import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'url';
import { ensureJoinQuantSession } from '../../node_api/examples/joinquant_strategy/request/ensure-session.js';
import { JoinQuantStrategyClient } from '../../node_api/examples/joinquant_strategy/request/joinquant-strategy-client.js';
const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ID_MAP = JSON.parse(fs.readFileSync(path.join(__dirname, '.algorithm_ids.json'), 'utf8'));
const BT_MAP = {
  jukuan_sw6_vp_sector:        '7c3f56e77bb1aad6a01f98cdc5c75103',  // v6 with v6 fix
  jukuan_wq_three_factors:     'cdf23e52a6662eae42c5834c1b1d3de0',
  jukuan_csi1000_lowvol_stable:'ad4b1e593d427e6a47e136850ee4b2b5',
  jukuan_best_v4_12factors:    '0f4adb2ff5346dbbf72b59b184198dd3',  // v6 with v6 fix
  jukuan_month_end_effect:     null,
  jukuan_hs300_orthogonal:     '53e75bcf7e4b9405531c019711f64a2d',
  jukuan_v7_close_amount_neut: 'f5854bdfa7f1964c385ae83e02e4ae30',
  jukuan_b_group_fundamental:  'ddc1541d1ed64f2a9d0ad09b707aad97',
  jukuan_wq6_csi2000_k30:      '6c18334bb48e61d1d721c7204733f767',
  jukuan_mom_lowvol_csi500:    null,
};
const client = new JoinQuantStrategyClient();
await ensureJoinQuantSession({ headed: false, headless: true });
const out = [];
for (const [name, btId] of Object.entries(BT_MAP)) {
  if (!btId) { out.push({ name, skip: true }); continue; }
  try {
    const algo = ID_MAP[name];
    const ctx = await client.getStrategyContext(algo.algorithmId);
    const r = await client.getBacktestResult(btId, ctx);
    const rd = r?.data?.result || {};
    const ov = rd.overallReturn?.value || [];
    const last = ov[ov.length-1] || 0;
    const buyCount = rd.orders?.buy?.value?.length || 0;
    const sellCount = rd.orders?.sell?.value?.length || 0;
    out.push({ name, btId, ovLast: last, buyCount, sellCount });
    console.log(`${name}: ${last.toFixed(2)}%  trades=${buyCount}/${sellCount}`);
  } catch (e) {
    console.log(`${name}: ERROR ${e.message}`);
  }
}
fs.writeFileSync(path.join(__dirname, '.final_poll.json'), JSON.stringify(out, null, 2));
