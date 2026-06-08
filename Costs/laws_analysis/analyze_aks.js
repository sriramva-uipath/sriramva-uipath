const fs = require('fs');
const path = require('path');

const outputDir = 'C:/Users/sriram.vasudevan/Downloads/laws_analysis';

// ─── Parse the CSV ───
const csvRaw = fs.readFileSync('C:/Users/sriram.vasudevan/Downloads/export.csv', 'utf-8');
const lines = csvRaw.split('\n').filter(l => l.trim());
const dataLines = lines.slice(1);

const workspaces = dataLines.map(line => {
  const parts = line.match(/"([^"]*)"/g);
  if (!parts || parts.length < 3) return null;
  const resourceId = parts[1].replace(/"/g, '');
  const costStr = parts[2].replace(/"/g, '').replace(/,/g, '');
  const cost = parseFloat(costStr);
  const nameParts = resourceId.split('/');
  const workspaceName = nameParts[nameParts.length - 1];
  return { resourceId, resourceIdLower: resourceId.toLowerCase(), cost, workspaceName };
}).filter(Boolean);

// ─── Parse AKS data ───
const aksData = require(path.join(outputDir, 'aks_raw.json'));
const aksClusters = aksData.data;

// Build map: workspace lower-case ID -> list of AKS clusters using it
const wsToAks = new Map();
aksClusters.forEach(aks => {
  const wsId = (aks.omsWorkspace || aks.omsAgent2 || '').toLowerCase();
  if (!wsId) return;
  if (!wsToAks.has(wsId)) wsToAks.set(wsId, []);
  wsToAks.get(wsId).push(aks.name);
});

console.log(`Total AKS clusters: ${aksClusters.length}`);
console.log(`AKS clusters with LAWS link: ${aksClusters.filter(a => a.omsWorkspace || a.omsAgent2).length}`);
console.log(`Unique LAWS workspaces linked to AKS: ${wsToAks.size}`);
console.log('');

// ─── Match with CSV ───
const aksLinkedWorkspaces = [];
workspaces.forEach(w => {
  const aksNames = wsToAks.get(w.resourceIdLower);
  if (aksNames) {
    aksLinkedWorkspaces.push({ ...w, aksClusters: aksNames });
  }
});

aksLinkedWorkspaces.sort((a, b) => b.cost - a.cost);
const totalCost = aksLinkedWorkspaces.reduce((s, w) => s + w.cost, 0);

console.log(`=== LAWS instances associated with AKS clusters ===`);
console.log(`Count: ${aksLinkedWorkspaces.length}`);
console.log(`Aggregated cost (Mar): $${totalCost.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`);
console.log('');
console.log('WorkspaceName'.padEnd(70) + 'Cost'.padStart(14) + '  AKS Cluster(s)');
console.log('-'.repeat(140));

aksLinkedWorkspaces.forEach(w => {
  const costFmt = '$' + w.cost.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
  console.log(w.workspaceName.padEnd(70) + costFmt.padStart(14) + '  ' + w.aksClusters.join(', '));
});

console.log('-'.repeat(140));
console.log('TOTAL'.padEnd(70) + ('$' + totalCost.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })).padStart(14));

// ─── Save to CSV ───
const csvOut = [
  'WorkspaceName,ResourceId,Cost,AKSCluster(s)',
  ...aksLinkedWorkspaces.map(w =>
    `"${w.workspaceName}","${w.resourceId}","${w.cost.toFixed(2)}","${w.aksClusters.join('; ')}"`
  ),
  '',
  `"TOTAL","","${totalCost.toFixed(2)}",""`
].join('\n');
fs.writeFileSync(path.join(outputDir, 'aks_linked_laws_costs.csv'), csvOut);
console.log(`\nSaved: ${outputDir}/aks_linked_laws_costs.csv`);
