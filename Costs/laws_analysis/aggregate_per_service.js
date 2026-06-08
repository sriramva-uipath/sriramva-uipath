// Aggregate the raw per-LAWS per-service per-table data into final outputs.
// Inputs:
//   step8_april_per_service_table_raw.csv  (WorkspaceName, SubscriptionId, WorkspaceCost_EUR, Service, SourceTable, BilledGB, ResourceId)
//   step5_april_laws_with_appins.csv       (workspace cost data)
// Outputs:
//   step9_april_per_service_table.csv      (Service, SourceTable, GB, Cost_EUR — global aggregate)
//   step10_april_per_service.csv           (Service, GB, Cost_EUR — global per-service totals)
//   step11_april_per_workspace_service_table.csv  (per-workspace, per-service, per-table)
//   step12_april_summary.txt               (top services, top tables)
//
// Cost attribution method:
//   For each LAWS workspace, compute totalGB across all services x tables in April.
//   Effective rate = WorkspaceCost_EUR / totalGB.
//   Per-row cost = BilledGB * effectiveRate.

const fs = require('fs');
const path = require('path');

const DIR = 'C:/Users/sriram.vasudevan/OneDrive - UiPath/Costs/laws_analysis';

// Load raw data
const raw = fs.readFileSync(path.join(DIR, 'step8_april_per_service_table_raw.csv'), 'utf-8')
  .split('\n').slice(1).filter(l => l.trim());

// CSV: "ws","sub",cost,"service","table",gb,"rid"
function parseRow(line) {
  const parts = line.match(/("(?:[^"]|"")*"|[^,]+)/g);
  if (!parts || parts.length < 7) return null;
  return {
    ws: parts[0].replace(/^"|"$/g, ''),
    sub: parts[1].replace(/^"|"$/g, ''),
    wsCost: parseFloat(parts[2]),
    service: parts[3].replace(/^"|"$/g, '').replace(/""/g, '"'),
    table: parts[4].replace(/^"|"$/g, ''),
    gb: parseFloat(parts[5]),
    rid: parts[6].replace(/^"|"$/g, '')
  };
}
const rows = raw.map(parseRow).filter(Boolean);
console.log(`Raw rows: ${rows.length}`);

// Aggregate per workspace totals to compute effective rate
const wsTotals = new Map(); // rid -> { gb, cost, ws }
rows.forEach(r => {
  if (!wsTotals.has(r.rid)) wsTotals.set(r.rid, { gb: 0, cost: r.wsCost, ws: r.ws });
  wsTotals.get(r.rid).gb += r.gb;
});
console.log(`Workspaces with data: ${wsTotals.size}`);

// Compute per-row cost
rows.forEach(r => {
  const tot = wsTotals.get(r.rid);
  r.rate = tot.gb > 0 ? tot.cost / tot.gb : 0;
  r.cost = r.gb * r.rate;
});

// ─── Per-workspace per-service per-table (step11) ───
const lines11 = ['WorkspaceName,SubscriptionId,Service,SourceTable,BilledGB,Cost_EUR,EffectiveRate_EUR_per_GB,ResourceId'];
rows.sort((a, b) => b.cost - a.cost).forEach(r => {
  const svc = r.service.replace(/"/g, '""');
  lines11.push(`"${r.ws}","${r.sub}","${svc}","${r.table}",${r.gb.toFixed(4)},${r.cost.toFixed(4)},${r.rate.toFixed(6)},"${r.rid}"`);
});
fs.writeFileSync(path.join(DIR, 'step11_april_per_workspace_service_table.csv'), lines11.join('\n'));
console.log(`Wrote step11: ${rows.length} rows`);

// ─── Global aggregate per-service per-table (step9) ───
const stMap = new Map(); // key = service|table -> { gb, cost }
rows.forEach(r => {
  const k = `${r.service}\t${r.table}`;
  if (!stMap.has(k)) stMap.set(k, { service: r.service, table: r.table, gb: 0, cost: 0 });
  const v = stMap.get(k);
  v.gb += r.gb;
  v.cost += r.cost;
});
const stArr = [...stMap.values()].sort((a, b) => b.cost - a.cost);
const lines9 = ['Service,SourceTable,BilledGB,Cost_EUR'];
stArr.forEach(v => {
  const svc = v.service.replace(/"/g, '""');
  lines9.push(`"${svc}","${v.table}",${v.gb.toFixed(2)},${v.cost.toFixed(2)}`);
});
fs.writeFileSync(path.join(DIR, 'step9_april_per_service_table.csv'), lines9.join('\n'));
console.log(`Wrote step9: ${stArr.length} service x table rows`);

// ─── Global per-service totals (step10) ───
const sMap = new Map();
rows.forEach(r => {
  if (!sMap.has(r.service)) sMap.set(r.service, { service: r.service, gb: 0, cost: 0, byTable: {} });
  const v = sMap.get(r.service);
  v.gb += r.gb;
  v.cost += r.cost;
  v.byTable[r.table] = (v.byTable[r.table] || 0) + r.cost;
});
const sArr = [...sMap.values()].sort((a, b) => b.cost - a.cost);
const lines10 = ['Service,BilledGB,Cost_EUR'];
sArr.forEach(v => {
  const svc = v.service.replace(/"/g, '""');
  lines10.push(`"${svc}",${v.gb.toFixed(2)},${v.cost.toFixed(2)}`);
});
fs.writeFileSync(path.join(DIR, 'step10_april_per_service.csv'), lines10.join('\n'));
console.log(`Wrote step10: ${sArr.length} services`);

// ─── Per-table totals ───
const tMap = new Map();
rows.forEach(r => {
  if (!tMap.has(r.table)) tMap.set(r.table, { table: r.table, gb: 0, cost: 0 });
  tMap.get(r.table).gb += r.gb;
  tMap.get(r.table).cost += r.cost;
});
const tArr = [...tMap.values()].sort((a, b) => b.cost - a.cost);

// ─── Summary (step12) ───
const totalGB = rows.reduce((s, r) => s + r.gb, 0);
const totalCost = rows.reduce((s, r) => s + r.cost, 0);
const out = [];
out.push('STEP 12: April 2026 — App Insights Per-Service Per-Table Cost Breakdown');
out.push('='.repeat(80));
out.push(`Period: 2026-04-01 → 2026-04-30 (Actual cost, EUR)`);
out.push(`Workspaces analyzed: ${wsTotals.size}`);
out.push(`Total billable GB:   ${totalGB.toFixed(2)}`);
out.push(`Total cost:          EUR ${totalCost.toFixed(2)}`);
out.push(`Unique services:     ${sArr.length}`);
out.push('');
out.push('TOP 30 SERVICES (cloud_RoleName) by April cost:');
out.push('-'.repeat(110));
out.push('Rank  Service'.padEnd(60) + 'BilledGB'.padStart(14) + 'Cost (EUR)'.padStart(15) + '  Top tables (cost share)');
out.push('-'.repeat(110));
sArr.slice(0, 30).forEach((v, i) => {
  const rank = String(i + 1).padStart(3);
  const name = (v.service.length > 50 ? v.service.slice(0, 47) + '...' : (v.service || '<empty>')).padEnd(54);
  const gb = v.gb.toFixed(2).padStart(12);
  const cost = ('EUR ' + v.cost.toFixed(2)).padStart(15);
  const tops = Object.entries(v.byTable).sort((a,b) => b[1]-a[1]).slice(0, 3)
    .map(([t, c]) => `${t.replace('App','')}: ${(c/v.cost*100).toFixed(0)}%`).join(', ');
  out.push(`${rank}.  ${name}${gb}  ${cost}  ${tops}`);
});
out.push('-'.repeat(110));
out.push('');
out.push('PER TABLE TOTAL April cost:');
out.push('-'.repeat(70));
out.push('Rank  Table'.padEnd(40) + 'BilledGB'.padStart(14) + 'Cost (EUR)'.padStart(15));
out.push('-'.repeat(70));
tArr.forEach((v, i) => {
  const rank = String(i + 1).padStart(3);
  const name = v.table.padEnd(34);
  const gb = v.gb.toFixed(2).padStart(12);
  const cost = ('EUR ' + v.cost.toFixed(2)).padStart(15);
  out.push(`${rank}.  ${name}${gb}  ${cost}`);
});
out.push('-'.repeat(70));
out.push('');
out.push('METHODOLOGY');
out.push('-'.repeat(80));
out.push('1. Per-LAWS KQL query (April 2026): union across App* tables, sum _BilledSize by AppRoleName x SourceTable.');
out.push('2. Workspace effective rate = WorkspaceCost_EUR / totalGB observed in KQL. Per-row cost = GB * rate.');
out.push('3. Service column = AppRoleName (= cloud_RoleName). Empty / unknown values preserved.');
out.push('4. Workspaces where the KQL query failed are excluded from this breakdown — see step8_errors.log.');

fs.writeFileSync(path.join(DIR, 'step12_april_summary.txt'), out.join('\n'));
console.log('Wrote step12 summary.');
