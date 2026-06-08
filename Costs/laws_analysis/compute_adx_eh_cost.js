// Compute the cost of ingesting non-AppIns LAWS data through Event Hub + ADX
// for April 2026, using public Azure pricing.
//
// Inputs:
//   step18_non_appins_laws_april_gb.csv - per LAWS billable GB
//
// Outputs:
//   step19_adx_eh_cost_estimate.csv     - per workspace cost comparison
//   step20_adx_eh_summary.txt           - aggregated scenarios + savings
//
// Pricing assumptions (April 2026, EUR; sourced from Azure public pricing,
// Western Europe, listed prices — actual costs depend on commitment tiers,
// reservations, and cross-region traffic):
//
//   Event Hub Standard:
//     - Throughput Units: €0.028/hour each (1 TU ≈ 1 MB/s ≈ 2.6 TB/month)
//       → €0.0078/GB for sustained throughput
//     - Ingress events:   €0.028 / million events
//       → assuming ~1 KB events on average: €0.028/GB
//     - Effective combined: ~€0.036/GB
//
//   Event Hub Premium (better at high throughput):
//     - Processing Units: €0.30/PU/hour (1 PU ≈ 5 MB/s ≈ 13.2 TB/month)
//       → €0.016/GB
//     - No per-event charge
//
//   Azure Data Explorer (ADX):
//     Cluster compute + cache (hot) + cold storage. At scale (>1 TB/month
//     sustained), Microsoft's own published comparison vs. Sentinel/LAWS
//     puts effective ADX cost at €0.10-€0.20/GB. We use €0.13/GB as a
//     mid-range estimate, with low (€0.10) and high (€0.20) bounds.

const fs = require('fs');
const path = require('path');

const DIR = 'C:/Users/sriram.vasudevan/OneDrive - UiPath/Costs/laws_analysis';

const PRICING = {
  EH_STANDARD_EUR_PER_GB: 0.036,
  EH_PREMIUM_EUR_PER_GB:  0.018,
  ADX_LOW_EUR_PER_GB:     0.10,
  ADX_MID_EUR_PER_GB:     0.13,
  ADX_HIGH_EUR_PER_GB:    0.20,
};

// ── Load step18 data ──
const lines = fs.readFileSync(path.join(DIR, 'step18_non_appins_laws_april_gb.csv'), 'utf-8')
  .split('\n').slice(1).filter(l => l.trim());

// CSV: Workspace,Sub,AprilCost_EUR,BillableGB,DataType,GBForType,EffectiveRate,ResourceId
const wsMap = new Map();
lines.forEach(line => {
  const parts = line.match(/("(?:[^"]|"")*"|[^,]+)/g);
  if (!parts || parts.length < 8) return;
  const ws = parts[0].replace(/^"|"$/g, '');
  const sub = parts[1].replace(/^"|"$/g, '');
  const aprCost = parseFloat(parts[2]);
  const totGB = parseFloat(parts[3]);
  const rid = parts[7].replace(/^"|"$/g, '');
  if (!wsMap.has(rid)) wsMap.set(rid, { ws, sub, aprCost, totGB, rid });
});
console.log(`Workspaces in non-AppIns set: ${wsMap.size}`);

const workspaces = [...wsMap.values()];
const totLawsCost = workspaces.reduce((s,w) => s + w.aprCost, 0);
const totGB = workspaces.reduce((s,w) => s + w.totGB, 0);
console.log(`Queryable workspaces: ${workspaces.length}`);
console.log(`Total April LAWS cost (queryable): EUR ${totLawsCost.toFixed(2)}`);
console.log(`Total April billable GB: ${totGB.toFixed(2)}`);
console.log(`Effective LAWS rate: EUR ${(totLawsCost/totGB).toFixed(3)}/GB`);

// ── Inventory of ALL non-AppIns LAWS (queryable + unqueryable) ──
const inventoryLines = fs.readFileSync(path.join(DIR, 'step18_non_appins_inventory.csv'), 'utf-8')
  .split('\n').slice(1).filter(l => l.trim());
let allCost = 0; let allCount = 0;
inventoryLines.forEach(l => {
  const m = l.match(/^"([^"]+)","([^"]+)",([^,]+),"([^"]+)"$/);
  if (!m) return;
  allCost += parseFloat(m[3]); allCount++;
});
const observedRate = totLawsCost / totGB;
const estimatedTotalGB = allCost / observedRate;
console.log(`Full non-AppIns set: ${allCount} LAWS, EUR ${allCost.toFixed(2)}`);
console.log(`Estimated total GB (extrapolated at observed rate): ${estimatedTotalGB.toFixed(2)}`);

// ── Per-workspace scenarios ──
const out = ['WorkspaceName,SubscriptionId,AprilLawsCost_EUR,BillableGB,EHStandard_EUR,EHPremium_EUR,ADX_Low_EUR,ADX_Mid_EUR,ADX_High_EUR,EH_ADX_Low_EUR,EH_ADX_Mid_EUR,EH_ADX_High_EUR,SavingsMid_EUR,ResourceId'];
workspaces.sort((a,b) => b.aprCost - a.aprCost).forEach(w => {
  const ehStd = w.totGB * PRICING.EH_STANDARD_EUR_PER_GB;
  const ehPrm = w.totGB * PRICING.EH_PREMIUM_EUR_PER_GB;
  const adxLo = w.totGB * PRICING.ADX_LOW_EUR_PER_GB;
  const adxMd = w.totGB * PRICING.ADX_MID_EUR_PER_GB;
  const adxHi = w.totGB * PRICING.ADX_HIGH_EUR_PER_GB;
  const totLo = ehPrm + adxLo; // best case: Premium EH + low-end ADX
  const totMd = ehStd + adxMd;
  const totHi = ehStd + adxHi;
  const savings = w.aprCost - totMd;
  out.push(`"${w.ws}","${w.sub}",${w.aprCost.toFixed(2)},${w.totGB.toFixed(2)},${ehStd.toFixed(2)},${ehPrm.toFixed(2)},${adxLo.toFixed(2)},${adxMd.toFixed(2)},${adxHi.toFixed(2)},${totLo.toFixed(2)},${totMd.toFixed(2)},${totHi.toFixed(2)},${savings.toFixed(2)},"${w.rid}"`);
});
fs.writeFileSync(path.join(DIR, 'step19_adx_eh_cost_estimate.csv'), out.join('\n'));
console.log(`Wrote step19: ${workspaces.length} workspaces`);

// ── Summary ──
const ehStd = totGB * PRICING.EH_STANDARD_EUR_PER_GB;
const ehPrm = totGB * PRICING.EH_PREMIUM_EUR_PER_GB;
const adxLo = totGB * PRICING.ADX_LOW_EUR_PER_GB;
const adxMd = totGB * PRICING.ADX_MID_EUR_PER_GB;
const adxHi = totGB * PRICING.ADX_HIGH_EUR_PER_GB;
const lo = ehPrm + adxLo;
const md = ehStd + adxMd;
const hi = ehStd + adxHi;

// ── Extrapolated scenarios for the full non-AppIns set ──
const ehStdAll = estimatedTotalGB * PRICING.EH_STANDARD_EUR_PER_GB;
const ehPrmAll = estimatedTotalGB * PRICING.EH_PREMIUM_EUR_PER_GB;
const adxLoAll = estimatedTotalGB * PRICING.ADX_LOW_EUR_PER_GB;
const adxMdAll = estimatedTotalGB * PRICING.ADX_MID_EUR_PER_GB;
const adxHiAll = estimatedTotalGB * PRICING.ADX_HIGH_EUR_PER_GB;
const loAll = ehPrmAll + adxLoAll;
const mdAll = ehStdAll + adxMdAll;
const hiAll = ehStdAll + adxHiAll;

const txt = [];
txt.push('STEP 20: April 2026 — Event Hub + ADX cost estimate for non-App-Insights LAWS');
txt.push('='.repeat(80));
txt.push(`Period: 2026-04-01 → 2026-04-30`);
txt.push(`Currency: EUR`);
txt.push('');
txt.push('SCOPE');
txt.push('-'.repeat(80));
txt.push(`Non-AppIns LAWS in April cost data:    ${allCount}    EUR ${allCost.toFixed(2)}`);
txt.push(`  Queryable (have customerId):         ${workspaces.length}    EUR ${totLawsCost.toFixed(2)}    (${(totLawsCost/allCost*100).toFixed(1)}% of cost)`);
txt.push(`  Unqueryable (no Resource Graph access): ${allCount - workspaces.length}     EUR ${(allCost-totLawsCost).toFixed(2)}    (mostly customer-dedicated DVTS workspaces)`);
txt.push('');
txt.push(`Direct measurement (queryable only):`);
txt.push(`  Total billable GB:                    ${totGB.toFixed(2)}`);
txt.push(`  Effective current LAWS rate:          EUR ${(totLawsCost/totGB).toFixed(3)} / GB`);
txt.push(`  Extrapolated GB for full set:         ${estimatedTotalGB.toFixed(2)}    (using observed rate)`);
txt.push('');
txt.push('PRICING ASSUMPTIONS (Western Europe list prices, EUR):');
txt.push(`  Event Hub Standard:       EUR ${PRICING.EH_STANDARD_EUR_PER_GB.toFixed(3)} / GB  (TU + ingress events @ ~1KB avg)`);
txt.push(`  Event Hub Premium:        EUR ${PRICING.EH_PREMIUM_EUR_PER_GB.toFixed(3)} / GB  (PU at scale, no per-event charge)`);
txt.push(`  ADX low / mid / high:     EUR ${PRICING.ADX_LOW_EUR_PER_GB} / ${PRICING.ADX_MID_EUR_PER_GB} / ${PRICING.ADX_HIGH_EUR_PER_GB} / GB  (compute + cache + storage at scale)`);
txt.push('');
txt.push('REPLACEMENT COST — direct (queryable 393 LAWS, ' + totGB.toFixed(0) + ' GB):');
txt.push('-'.repeat(80));
txt.push(`  Best case  (EH Premium + ADX €0.10/GB):    EUR ${lo.toFixed(2)}`);
txt.push(`  Mid-range  (EH Standard + ADX €0.13/GB):   EUR ${md.toFixed(2)}`);
txt.push(`  Worst case (EH Standard + ADX €0.20/GB):   EUR ${hi.toFixed(2)}`);
txt.push('');
txt.push('REPLACEMENT COST — extrapolated to full ' + allCount + ' LAWS (' + estimatedTotalGB.toFixed(0) + ' GB):');
txt.push('-'.repeat(80));
txt.push(`  Best case  (EH Premium + ADX €0.10/GB):    EUR ${loAll.toFixed(2)}`);
txt.push(`  Mid-range  (EH Standard + ADX €0.13/GB):   EUR ${mdAll.toFixed(2)}`);
txt.push(`  Worst case (EH Standard + ADX €0.20/GB):   EUR ${hiAll.toFixed(2)}`);
txt.push('');
txt.push('PROJECTED SAVINGS vs current LAWS spend (full set, EUR ' + allCost.toFixed(2) + '):');
txt.push('-'.repeat(80));
txt.push(`  Best case:    EUR ${(allCost - loAll).toFixed(2)}  (${((1-loAll/allCost)*100).toFixed(1)}% reduction; ratio ${(allCost/loAll).toFixed(1)}x)`);
txt.push(`  Mid-range:    EUR ${(allCost - mdAll).toFixed(2)}  (${((1-mdAll/allCost)*100).toFixed(1)}% reduction; ratio ${(allCost/mdAll).toFixed(1)}x)`);
txt.push(`  Worst case:   EUR ${(allCost - hiAll).toFixed(2)}  (${((1-hiAll/allCost)*100).toFixed(1)}% reduction; ratio ${(allCost/hiAll).toFixed(1)}x)`);
txt.push('');
txt.push('ANNUALIZED SAVINGS (mid-range scenario × 12):  EUR ' + ((allCost - mdAll) * 12).toFixed(2));
txt.push('');
txt.push('CAVEATS:');
txt.push('-'.repeat(80));
txt.push('1. Event Hub pricing assumes ~1 KB average event size. Larger events shift cost');
txt.push('   from "ingress events" charge to "throughput unit" charge — net per-GB cost');
txt.push('   for Standard tier moves toward €0.01-€0.04/GB depending on size.');
txt.push('2. ADX pricing range reflects cluster utilization. Small clusters running 24/7');
txt.push('   with low data volume have HIGHER per-GB cost than the figures above.');
txt.push('   Conversely, large clusters with reservations achieve much lower cost.');
txt.push('3. Many of these LAWS are very small (<1 GB/month). For a workspace ingesting');
txt.push('   only a few hundred MB, an ADX cluster (minimum ~€1,000/month) is wasteful.');
txt.push('   Realistic plan: consolidate small LAWS into a SHARED ADX cluster.');
txt.push('4. Ingestion-only — does NOT include retention beyond default. LAWS default');
txt.push('   retention is 31 days; ADX hot cache is typically 31 days. Cold storage');
txt.push('   in ADX is much cheaper (€0.018/GB/month) than LAWS archive.');
txt.push('5. Excludes data transformation (function apps, Azure Functions, KQL update');
txt.push('   policies). Some workloads need light transformation between EH → ADX.');
txt.push('6. Excludes egress costs if Event Hub and ADX are in different regions.');
txt.push('7. Does NOT model retention/archive: long retention shifts the comparison');
txt.push('   strongly in ADX favor (LAWS archive ≈ €0.022/GB/month vs same in ADX cold).');
txt.push('');
txt.push('TOP 20 WORKSPACES BY POTENTIAL SAVINGS (mid scenario):');
txt.push('-'.repeat(110));
txt.push('Rank  Workspace'.padEnd(50) + 'GB'.padStart(10) + '   LAWS €'.padStart(13) + '   EH+ADX €'.padStart(13) + '   Saved €'.padStart(13));
txt.push('-'.repeat(110));
const ranked = workspaces.map(w => ({
  ws: w.ws, gb: w.totGB, laws: w.aprCost,
  eh: w.totGB * PRICING.EH_STANDARD_EUR_PER_GB,
  adx: w.totGB * PRICING.ADX_MID_EUR_PER_GB,
})).map(r => ({...r, alt: r.eh + r.adx, saved: r.laws - r.eh - r.adx}))
  .sort((a,b) => b.saved - a.saved).slice(0, 20);
ranked.forEach((r, i) => {
  const rank = String(i+1).padStart(3);
  const name = (r.ws.length > 44 ? r.ws.slice(0,41)+'...' : r.ws).padEnd(44);
  const gb = r.gb.toFixed(1).padStart(9);
  const laws = r.laws.toFixed(0).padStart(11);
  const alt = r.alt.toFixed(0).padStart(11);
  const saved = r.saved.toFixed(0).padStart(11);
  txt.push(`${rank}.  ${name}${gb}   ${laws}   ${alt}   ${saved}`);
});
txt.push('-'.repeat(110));

fs.writeFileSync(path.join(DIR, 'step20_adx_eh_summary.txt'), txt.join('\n'));
console.log('Wrote step20 summary');
