// Fetch April 2026 LAWS ingestion costs across all subscriptions
// Calls Azure Cost Management Query API (one POST per subscription)
const fs = require('fs');
const { execSync } = require('child_process');
const path = require('path');

const OUT_DIR = 'C:/Users/sriram.vasudevan/OneDrive - UiPath/Costs/laws_analysis';
const TMP_DIR = '/tmp/laws_costs_april';
if (!fs.existsSync(TMP_DIR)) fs.mkdirSync(TMP_DIR, { recursive: true });

const QUERY_BODY = {
  type: 'ActualCost',
  timeframe: 'Custom',
  timePeriod: { from: '2026-04-01T00:00:00+00:00', to: '2026-04-30T23:59:59+00:00' },
  dataset: {
    granularity: 'None',
    aggregation: { totalCost: { name: 'Cost', function: 'Sum' } },
    grouping: [{ type: 'Dimension', name: 'ResourceId' }],
    filter: {
      dimensions: {
        name: 'ResourceType',
        operator: 'In',
        values: ['Microsoft.OperationalInsights/workspaces', 'microsoft.operationalinsights/workspaces']
      }
    }
  }
};
fs.writeFileSync('/tmp/cost_query.json', JSON.stringify(QUERY_BODY));

const subs = execSync('az account list --query "[].id" -o tsv', { encoding: 'utf-8' })
  .split('\n').map(s => s.trim()).filter(Boolean);

console.log(`Total subscriptions: ${subs.length}`);

const combined = path.join(OUT_DIR, 'april_2026_laws_costs.csv');
fs.writeFileSync(combined, 'ResourceId,Cost,Currency,SubscriptionId\n');

let errors = 0;
let totalRows = 0;
subs.forEach((sub, i) => {
  process.stdout.write(`[${i+1}/${subs.length}] ${sub}... `);
  try {
    const url = `https://management.azure.com/subscriptions/${sub}/providers/Microsoft.CostManagement/query?api-version=2024-08-01`;
    const resp = execSync(`az rest --method post --url "${url}" --body @/tmp/cost_query.json`, {
      encoding: 'utf-8', maxBuffer: 50 * 1024 * 1024
    });
    fs.writeFileSync(path.join(TMP_DIR, `sub_${sub}.json`), resp);
    const data = JSON.parse(resp);
    const rows = data?.properties?.rows || [];
    rows.forEach(r => {
      const [cost, rid, cur] = r;
      fs.appendFileSync(combined, `"${rid}",${cost},${cur},${sub}\n`);
    });
    totalRows += rows.length;
    console.log(`${rows.length} rows`);
  } catch (e) {
    errors++;
    console.log(`ERROR: ${e.message.split('\n')[0]}`);
    fs.writeFileSync(path.join(TMP_DIR, `error_${sub}.txt`), e.message);
  }
});

console.log(`\nDone. Errors: ${errors}, Total rows: ${totalRows}`);
console.log(`Output: ${combined}`);
