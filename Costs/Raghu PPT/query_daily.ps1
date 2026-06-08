$ErrorActionPreference = "Continue"

$token = az account get-access-token --resource "https://kusto.kusto.windows.net" --query "accessToken" -o tsv

function Run-Kql([string]$kql) {
  $body = @{ db = "SonarData"; csl = $kql } | ConvertTo-Json -Compress
  $resp = Invoke-WebRequest -Uri "https://cistatistics.westeurope.kusto.windows.net/v1/rest/query" `
    -Headers @{ Authorization = "Bearer $token"; "Content-Type" = "application/json" } `
    -Method POST -Body $body -SkipHttpErrorCheck
  if ($resp.StatusCode -ne 200) {
    Write-Output "ERROR $($resp.StatusCode): $($resp.Content)"
    return $null
  }
  return ($resp.Content | ConvertFrom-Json)
}

function DailyQuery([string]$startIso, [string]$endIso) {
  return @"
let s = datetime($startIso);
let e = datetime($endIso);
union
  (GCPCostsOverview(costMetric="amortized", startTime=s, endTime=e)
   | where SellerName == "Google" or ServiceDescription == "Compute Engine"),
  (AzureCostsOverview(costMetric="amortized", startTime=s, endTime=e, exportOrigin="commercial")
   | where PublisherType != "Marketplace" and not(ResourceId contains "Microsoft.SaaS") and not(ResourceId contains "Microsoft.Marketplace")),
  (AzureCostsOverview(costMetric="amortized", startTime=s, endTime=e, exportOrigin="gov")
   | where PublisherType != "Marketplace" and not(ResourceId contains "Microsoft.SaaS") and not(ResourceId contains "Microsoft.Marketplace")),
  (AWSCostsOverview(costMetric="amortized", startTime=s, endTime=e)
   | where BillingEntity != "AWS Marketplace")
| summarize Cost = round(sum(STD_Cost), 2) by Day = startofday(Date)
| order by Day asc
"@
}

Write-Output "=== April 1-15 daily ==="
$apr = Run-Kql (DailyQuery "2026-04-01T00:00:00Z" "2026-04-16T00:00:00Z")
if ($apr) {
  foreach ($row in $apr.Tables[0].Rows) { Write-Output ($row -join ",") }
}

Write-Output ""
Write-Output "=== May 1-15 daily ==="
$may = Run-Kql (DailyQuery "2026-05-01T00:00:00Z" "2026-05-16T00:00:00Z")
if ($may) {
  foreach ($row in $may.Tables[0].Rows) { Write-Output ($row -join ",") }
}
