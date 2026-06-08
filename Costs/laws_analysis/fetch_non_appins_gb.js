// Build list of LAWS NOT linked to App Insights, look up April 2026 cost,
// and run a Usage-table KQL query to get billable GB ingested in April.
//
// Sources:
//   step1_all_workspaces.csv             (all 1137 LAWS in cost report)
//   step2_app_insights_linked_workspaces.csv (591 unique LAWS linked to App Insights)
//   april_2026_laws_costs.csv            (April cost per LAWS resource)
//   all_workspaces.json                  (resource graph: id -> customerId)
//
// Output:
//   step18_non_appins_laws_april_gb.csv  (Workspace, Sub, AprCost_EUR, BillableGB, EffectiveRate, ResourceId)
//   step18_errors.log

const fs = require('fs');
const path = require('path');
const { spawn, execSync } = require('child_process');

const DIR = 'C:/Users/sriram.vasudevan/OneDrive - UiPath/Costs/laws_analysis';
const OUT = path.join(DIR, 'step18_non_appins_laws_april_gb.csv');
const ERR_LOG = path.join(DIR, 'step18_errors.log');
const PROGRESS = 'C:/Users/sriram.vasudevan/AppData/Local/Temp/step18_progress.json';
const CONCURRENCY = 8;
const MAX_RETRIES = 1;
const TIMEOUT_MS = 240000;

const KQL = `Usage
| where TimeGenerated >= datetime(2026-04-01T00:00:00Z) and TimeGenerated < datetime(2026-05-01T00:00:00Z)
| where IsBillable == true
| summarize BillableGB = sum(Quantity)/1024.0 by DataType
| where BillableGB > 0`;

// ── safe write helpers (OneDrive locks) ──
function safeWrite(file, contents) {
  for (let i = 0; i < 8; i++) {
    try { fs.writeFileSync(file, contents); return; }
    catch (e) {
      if (e.code === 'EBUSY' || e.code === 'EPERM') { const w = Date.now()+250*(i+1); while(Date.now()<w){} } else throw e;
    }
  }
}
function safeAppend(file, contents) {
  for (let i = 0; i < 8; i++) {
    try { fs.appendFileSync(file, contents); return; }
    catch (e) {
      if (e.code === 'EBUSY' || e.code === 'EPERM') { const w = Date.now()+250*(i+1); while(Date.now()<w){} } else throw e;
    }
  }
}

// ── Load App Insights -> LAWS mapping ──
const step2 = fs.readFileSync(path.join(DIR, 'step2_app_insights_linked_workspaces.csv'), 'utf-8')
  .split('\n').slice(7).filter(l => l.trim());
const aiLAWS = new Set();
step2.forEach(line => {
  const m = line.match(/^"([^"]+)","([^"]+)","([^"]+)"$/);
  if (m) aiLAWS.add(m[3].toLowerCase());
});
console.log(`LAWS linked to App Insights: ${aiLAWS.size}`);

// ── Load April cost per LAWS ──
const aprilCosts = fs.readFileSync(path.join(DIR, 'april_2026_laws_costs.csv'), 'utf-8')
  .split('\n').slice(1).filter(l => l.trim());
const wsCost = new Map(); // ridLower -> { cost, sub, name }
aprilCosts.forEach(line => {
  const m = line.match(/^"([^"]+)",([^,]+),([^,]+),(.+)$/);
  if (!m) return;
  const [_, rid, costStr, currency, sub] = m;
  const rLower = rid.toLowerCase();
  const cost = parseFloat(costStr);
  const name = rLower.split('/').pop();
  if (wsCost.has(rLower)) wsCost.get(rLower).cost += cost;
  else wsCost.set(rLower, { cost, sub, name });
});
console.log(`LAWS in April cost data: ${wsCost.size}`);

// ── Identify non-App-Insights LAWS ──
const nonAi = [];
wsCost.forEach((info, rid) => {
  if (!aiLAWS.has(rid)) {
    nonAi.push({ rid, ...info });
  }
});
console.log(`Non-AppIns LAWS in April cost data: ${nonAi.length}`);

const totalCost = nonAi.reduce((s, w) => s + w.cost, 0);
const positive = nonAi.filter(w => w.cost > 0);
console.log(`With cost > 0: ${positive.length}`);
console.log(`Total April cost (non-AppIns LAWS): EUR ${totalCost.toFixed(2)}`);

// Save the inventory
fs.writeFileSync(path.join(DIR, 'step18_non_appins_inventory.csv'),
  ['WorkspaceName,SubscriptionId,AprilCost_EUR,ResourceId',
   ...nonAi.sort((a,b) => b.cost - a.cost).map(w =>
     `"${w.name}","${w.sub}",${w.cost.toFixed(2)},"${w.rid}"`)
  ].join('\n'));
console.log(`Wrote step18_non_appins_inventory.csv`);

// ── Resolve customerId via all_workspaces.json ──
const wsList = JSON.parse(fs.readFileSync(path.join(DIR, 'all_workspaces.json'), 'utf-8'));
const idToCustomerId = new Map();
wsList.forEach(w => idToCustomerId.set(w.id.toLowerCase(), w.customerId));
const targets = positive.map(w => ({ ...w, customerId: idToCustomerId.get(w.rid) }));
const missing = targets.filter(t => !t.customerId);
console.log(`Missing customerId: ${missing.length}`);

// ── Resume support ──
let done = new Set();
if (fs.existsSync(PROGRESS)) {
  done = new Set(JSON.parse(fs.readFileSync(PROGRESS, 'utf-8')));
  console.log(`Resuming, already done: ${done.size}`);
}
if (!fs.existsSync(OUT)) {
  fs.writeFileSync(OUT, 'WorkspaceName,SubscriptionId,AprilCost_EUR,BillableGB,DataType,GBForType,EffectiveRate_EUR_per_GB,ResourceId\n');
}

// ── Get bearer token ──
let bearerToken = '';
let tokenExpiry = 0;
function getToken() {
  if (Date.now() < tokenExpiry - 60_000) return bearerToken;
  const out = execSync('az account get-access-token --resource https://api.loganalytics.io --query "{token:accessToken,expires:expiresOn}" -o json', { encoding: 'utf-8' });
  const j = JSON.parse(out);
  bearerToken = j.token;
  tokenExpiry = Date.now() + 30 * 60_000;
  return bearerToken;
}

function postQuery(customerId) {
  return new Promise((resolve) => {
    const token = getToken();
    const url = `https://api.loganalytics.io/v1/workspaces/${customerId}/query`;
    const body = JSON.stringify({
      query: KQL,
      timespan: '2026-04-01T00:00:00Z/2026-05-01T00:00:00Z'
    });
    const proc = spawn('curl', [
      '-s', '-S', '-X', 'POST', url,
      '-H', `Authorization: Bearer ${token}`,
      '-H', 'Content-Type: application/json',
      '--data-binary', body,
      '--max-time', '230'
    ]);
    let stdout = '', stderr = '';
    proc.stdout.on('data', d => stdout += d);
    proc.stderr.on('data', d => stderr += d);
    const timer = setTimeout(() => { proc.kill('SIGKILL'); resolve({ ok: false, error: 'TIMEOUT' }); }, TIMEOUT_MS);
    proc.on('close', code => {
      clearTimeout(timer);
      if (code !== 0) { resolve({ ok: false, error: `curl ${code}: ${stderr.split('\n')[0]}` }); return; }
      try {
        const data = JSON.parse(stdout);
        const tbl = (data.tables || [])[0];
        if (!tbl) {
          if (data.error) { resolve({ ok: false, error: 'API:' + (data.error.message||'').slice(0,200) }); return; }
          resolve({ ok: true, rows: [] }); return;
        }
        const idxType = tbl.columns.findIndex(c => c.name === 'DataType');
        const idxGB = tbl.columns.findIndex(c => c.name === 'BillableGB');
        const rows = tbl.rows.map(r => ({ DataType: r[idxType], BillableGB: r[idxGB] }));
        resolve({ ok: true, rows });
      } catch (e) { resolve({ ok: false, error: 'PARSE: ' + e.message + ' | ' + stdout.slice(0,200) }); }
    });
  });
}

async function processOne(t, idx, total) {
  if (done.has(t.rid)) return;
  if (!t.customerId) {
    safeAppend(ERR_LOG, `${t.rid}\tNO_CUSTOMER_ID\n`);
    done.add(t.rid); safeWrite(PROGRESS, JSON.stringify([...done]));
    return;
  }
  let attempt = 0; let result;
  while (attempt <= MAX_RETRIES) {
    result = await postQuery(t.customerId);
    if (result.ok) break;
    attempt++;
  }
  if (!result.ok) {
    safeAppend(ERR_LOG, `${t.rid}\t${result.error}\n`);
    done.add(t.rid); safeWrite(PROGRESS, JSON.stringify([...done]));
    console.log(`[${idx}/${total}] ${t.name}: ERROR ${result.error.slice(0,80)}`);
    return;
  }
  const rows = result.rows || [];
  const totalGB = rows.reduce((s,r) => s + r.BillableGB, 0);
  const rate = totalGB > 0 ? t.cost / totalGB : 0;
  if (rows.length === 0) {
    safeAppend(OUT, `"${t.name}","${t.sub}",${t.cost.toFixed(2)},0,"<no-data>",0,0,"${t.rid}"\n`);
  } else {
    rows.forEach(r => {
      safeAppend(OUT, `"${t.name}","${t.sub}",${t.cost.toFixed(2)},${totalGB.toFixed(4)},"${r.DataType}",${r.BillableGB.toFixed(4)},${rate.toFixed(6)},"${t.rid}"\n`);
    });
  }
  done.add(t.rid); safeWrite(PROGRESS, JSON.stringify([...done]));
  console.log(`[${idx}/${total}] ${t.name}: ${rows.length} datatypes, ${totalGB.toFixed(2)} GB, rate ${rate.toFixed(2)}`);
}

(async () => {
  const queue = [...targets];
  let idx = 0;
  const total = queue.length;
  const workers = [];
  for (let w = 0; w < CONCURRENCY; w++) {
    workers.push((async () => {
      while (queue.length) {
        const t = queue.shift();
        idx++;
        await processOne(t, idx, total);
      }
    })());
  }
  await Promise.all(workers);
  console.log(`Done. Output: ${OUT}`);
})();
