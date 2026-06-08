#!/bin/bash
# Fetch April 2026 LAWS ingestion costs across all subscriptions
# Uses Azure Cost Management Query API at subscription scope

set -u
OUT_DIR="C:/Users/sriram.vasudevan/OneDrive - UiPath/Costs/laws_analysis"
TMP_DIR="/tmp/laws_costs_april"
mkdir -p "$TMP_DIR"

QUERY_BODY='{
  "type": "ActualCost",
  "timeframe": "Custom",
  "timePeriod": {
    "from": "2026-04-01T00:00:00+00:00",
    "to": "2026-04-30T23:59:59+00:00"
  },
  "dataset": {
    "granularity": "None",
    "aggregation": {
      "totalCost": {"name": "Cost", "function": "Sum"}
    },
    "grouping": [
      {"type": "Dimension", "name": "ResourceId"}
    ],
    "filter": {
      "dimensions": {
        "name": "ResourceType",
        "operator": "In",
        "values": ["Microsoft.OperationalInsights/workspaces", "microsoft.operationalinsights/workspaces"]
      }
    }
  }
}'

echo "$QUERY_BODY" > /tmp/cost_query.json

# Get all subscription IDs
mapfile -t SUBS < <(az account list --query "[].id" -o tsv)
echo "Total subscriptions: ${#SUBS[@]}"

# Output combined CSV
COMBINED="$OUT_DIR/april_2026_laws_costs.csv"
echo "ResourceId,Cost,Currency,SubscriptionId" > "$COMBINED"

i=0
for sub in "${SUBS[@]}"; do
  i=$((i+1))
  echo "[$i/${#SUBS[@]}] Querying $sub..."
  resp=$(az rest --method post \
    --url "https://management.azure.com/subscriptions/$sub/providers/Microsoft.CostManagement/query?api-version=2024-08-01" \
    --body @/tmp/cost_query.json 2>&1)
  if [[ "$resp" == *"error"* && "$resp" != *'"error":null'* ]]; then
    echo "  ERROR for $sub" >&2
    echo "$resp" > "$TMP_DIR/error_$sub.json"
    continue
  fi
  echo "$resp" > "$TMP_DIR/sub_$sub.json"
  # Extract rows: each row is [cost, resourceid, currency]
  echo "$resp" | node -e "
    const data = JSON.parse(require('fs').readFileSync(0, 'utf-8'));
    const rows = data?.properties?.rows || [];
    rows.forEach(r => {
      const cost = r[0];
      const rid = r[1];
      const cur = r[2];
      console.log('\"' + rid + '\",' + cost + ',' + cur + ',$sub');
    });
  " >> "$COMBINED"
done

echo "Done. Output: $COMBINED"
wc -l "$COMBINED"
