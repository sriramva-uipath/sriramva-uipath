$ErrorActionPreference = "Continue"
$token = az account get-access-token --resource "https://kusto.kusto.windows.net" --query "accessToken" -o tsv

function Run-Kql([string]$kql) {
  $body = @{ db = "SonarData"; csl = $kql } | ConvertTo-Json -Compress
  $resp = Invoke-WebRequest -Uri "https://cistatistics.westeurope.kusto.windows.net/v1/rest/query" `
    -Headers @{ Authorization = "Bearer $token"; "Content-Type" = "application/json" } `
    -Method POST -Body $body -SkipHttpErrorCheck
  if ($resp.StatusCode -ne 200) { Write-Output "ERROR $($resp.StatusCode): $($resp.Content)"; return $null }
  return ($resp.Content | ConvertFrom-Json)
}

$kql = @'
let aprS = datetime(2026-04-01T00:00:00Z);
let aprE = datetime(2026-04-16T00:00:00Z);
let mayS = datetime(2026-05-01T00:00:00Z);
let mayE = datetime(2026-05-16T00:00:00Z);
let apr =
  union
    (GCPCostsOverview(costMetric="amortized", startTime=aprS, endTime=aprE)
     | where (SellerName == "Google" or ServiceDescription == "Compute Engine") and Date < aprE
     | extend Provider="GCP"),
    (AzureCostsOverview(costMetric="amortized", startTime=aprS, endTime=aprE, exportOrigin="commercial")
     | where PublisherType != "Marketplace" and not(ResourceId contains "Microsoft.SaaS") and not(ResourceId contains "Microsoft.Marketplace") and Date < aprE
     | extend Provider="Azure"),
    (AzureCostsOverview(costMetric="amortized", startTime=aprS, endTime=aprE, exportOrigin="gov")
     | where PublisherType != "Marketplace" and not(ResourceId contains "Microsoft.SaaS") and not(ResourceId contains "Microsoft.Marketplace") and Date < aprE
     | extend Provider="Azure Gov"),
    (AWSCostsOverview(costMetric="amortized", startTime=aprS, endTime=aprE)
     | where BillingEntity != "AWS Marketplace" and Date < aprE
     | extend Provider="AWS")
  | summarize AprCost = round(sum(STD_Cost), 2) by Provider;
let may =
  union
    (GCPCostsOverview(costMetric="amortized", startTime=mayS, endTime=mayE)
     | where (SellerName == "Google" or ServiceDescription == "Compute Engine") and Date < mayE
     | extend Provider="GCP"),
    (AzureCostsOverview(costMetric="amortized", startTime=mayS, endTime=mayE, exportOrigin="commercial")
     | where PublisherType != "Marketplace" and not(ResourceId contains "Microsoft.SaaS") and not(ResourceId contains "Microsoft.Marketplace") and Date < mayE
     | extend Provider="Azure"),
    (AzureCostsOverview(costMetric="amortized", startTime=mayS, endTime=mayE, exportOrigin="gov")
     | where PublisherType != "Marketplace" and not(ResourceId contains "Microsoft.SaaS") and not(ResourceId contains "Microsoft.Marketplace") and Date < mayE
     | extend Provider="Azure Gov"),
    (AWSCostsOverview(costMetric="amortized", startTime=mayS, endTime=mayE)
     | where BillingEntity != "AWS Marketplace" and Date < mayE
     | extend Provider="AWS")
  | summarize MayCost = round(sum(STD_Cost), 2) by Provider;
apr
| join kind=fullouter may on Provider
| project Provider = coalesce(Provider, Provider1), AprCost = coalesce(AprCost, 0.0), MayCost = coalesce(MayCost, 0.0)
| extend Delta = MayCost - AprCost, PctChange = round((MayCost - AprCost) / AprCost * 100.0, 2)
| order by AprCost desc
'@

$r = Run-Kql $kql
if ($r) {
  Write-Output "=== Per-provider, Apr 1-15 vs May 1-15 ==="
  Write-Output ($r.Tables[0].Columns | ForEach-Object { $_.ColumnName }) -join ","
  foreach ($row in $r.Tables[0].Rows) { Write-Output ($row -join " | ") }
}
