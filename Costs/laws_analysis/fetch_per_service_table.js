// For each LAWS used by App Insights with April cost > 0, run a KQL query
// via Azure Resource Manager REST (avoids shell-quoting issues with az CLI).
// Endpoint: POST /subscriptions/{sub}/resourceGroups/{rg}/providers/Microsoft.OperationalInsights/workspaces/{ws}/api/query?api-version=2017-10-01
// Save raw rows to step8_april_per_service_table_raw.csv

const fs = require('fs');
const path = require('path');
const { spawn, execSync } = require('child_process');

const DIR = 'C:/Users/sriram.vasudevan/OneDrive - UiPath/Costs/laws_analysis';
const OUT_RAW = path.join(DIR, 'step8_april_per_service_table_raw.csv');
const ERR_LOG = path.join(DIR, 'step8_errors.log');
// Progress kept outside OneDrive to avoid sync-induced EBUSY locks
const PROGRESS = 'C:/Users/sriram.vasudevan/AppData/Local/Temp/step8_progress.json';
const CONCURRENCY = 8;
const MAX_RETRIES = 1;
const QUERY_TIMEOUT_MS = 240000;

const KQL = `union isfuzzy=true
  (AppRequests | extend SourceTable="AppRequests"),
  (AppDependencies | extend SourceTable="AppDependencies"),
  (AppTraces | extend SourceTable="AppTraces"),
  (AppExceptions | extend SourceTable="AppExceptions"),
  (AppPerformanceCounters | extend SourceTable="AppPerformanceCounters"),
  (AppPageViews | extend SourceTable="AppPageViews"),
  (AppCustomEvents | extend SourceTable="AppCustomEvents"),
  (AppMetrics | extend SourceTable="AppMetrics"),
  (AppBrowserTimings | extend SourceTable="AppBrowserTimings"),
  (AppSystemEvents | extend SourceTable="AppSystemEvents"),
  (AppAvailabilityResults | extend SourceTable="AppAvailabilityResults")
| where TimeGenerated >= datetime(2026-04-01T00:00:00Z) and TimeGenerated < datetime(2026-05-01T00:00:00Z)
| summarize BilledGB = sum(_BilledSize)/1024.0/1024.0/1024.0 by Service=tostring(AppRoleName), SourceTable
| where BilledGB > 0`;

// OneDrive can briefly lock files during sync; retry on EBUSY/EPERM.
function safeWrite(file, contents) {
  for (let i = 0; i < 8; i++) {
    try { fs.writeFileSync(file, contents); return; }
    catch (e) {
      if (e.code === 'EBUSY' || e.code === 'EPERM') {
        const wait = Date.now() + 250 * (i + 1);
        while (Date.now() < wait) {}
      } else throw e;
    }
  }
  // Last resort: log and continue
  console.error('safeWrite failed for', file);
}
function safeAppend(file, contents) {
  for (let i = 0; i < 8; i++) {
    try { fs.appendFileSync(file, contents); return; }
    catch (e) {
      if (e.code === 'EBUSY' || e.code === 'EPERM') {
        const wait = Date.now() + 250 * (i + 1);
        while (Date.now() < wait) {}
      } else throw e;
    }
  }
  console.error('safeAppend failed for', file);
}

// Migrate progress from old location if present
const oldProgress = path.join(DIR, 'step8_progress.json');
if (fs.existsSync(oldProgress) && !fs.existsSync(PROGRESS)) {
  try { fs.copyFileSync(oldProgress, PROGRESS); } catch (e) {}
}

// Get bearer token once and refresh every 30 min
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

// Load workspaces with customerId
const wsList = JSON.parse(fs.readFileSync(path.join(DIR, 'all_workspaces.json'), 'utf-8'));
const idToCustomerId = new Map();
wsList.forEach(w => idToCustomerId.set(w.id.toLowerCase(), w.customerId));
console.log(`Workspace map size: ${idToCustomerId.size}`);

// Load LAWS-with-AppIns + April cost
const step5 = fs.readFileSync(path.join(DIR, 'step5_april_laws_with_appins.csv'), 'utf-8')
  .split('\n').slice(1).filter(l => l.trim());
const targets = [];
step5.forEach(line => {
  const parts = line.match(/("(?:[^"]|"")*"|[^,]*)/g).filter(p => p !== ',' && p !== '');
  if (parts.length < 6) return;
  const [name, sub, costStr, aiCount, aiNames, rid] = parts.map(p => p.replace(/^"|"$/g, ''));
  const cost = parseFloat(costStr);
  if (cost > 0) {
    const cid = idToCustomerId.get(rid.toLowerCase());
    targets.push({ name, sub, cost, rid: rid.toLowerCase(), customerId: cid });
  }
});
console.log(`Targets: ${targets.length}`);
const missing = targets.filter(t => !t.customerId);
console.log(`Missing customerId: ${missing.length}`);

// Resume support
let done = new Set();
if (fs.existsSync(PROGRESS)) {
  done = new Set(JSON.parse(fs.readFileSync(PROGRESS, 'utf-8')));
  console.log(`Resuming, already done: ${done.size}`);
}
if (!fs.existsSync(OUT_RAW)) {
  fs.writeFileSync(OUT_RAW, 'WorkspaceName,SubscriptionId,WorkspaceCost_EUR,Service,SourceTable,BilledGB,ResourceId\n');
}

function postQuery(customerId) {
  return new Promise((resolve) => {
    const token = getToken();
    const url = `https://api.loganalytics.io/v1/workspaces/${customerId}/query`;
    const body = JSON.stringify({
      query: KQL,
      timespan: '2026-04-01T00:00:00Z/2026-05-01T00:00:00Z'
    });
    // Use curl to bypass any node http issues; available on Windows 10+ as curl.exe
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
    const timer = setTimeout(() => { proc.kill('SIGKILL'); resolve({ ok: false, error: 'TIMEOUT' }); }, QUERY_TIMEOUT_MS);
    proc.on('close', code => {
      clearTimeout(timer);
      if (code !== 0) { resolve({ ok: false, error: `curl exit ${code}: ${stderr.split('\n')[0]}` }); return; }
      try {
        const data = JSON.parse(stdout);
        const tbl = (data.tables || [])[0];
        // PartialError with Warning severity (e.g., missing optional tables) is OK as long as we have rows
        if (!tbl) {
          if (data.error) { resolve({ ok: false, error: 'API:' + (data.error.message || JSON.stringify(data.error)).slice(0, 200) }); return; }
          resolve({ ok: true, rows: [] }); return;
        }
        const idxService = tbl.columns.findIndex(c => c.name === 'Service');
        const idxTable = tbl.columns.findIndex(c => c.name === 'SourceTable');
        const idxGB = tbl.columns.findIndex(c => c.name === 'BilledGB');
        const rows = tbl.rows.map(r => ({ Service: r[idxService], SourceTable: r[idxTable], BilledGB: r[idxGB] }));
        resolve({ ok: true, rows });
      } catch (e) { resolve({ ok: false, error: 'PARSE: ' + e.message + ' | ' + stdout.slice(0, 200) }); }
    });
  });
}

async function processOne(t, idx, total) {
  if (done.has(t.rid)) return;
  if (!t.customerId) {
    safeAppend(ERR_LOG, `${t.rid}\tNO_CUSTOMER_ID\n`);
    done.add(t.rid);
    safeWrite(PROGRESS, JSON.stringify([...done]));
    return;
  }
  let attempt = 0;
  let result;
  while (attempt <= MAX_RETRIES) {
    result = await postQuery(t.customerId);
    if (result.ok) break;
    attempt++;
  }
  if (!result.ok) {
    safeAppend(ERR_LOG, `${t.rid}\t${result.error}\n`);
    done.add(t.rid);
    safeWrite(PROGRESS, JSON.stringify([...done]));
    console.log(`[${idx}/${total}] ${t.name}: ERROR ${result.error.slice(0, 80)}`);
    return;
  }
  const rows = result.rows || [];
  const csvLines = rows.map(r => {
    const svc = String(r.Service || '').replace(/"/g, '""');
    return `"${t.name}","${t.sub}",${t.cost},"${svc}","${r.SourceTable || ''}",${r.BilledGB},"${t.rid}"`;
  });
  if (csvLines.length) safeAppend(OUT_RAW, csvLines.join('\n') + '\n');
  done.add(t.rid);
  safeWrite(PROGRESS, JSON.stringify([...done]));
  console.log(`[${idx}/${total}] ${t.name}: ${rows.length} rows`);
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
  console.log(`Done. Output: ${OUT_RAW}`);
})();
