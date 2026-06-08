$ErrorActionPreference = "Stop"

$kql = @'
let aprStart = datetime(2026-04-01T00:00:00Z);
let aprEnd   = datetime(2026-04-16T00:00:00Z);
let mayStart = datetime(2026-05-01T00:00:00Z);
let mayEnd   = datetime(2026-05-16T00:00:00Z);
let aprData =
  union
    (GCPCostsOverview(costMetric="amortized", startTime=aprStart, endTime=aprEnd)
     | where SellerName == "Google" or ServiceDescription == "Compute Engine"
     | extend Provider="GCP"),
    (AzureCostsOverview(costMetric="amortized", startTime=aprStart, endTime=aprEnd, exportOrigin="commercial")
     | where PublisherType != "Marketplace" and not(ResourceId contains "Microsoft.SaaS") and not(ResourceId contains "Microsoft.Marketplace")
     | extend Provider="Azure"),
    (AzureCostsOverview(costMetric="amortized", startTime=aprStart, endTime=aprEnd, exportOrigin="gov")
     | where PublisherType != "Marketplace" and not(ResourceId contains "Microsoft.SaaS") and not(ResourceId contains "Microsoft.Marketplace")
     | extend Provider="Azure Gov"),
    (AWSCostsOverview(costMetric="amortized", startTime=aprStart, endTime=aprEnd)
     | where BillingEntity != "AWS Marketplace"
     | extend Provider="AWS")
  | summarize AprCost = round(sum(STD_Cost), 2) by Provider;
let mayData =
  union
    (GCPCostsOverview(costMetric="amortized", startTime=mayStart, endTime=mayEnd)
     | where SellerName == "Google" or ServiceDescription == "Compute Engine"
     | extend Provider="GCP"),
    (AzureCostsOverview(costMetric="amortized", startTime=mayStart, endTime=mayEnd, exportOrigin="commercial")
     | where PublisherType != "Marketplace" and not(ResourceId contains "Microsoft.SaaS") and not(ResourceId contains "Microsoft.Marketplace")
     | extend Provider="Azure"),
    (AzureCostsOverview(costMetric="amortized", startTime=mayStart, endTime=mayEnd, exportOrigin="gov")
     | where PublisherType != "Marketplace" and not(ResourceId contains "Microsoft.SaaS") and not(ResourceId contains "Microsoft.Marketplace")
     | extend Provider="Azure Gov"),
    (AWSCostsOverview(costMetric="amortized", startTime=mayStart, endTime=mayEnd)
     | where BillingEntity != "AWS Marketplace"
     | extend Provider="AWS")
  | summarize MayCost = round(sum(STD_Cost), 2) by Provider;
aprData
| join kind=fullouter mayData on Provider
| project Provider = coalesce(Provider, Provider1), AprCost = coalesce(AprCost, 0.0), MayCost = coalesce(MayCost, 0.0)
| extend Delta = MayCost - AprCost, PctChange = round((MayCost - AprCost) / AprCost * 100.0, 2)
| order by AprCost desc
'@

$token = az account get-access-token --resource "https://kusto.kusto.windows.net" --query "accessToken" -o tsv
$body = @{ db = "SonarData"; csl = $kql } | ConvertTo-Json -Compress
$resp = Invoke-RestMethod -Uri "https://cistatistics.westeurope.kusto.windows.net/v1/rest/query" `
  -Headers @{ Authorization = "Bearer $token"; "Content-Type" = "application/json" } `
  -Method POST -Body $body

$cols = $resp.Tables[0].Columns | ForEach-Object { $_.ColumnName }
Write-Output "COLUMNS: $($cols -join ', ')"
Write-Output ""
Write-Output "ROWS:"
foreach ($row in $resp.Tables[0].Rows) {
  Write-Output ($row -join " | ")
}
