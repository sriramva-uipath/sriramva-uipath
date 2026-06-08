// Paginate Resource Graph to get all LAWS with customerId
const { execSync } = require('child_process');
const fs = require('fs');

const all = [];
let skipToken = null;
const query = "resources | where type =~ 'microsoft.operationalinsights/workspaces' | project name, id=tolower(id), customerId=tostring(properties.customerId), subscriptionId | order by id asc";

while (true) {
  const args = ['graph', 'query', '-q', `"${query}"`, '--first', '1000', '-o', 'json'];
  if (skipToken) args.push('--skip-token', skipToken);
  const cmd = 'az ' + args.join(' ');
  const resp = execSync(cmd, { encoding: 'utf-8', maxBuffer: 100 * 1024 * 1024 });
  const data = JSON.parse(resp);
  all.push(...data.data);
  console.log(`Fetched: ${all.length}`);
  if (!data.skip_token) break;
  skipToken = data.skip_token;
}
fs.writeFileSync('all_workspaces.json', JSON.stringify(all, null, 2));
console.log(`Total: ${all.length}, saved to all_workspaces.json`);
