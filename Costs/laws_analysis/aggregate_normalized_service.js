// Re-aggregate per-service per-table data using a normalized service name
// (strips env, region, scale-unit, version tokens from cloud_RoleName).
//
// Examples:
//   identity-service-prd-ne-01           -> identity-service
//   identity-service-prd-eus-01          -> identity-service
//   plt-prd-tms-ne-01-v2-apim            -> plt-tms-apim
//   tv-prd-ne-consumerfunc               -> tv-consumerfunc
//   entity-runtime-prod-eastus           -> entity-runtime
//   UiPath.LLMOps.TracesRuntime-staging-westeurope -> UiPath.LLMOps.TracesRuntime
//   paid.eus2.orch0                      -> paid.orch0
//   default.exchange-sync                -> default.exchange-sync
//   connection-service_az-eu-prod-0      -> connection-service
//   plt-prd-tms-ne-01-v2-apim North Europe -> plt-tms-apim
//   authorization-service---             -> authorization-service
//
// Outputs:
//   step13_normalized_service_table.csv  (NormalizedService, SourceTable, GB, Cost)
//   step14_normalized_service.csv        (NormalizedService, GB, Cost, RawNameCount, RawNamesSample)
//   step15_normalization_map.csv         (RawService, NormalizedService) for transparency
//   step16_normalized_summary.txt

const fs = require('fs');
const path = require('path');

const DIR = 'C:/Users/sriram.vasudevan/OneDrive - UiPath/Costs/laws_analysis';

// ── Strip-token sets ─────────────────────────────────────
const ENV = new Set([
  'prd','prod','production','stg','staging','stage','alp','alpha','dev','test','qa',
  'canary','nst','sandbox','beta','paid','gxp','automationsuite','localhost','localdev',
  'betap','gxpp','prdp','alphap','stgp'
]);
// Azure region short codes (lowercased)
const REGION_SHORT = new Set([
  'ne','we','eus','eus2','wus','wus2','cus','cus2','sea','soas','seas','au','aue','auc','aus',
  'jp','jaea','jaw','jacn','cae','cace','cacn','cc','fc','szn','uan','asia','na','emea','sl',
  'jaeas','uks','ukw','frc','frs','ger','germ','sw','swc','swn','swe','cei','cesw','frcn',
  'noe','suaen','sazn','kre','krs','sin','wid','soaf','aufc','swec','aud','euw','eun','use',
  'usw','use2','usw2','com','gov','sec','az',
  // broad continent/region tokens used in UiPath naming
  'eu','us','in','apac','amer','emea','glob','global',
  // additional Azure/UiPath region abbreviations seen in cloud_RoleName
  'auea','ausxe','szw','aueas','seasx','jpe','jpw','euw','eun','uses','ukss','frcs'
]);
// Azure region full names
const REGION_FULL = new Set([
  'eastus','eastus2','westus','westus2','westus3','centralus','northcentralus','southcentralus',
  'westcentralus','westeurope','northeurope','northeu','southafricanorth','southafricawest',
  'eastasia','southeastasia','japaneast','japanwest','eastjp','westjp','koreacentral',
  'koreasouth','australiaeast','australiacentral','australiacentral2','australiasoutheast',
  'canadacentral','canadaeast','francecentral','francesouth','germanywestcentral','germanynorth',
  'norwayeast','norwaywest','swedencentral','swedensouth','switzerlandnorth','switzerlandwest',
  'uksouth','ukwest','uaenorth','uaecentral','brazilsouth','brazilsoutheast','centralindia',
  'southindia','westindia','israelcentral','italynorth','mexicocentral','newzealandnorth',
  'polandcentral','qatarcentral','spaincentral'
]);
const STRIP = new Set([...ENV, ...REGION_SHORT, ...REGION_FULL]);

// Tokens that look like env-with-suffix (e.g. "stg1" → strip)
const RE_NUMERIC = /^\d+$/;
const RE_VERSION = /^v\d+$/i;
const RE_ENV_NUM  = new RegExp('^(' + [...ENV].join('|') + ')\\d+$', 'i');

// Trailing display-region suffix like " North Europe", " East US", " Central India"
const RE_TRAILING_REGION = /\s+(north|south|east|west|central|southeast|northeast|south central|north central|west central|south africa|east asia|southeast asia|japan|korea|canada|australia|france|germany|norway|sweden|switzerland|united kingdom|uk|brazil|india|israel|italy|mexico|new zealand|poland|qatar|spain|uae)\s+([a-z]+\s*\d?)$/i;

function normalize(name) {
  if (name === undefined || name === null) return '<empty>';
  let n = String(name).trim();
  if (n === '' || n === 'empty') return '<empty>';
  // strip trailing "(Region Name)" suffix
  n = n.replace(RE_TRAILING_REGION, '');
  n = n.replace(/[-_\s]+$/, '').trim();

  // First-pass split: hyphens & underscores are interchangeable separators.
  const segs = n.split(/[-_]+/).filter(s => s.length);
  // Within each segment, also tokenize on dots and filter, preserving dots.
  // Apply stripScaleUnitDigits BEFORE keepToken so e.g. "ne2" -> "ne" -> dropped.
  const cleaned = segs.map(seg => {
    if (seg.includes('.')) {
      const inner = seg.split('.').filter(Boolean)
        .map(stripScaleUnitDigits)
        .filter(t => keepToken(t));
      return inner.join('.');
    }
    const stripped = stripScaleUnitDigits(seg);
    return keepToken(stripped) ? stripped : '';
  }).filter(s => s.length > 0);
  if (cleaned.length === 0) return n;
  return cleaned.join('-');
}

function keepToken(t) {
  if (!t) return false;
  const low = t.toLowerCase();
  if (STRIP.has(low)) return false;
  if (RE_NUMERIC.test(t)) return false;
  if (RE_VERSION.test(t)) return false;
  if (RE_ENV_NUM.test(t)) return false;
  return true;
}

// Strip trailing digits from a segment whose alpha prefix is 2+ chars.
// Used to collapse scale-unit indicators like orch0/orch1/scp0/ws01 → orch/scp/ws.
function stripScaleUnitDigits(t) {
  if (!t) return t;
  // Don't touch tokens that contain dots — they're handled elsewhere
  if (t.includes('.')) {
    return t.split('.').map(p => stripScaleUnitDigits(p)).join('.');
  }
  const m = t.match(/^([A-Za-z]{2,})\d+$/);
  return m ? m[1] : t;
}

// ── Load step8 raw data ──────────────────────────────────
const raw = fs.readFileSync(path.join(DIR, 'step8_april_per_service_table_raw.csv'), 'utf-8')
  .split('\n').slice(1).filter(l => l.trim());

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

// Compute workspace effective rate
const wsTotals = new Map();
rows.forEach(r => {
  if (!wsTotals.has(r.rid)) wsTotals.set(r.rid, { gb: 0, cost: r.wsCost });
  wsTotals.get(r.rid).gb += r.gb;
});
rows.forEach(r => {
  const tot = wsTotals.get(r.rid);
  r.rate = tot.gb > 0 ? tot.cost / tot.gb : 0;
  r.cost = r.gb * r.rate;
  r.normalized = normalize(r.service);
});

// Distinct service names mapping
const rawToNorm = new Map();
rows.forEach(r => {
  if (!rawToNorm.has(r.service)) rawToNorm.set(r.service, r.normalized);
});

// ── Per-normalized-service per-table aggregate (step13) ──
const stMap = new Map();
rows.forEach(r => {
  const k = `${r.normalized}\t${r.table}`;
  if (!stMap.has(k)) stMap.set(k, { svc: r.normalized, table: r.table, gb: 0, cost: 0 });
  const v = stMap.get(k);
  v.gb += r.gb; v.cost += r.cost;
});
const stArr = [...stMap.values()].sort((a,b) => b.cost - a.cost);
fs.writeFileSync(path.join(DIR, 'step13_normalized_service_table.csv'),
  ['NormalizedService,SourceTable,BilledGB,Cost_EUR',
   ...stArr.map(v => `"${v.svc.replace(/"/g,'""')}","${v.table}",${v.gb.toFixed(2)},${v.cost.toFixed(2)}`)
  ].join('\n'));
console.log(`Wrote step13: ${stArr.length} rows`);

// ── Per-normalized-service totals (step14) ──
const sMap = new Map();
rows.forEach(r => {
  if (!sMap.has(r.normalized)) {
    sMap.set(r.normalized, { svc: r.normalized, gb: 0, cost: 0, rawNames: new Set(), byTable: {} });
  }
  const v = sMap.get(r.normalized);
  v.gb += r.gb; v.cost += r.cost;
  v.rawNames.add(r.service);
  v.byTable[r.table] = (v.byTable[r.table] || 0) + r.cost;
});
const sArr = [...sMap.values()].sort((a,b) => b.cost - a.cost);
fs.writeFileSync(path.join(DIR, 'step14_normalized_service.csv'),
  ['NormalizedService,BilledGB,Cost_EUR,RawNameCount,RawNamesSample',
   ...sArr.map(v => {
     const sample = [...v.rawNames].slice(0, 5).join(' | ').replace(/"/g,'""');
     return `"${v.svc.replace(/"/g,'""')}",${v.gb.toFixed(2)},${v.cost.toFixed(2)},${v.rawNames.size},"${sample}"`;
   })
  ].join('\n'));
console.log(`Wrote step14: ${sArr.length} normalized services`);

// ── Normalization map (step15) ──
const mapArr = [...rawToNorm.entries()].sort((a,b) => a[0].localeCompare(b[0]));
fs.writeFileSync(path.join(DIR, 'step15_normalization_map.csv'),
  ['RawService,NormalizedService',
   ...mapArr.map(([raw, norm]) => `"${raw.replace(/"/g,'""')}","${norm.replace(/"/g,'""')}"`)
  ].join('\n'));
console.log(`Wrote step15: ${mapArr.length} mappings`);

// ── Summary (step16) ──
const totalCost = rows.reduce((s,r) => s + r.cost, 0);
const totalGB = rows.reduce((s,r) => s + r.gb, 0);
const out = [];
out.push('STEP 16: April 2026 — Normalized Service Cost Breakdown');
out.push('='.repeat(80));
out.push(`Period: 2026-04-01 → 2026-04-30 (Actual cost, EUR)`);
out.push(`Total billable GB: ${totalGB.toFixed(2)}`);
out.push(`Total cost:        EUR ${totalCost.toFixed(2)}`);
out.push(`Distinct cloud_RoleName values:    ${rawToNorm.size}`);
out.push(`Distinct normalized service names: ${sArr.length}`);
out.push('');
out.push('TOP 40 NORMALIZED SERVICES by April cost:');
out.push('-'.repeat(120));
out.push('Rank  NormalizedService'.padEnd(58) + 'BilledGB'.padStart(12) + '  Cost (EUR)'.padStart(15) + '  #raw  Top tables');
out.push('-'.repeat(120));
sArr.slice(0, 40).forEach((v, i) => {
  const rank = String(i + 1).padStart(3);
  const name = (v.svc.length > 50 ? v.svc.slice(0, 47) + '...' : v.svc).padEnd(52);
  const gb = v.gb.toFixed(2).padStart(11);
  const cost = ('EUR ' + v.cost.toFixed(2)).padStart(15);
  const cnt = String(v.rawNames.size).padStart(4);
  const tops = Object.entries(v.byTable).sort((a,b) => b[1]-a[1]).slice(0, 3)
    .map(([t,c]) => `${t.replace('App','')}: ${(c/v.cost*100).toFixed(0)}%`).join(', ');
  out.push(`${rank}.  ${name}${gb}  ${cost}  ${cnt}  ${tops}`);
});
out.push('-'.repeat(120));
out.push('');
out.push('NORMALIZATION RULES:');
out.push('- Hyphens, underscores, dots tokenized; tokens matching one of the following are stripped:');
out.push('  Environments: ' + [...ENV].join(', '));
out.push('  Region (short): ne, we, eus, eus2, wus, wus2, cus, jp, jaea, jaw, cae, cace, sea, soas, ...');
out.push('  Region (full): eastus, westeurope, northeurope, japaneast, southeastasia, ...');
out.push('  Pure numeric tokens (01, 02, 0, 1) and v\\d+ version markers');
out.push('  Trailing display-region suffix (" North Europe", " East US 2", etc.)');
out.push('');
out.push('See step15_normalization_map.csv for raw → normalized mapping (audit trail).');

fs.writeFileSync(path.join(DIR, 'step16_normalized_summary.txt'), out.join('\n'));
console.log('Wrote step16 summary');

// ── Pivot: NormalizedService × Table cost matrix (step17) ──
const TABLE_ORDER = [
  'AppRequests','AppDependencies','AppTraces','AppExceptions','AppMetrics',
  'AppPerformanceCounters','AppPageViews','AppCustomEvents','AppBrowserTimings',
  'AppSystemEvents','AppAvailabilityResults'
];
const lines17 = ['NormalizedService,TotalCost_EUR,TotalGB,' + TABLE_ORDER.map(t => t + '_EUR').join(',')];
sArr.forEach(v => {
  const cells = TABLE_ORDER.map(t => (v.byTable[t] || 0).toFixed(2));
  const svc = v.svc.replace(/"/g,'""');
  lines17.push(`"${svc}",${v.cost.toFixed(2)},${v.gb.toFixed(2)},${cells.join(',')}`);
});
fs.writeFileSync(path.join(DIR, 'step17_normalized_service_table_pivot.csv'), lines17.join('\n'));
console.log('Wrote step17 pivot');
