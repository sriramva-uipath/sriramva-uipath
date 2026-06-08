param(
    [string]$DashboardId = "eb1d3525-80d1-4f95-8dd4-41739729f0a5",
    [string]$JsonPath = "$PSScriptRoot\dashboard.json"
)

$token = az account get-access-token --resource "35e917a9-4d95-4062-9d97-5781291353b9" --query "accessToken" -o tsv 2>$null
$headers = @{ Authorization = "Bearer $token"; "Content-Type" = "application/json" }
$base = "https://dashboards.kusto.windows.net/dashboards/$DashboardId"

$eTag = (Invoke-RestMethod -Uri $base -Headers $headers -Method GET).eTag
Write-Host "Current eTag: $eTag"

$body = Get-Content $JsonPath -Raw | ConvertFrom-Json
$body | Add-Member -NotePropertyName "eTag" -NotePropertyValue $eTag -Force
$json = $body | ConvertTo-Json -Depth 30

$r = Invoke-WebRequest -Uri $base -Headers $headers -Method PUT -Body $json -SkipHttpErrorCheck
if ($r.StatusCode -eq 200) {
    $result = $r.Content | ConvertFrom-Json
    Write-Host "Updated. New eTag: $($result.eTag); Tiles: $($result.tiles.Count); Parameters: $($result.parameters.Count)"
    Write-Host "URL: https://dataexplorer.azure.com/dashboards/$DashboardId"
} else {
    Write-Host "Failed: $($r.StatusCode)"
    Write-Host $r.Content
}
