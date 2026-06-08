# ADX Cloud Costs Analysis

## Database

- **Cluster**: `https://cistatistics.westeurope.kusto.windows.net`
- **Database**: `SonarData`
- **Web UI**: https://dataexplorer.azure.com/clusters/cistatistics.westeurope/databases/SonarData

## Cost Functions

All functions require `costMetric`, `startTime`, and `endTime` parameters. Always use `costMetric="amortized"` (or the `costMetric` variable if on a dashboard).

| Function | Provider | Call Syntax |
|----------|----------|-------------|
| `GCPCostsOverview` | GCP | `GCPCostsOverview(costMetric="amortized", startTime=start, endTime=end)` |
| `AzureCostsOverview` | Azure | `AzureCostsOverview(costMetric="amortized", startTime=start, endTime=end, exportOrigin="commercial")` |
| `AzureCostsOverview` | Azure Gov | `AzureCostsOverview(costMetric="amortized", startTime=start, endTime=end, exportOrigin="gov")` |
| `AWSCostsOverview` | AWS | `AWSCostsOverview(costMetric="amortized", startTime=start, endTime=end)` |

## Marketplace Filtering

Always filter out Marketplace costs. Every cost query in this project must apply these filters:
- **GCP**: `| where SellerName == "Google" or ServiceDescription == "Compute Engine"` (inclusive — keeps only Google-sold SKUs and Compute Engine, drops Marketplace resellers)
- **Azure / Azure Gov**: `| where PublisherType != "Marketplace" and not(ResourceId contains "Microsoft.SaaS") and not(ResourceId contains "Microsoft.Marketplace")`
- **AWS**: `| where BillingEntity != "AWS Marketplace"`

## Standard Union Pattern

```kql
union
  (GCPCostsOverview(costMetric="amortized", startTime=ago(30d), endTime=now())
   | where SellerName == "Google" or ServiceDescription == "Compute Engine"
   | extend Provider="GCP"),
  (AzureCostsOverview(costMetric="amortized", startTime=ago(30d), endTime=now(), exportOrigin="commercial")
   | where PublisherType != "Marketplace" and not(ResourceId contains "Microsoft.SaaS") and not(ResourceId contains "Microsoft.Marketplace")
   | extend Provider="Azure"),
  (AzureCostsOverview(costMetric="amortized", startTime=ago(30d), endTime=now(), exportOrigin="gov")
   | where PublisherType != "Marketplace" and not(ResourceId contains "Microsoft.SaaS") and not(ResourceId contains "Microsoft.Marketplace")
   | extend Provider="Azure Gov"),
  (AWSCostsOverview(costMetric="amortized", startTime=ago(30d), endTime=now())
   | where BillingEntity != "AWS Marketplace"
   | extend Provider="AWS")
```

## Standardized Columns

All functions expose `STD_` prefixed columns for cross-cloud analysis:
- `STD_Cost` — Cost in USD (always use this)
- `STD_Project` — Team or service responsible for the cost
- `STD_AccountName` — Subscription / account name
- `STD_Environment` — Environment (prod, dev, etc.)

## Dashboard

- **Dashboard ID**: `eb1d3525-80d1-4f95-8dd4-41739729f0a5`
- **URL**: https://dataexplorer.azure.com/dashboards/eb1d3525-80d1-4f95-8dd4-41739729f0a5
- **Dashboard API**: `https://dashboards.kusto.windows.net/dashboards`
- **Auth resource**: `35e917a9-4d95-4062-9d97-5781291353b9`

### Dashboard Parameters
| Parameter | Variable | Type |
|-----------|----------|------|
| Time Range | `_startTime` / `_endTime` | duration |
| Cost Metric | `costMetric` | single-select (amortized, actual) |
| Provider | `_provider` | multi-select (GCP, Azure, AWS, Azure Gov) |
| Team | `_team` | multi-select (STD_Project) |
| Subscription | `_subscription` | multi-select (STD_AccountName) |
| Environment | `_environment` | multi-select (STD_Environment) |

## Running KQL Queries

The `az kusto` CLI extension is for ARM management only — it has no `query` subcommand. Hit the data-plane REST endpoint directly:

```powershell
$token = az account get-access-token --resource "https://kusto.kusto.windows.net" --query "accessToken" -o tsv
$body = @{ db = "SonarData"; csl = "<KQL>" } | ConvertTo-Json
Invoke-RestMethod -Uri "https://cistatistics.westeurope.kusto.windows.net/v1/rest/query" `
  -Headers @{ Authorization = "Bearer $token"; "Content-Type" = "application/json" } `
  -Method POST -Body $body
```

Results are in `.Tables[0].Rows` (array of arrays); column names are in `.Tables[0].Columns[].ColumnName`.

## Available Slash Commands

- `/costs [query]` — General cost overview across all clouds
- `/costs-by-service [service]` — Breakdown by service/team
- `/costs-trend [service/cloud]` — Cost trends over time
- `/costs-compare [what to compare]` — Compare periods, clouds, or services
- `/costs-top [N]` — Top cost contributors
- `/costs-anomaly` — Detect spending anomalies and spikes
- `/costs-service <name>` — Deep-dive into a specific service
