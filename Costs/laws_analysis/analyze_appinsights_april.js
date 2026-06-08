// Cross-reference April 2026 LAWS costs with App Insights -> LAWS mapping.
// Produces:
//   step5_april_laws_with_appins.csv  - LAWS used by App Insights, with April cost
//   step6_april_per_appins_service.csv - cost attributed per App Insights instance
//   step7_april_summary.txt           - top services + totals

const fs = require('fs');
const path = require('path');

const DIR = 'C:/Users/sriram.vasudevan/OneDrive - UiPath/Costs/laws_analysis';

// ─── Load App Insights -> LAWS mapping (step2) ───
const step2Lines = fs.readFileSync(path.join(DIR, 'step2_app_insights_linked_workspaces.csv'), 'utf-8')
  .split('\n').slice(7).filter(l => l.trim());

const appInsList = []; // { aiName, aiId, wsIdLower, wsName }
const wsToAppIns = new Map(); // wsIdLower -> [{aiName, aiId}]
step2Lines.forEach(line => {
  const m = line.match(/^"([^"]+)","([^"]+)","([^"]+)"$/);
  if (!m) return;
  const [_, aiName, aiId, wsId] = m;
  const wsLower = wsId.toLowerCase();
  const wsName = wsLower.split('/').pop();
  appInsList.push({ aiName, aiId, wsIdLower: wsLower, wsName });
  if (!wsToAppIns.has(wsLower)) wsToAppIns.set(wsLower, []);
  wsToAppIns.get(wsLower).push({ aiName, aiId });
});
console.log(`App Insights instances: ${appInsList.length}`);
console.log(`Unique linked LAWS: ${wsToAppIns.size}`);

// ─── Load April 2026 LAWS costs ───
const aprilLines = fs.readFileSync(path.join(DIR, 'april_2026_laws_costs.csv'), 'utf-8')
  .split('\n').slice(1).filter(l => l.trim());

const wsCost = new Map(); // wsIdLower -> { cost, currency, subscriptionId, wsName }
aprilLines.forEach(line => {
  const m = line.match(/^"([^"]+)",([^,]+),([^,]+),(.+)$/);
  if (!m) return;
  const [_, rid, costStr, currency, subId] = m;
  const rLower = rid.toLowerCase();
  const cost = parseFloat(costStr);
  const wsName = rLower.split('/').pop();
  // sum if duplicate
  if (wsCost.has(rLower)) {
    wsCost.get(rLower).cost += cost;
  } else {
    wsCost.set(rLower, { cost, currency, subscriptionId: subId, wsName });
  }
});
console.log(`Total LAWS rows in April cost data: ${wsCost.size}`);

const totalAprilCost = [...wsCost.values()].reduce((s, v) => s + v.cost, 0);
console.log(`Total April LAWS cost (all): EUR ${totalAprilCost.toFixed(2)}`);

// ─── LAWS used by App Insights with April cost ───
const lawsWithAppIns = [];
let totalAppInsLawsCost = 0;
wsToAppIns.forEach((aiList, wsLower) => {
  const cost = wsCost.get(wsLower);
  if (cost) {
    lawsWithAppIns.push({
      wsName: cost.wsName,
      wsIdLower: wsLower,
      cost: cost.cost,
      currency: cost.currency,
      subscriptionId: cost.subscriptionId,
      appInsCount: aiList.length,
      appInsNames: aiList.map(a => a.aiName).join('; ')
    });
    totalAppInsLawsCost += cost.cost;
  } else {
    lawsWithAppIns.push({
      wsName: wsLower.split('/').pop(),
      wsIdLower: wsLower,
      cost: 0,
      currency: '',
      subscriptionId: '',
      appInsCount: aiList.length,
      appInsNames: aiList.map(a => a.aiName).join('; '),
      note: 'NO_COST_DATA'
    });
  }
});
lawsWithAppIns.sort((a, b) => b.cost - a.cost);

const out5 = [
  'WorkspaceName,SubscriptionId,Cost_EUR,AppInsightsCount,AppInsightsNames,ResourceId',
  ...lawsWithAppIns.map(w =>
    `"${w.wsName}","${w.subscriptionId}",${w.cost.toFixed(2)},${w.appInsCount},"${w.appInsNames}","${w.wsIdLower}"`
  )
].join('\n');
fs.writeFileSync(path.join(DIR, 'step5_april_laws_with_appins.csv'), out5);
console.log(`Wrote step5: ${lawsWithAppIns.length} LAWS rows, EUR ${totalAppInsLawsCost.toFixed(2)}`);

// ─── Cost attributed per App Insights service (equal-split for shared LAWS) ───
const perAi = [];
appInsList.forEach(ai => {
  const cost = wsCost.get(ai.wsIdLower);
  const aiCount = wsToAppIns.get(ai.wsIdLower).length;
  if (cost) {
    perAi.push({
      aiName: ai.aiName,
      wsName: ai.wsIdLower.split('/').pop(),
      lawsCost_EUR: cost.cost,
      sharedAcrossAi: aiCount,
      attributedCost_EUR: cost.cost / aiCount,
      currency: cost.currency,
      subscriptionId: cost.subscriptionId,
      aiId: ai.aiId
    });
  } else {
    perAi.push({
      aiName: ai.aiName,
      wsName: ai.wsIdLower.split('/').pop(),
      lawsCost_EUR: 0,
      sharedAcrossAi: aiCount,
      attributedCost_EUR: 0,
      currency: '',
      subscriptionId: '',
      aiId: ai.aiId,
      note: 'NO_COST_DATA'
    });
  }
});
perAi.sort((a, b) => b.attributedCost_EUR - a.attributedCost_EUR);

const totalAttributed = perAi.reduce((s, v) => s + v.attributedCost_EUR, 0);

const out6 = [
  'AppInsightsName,LinkedWorkspace,LAWS_Cost_EUR,SharedAcross_N_AppInsights,AttributedCost_EUR,SubscriptionId,AppInsightsId',
  ...perAi.map(a =>
    `"${a.aiName}","${a.wsName}",${a.lawsCost_EUR.toFixed(2)},${a.sharedAcrossAi},${a.attributedCost_EUR.toFixed(2)},"${a.subscriptionId}","${a.aiId}"`
  )
].join('\n');
fs.writeFileSync(path.join(DIR, 'step6_april_per_appins_service.csv'), out6);
console.log(`Wrote step6: ${perAi.length} App Insights services, attributed total EUR ${totalAttributed.toFixed(2)}`);

// ─── Summary ───
const lawsWithCost = lawsWithAppIns.filter(w => w.cost > 0);
const lawsWithoutCost = lawsWithAppIns.filter(w => w.cost === 0);
const aiWithCost = perAi.filter(a => a.attributedCost_EUR > 0);

const lines = [];
lines.push('STEP 7: April 2026 — App Insights LAWS Ingestion Cost Summary');
lines.push('='.repeat(70));
lines.push(`Currency: EUR (from Cost Management API)`);
lines.push(`Source: Microsoft.OperationalInsights/workspaces resource cost`);
lines.push(`Period: 2026-04-01 → 2026-04-30 (Actual cost)`);
lines.push('');
lines.push(`Total App Insights instances:           ${appInsList.length}`);
lines.push(`Unique LAWS linked to App Insights:     ${wsToAppIns.size}`);
lines.push(`  - LAWS WITH April cost data:          ${lawsWithCost.length}    (EUR ${totalAppInsLawsCost.toFixed(2)})`);
lines.push(`  - LAWS WITHOUT April cost data:       ${lawsWithoutCost.length}    (zero cost or query failed)`);
lines.push('');
lines.push(`App Insights services with non-zero cost: ${aiWithCost.length}`);
lines.push(`Total attributed to App Insights:         EUR ${totalAttributed.toFixed(2)}`);
lines.push('');
lines.push('TOP 30 App Insights services by attributed April cost:');
lines.push('-'.repeat(110));
lines.push('Rank  AppInsightsName'.padEnd(60) + 'LAWS'.padEnd(45) + 'Shared  Attributed (EUR)');
lines.push('-'.repeat(110));
perAi.slice(0, 30).forEach((a, i) => {
  const rank = String(i + 1).padStart(3);
  const aiName = (a.aiName.length > 50 ? a.aiName.slice(0, 47) + '...' : a.aiName).padEnd(54);
  const wsName = (a.wsName.length > 40 ? a.wsName.slice(0, 37) + '...' : a.wsName).padEnd(45);
  const shared = String(a.sharedAcrossAi).padStart(3);
  const cost = ('EUR ' + a.attributedCost_EUR.toFixed(2)).padStart(16);
  lines.push(`${rank}.  ${aiName}${wsName}${shared}     ${cost}`);
});
lines.push('-'.repeat(110));
lines.push('');
lines.push('TOP 30 LAWS (used by App Insights) by April cost:');
lines.push('-'.repeat(110));
lines.push('Rank  WorkspaceName'.padEnd(50) + '#AppIns  Cost (EUR)        AppInsightsNames');
lines.push('-'.repeat(110));
lawsWithCost.slice(0, 30).forEach((w, i) => {
  const rank = String(i + 1).padStart(3);
  const name = (w.wsName.length > 40 ? w.wsName.slice(0, 37) + '...' : w.wsName).padEnd(44);
  const cnt = String(w.appInsCount).padStart(3);
  const cost = ('EUR ' + w.cost.toFixed(2)).padStart(14);
  const ai = w.appInsNames.length > 50 ? w.appInsNames.slice(0, 47) + '...' : w.appInsNames;
  lines.push(`${rank}.  ${name}${cnt}    ${cost}    ${ai}`);
});
lines.push('-'.repeat(110));
lines.push('');
lines.push('METHODOLOGY');
lines.push('-'.repeat(70));
lines.push('1. Source data:');
lines.push('   - LAWS list & App Insights mapping: step2_app_insights_linked_workspaces.csv (591 unique LAWS)');
lines.push('   - April 2026 cost: Azure Cost Management Query API per subscription, scope = ResourceType "Microsoft.OperationalInsights/workspaces"');
lines.push('2. Caveats:');
lines.push('   - Cost includes ALL meters on the LAWS resource (ingestion, retention, queries). For LAWS, ingestion typically dominates.');
lines.push('   - 14 of 114 subscriptions failed to return data (subscription not found or RBAC denied).');
lines.push('   - LAWS shared by multiple App Insights are split equally; for accurate attribution, run a Usage-table KQL query per workspace.');
lines.push('   - "AttributedCost_EUR" = LAWS cost / number of App Insights pointing at the same LAWS. Sum across all App Insights = total LAWS cost.');

fs.writeFileSync(path.join(DIR, 'step7_april_summary.txt'), lines.join('\n'));
console.log(`Wrote step7 summary.`);
