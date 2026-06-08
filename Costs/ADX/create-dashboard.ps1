$token = az account get-access-token --resource "35e917a9-4d95-4062-9d97-5781291353b9" --query "accessToken" -o tsv 2>$null
$headers = @{ Authorization = "Bearer $token"; "Content-Type" = "application/json" }

# IDs
$dsId        = [guid]::NewGuid().ToString()
$pageId      = [guid]::NewGuid().ToString()
$tile1Id     = [guid]::NewGuid().ToString()
$tile2Id     = [guid]::NewGuid().ToString()
$pProviderId = [guid]::NewGuid().ToString()
$pLocationId = [guid]::NewGuid().ToString()
$pTeamId     = [guid]::NewGuid().ToString()
$pSubId      = [guid]::NewGuid().ToString()
$pEnvId      = [guid]::NewGuid().ToString()

# Base union query fragment
$baseUnion = @'
union (GCPCostsOverview | extend Provider="GCP"), (AzureCostsOverview | where exportOrigin == "commercial" | extend Provider="Azure"), (AzureCostsOverview | where exportOrigin == "gov" | extend Provider="Azure Gov"), (AWSCostsOverview | extend Provider="AWS")
'@

# Tile 1 query: Total Costs by Provider
$tile1Query = @"
$baseUnion
| where Provider in (_provider) or isempty(_provider)
| where STD_Location in (_location) or isempty(_location)
| where STD_Project in (_team) or isempty(_team)
| where STD_AccountName in (_subscription) or isempty(_subscription)
| where STD_Environment in (_environment) or isempty(_environment)
| summarize TotalCost=round(sum(STD_Cost), 2) by Provider
| order by TotalCost desc
"@

# Tile 2 query: Costs by Service/Team
$tile2Query = @"
$baseUnion
| where Provider in (_provider) or isempty(_provider)
| where STD_Location in (_location) or isempty(_location)
| where STD_Project in (_team) or isempty(_team)
| where STD_AccountName in (_subscription) or isempty(_subscription)
| where STD_Environment in (_environment) or isempty(_environment)
| summarize TotalCost=round(sum(STD_Cost), 2) by STD_Project
| order by TotalCost desc
"@

# Parameter queries
$locationQuery = @"
$baseUnion
| where Provider in (_provider) or isempty(_provider)
| distinct STD_Location
| order by STD_Location asc
"@

$teamQuery = @"
$baseUnion
| where Provider in (_provider) or isempty(_provider)
| distinct STD_Project
| order by STD_Project asc
"@

$subQuery = @"
$baseUnion
| where Provider in (_provider) or isempty(_provider)
| distinct STD_AccountName
| order by STD_AccountName asc
"@

$envQuery = @"
$baseUnion
| where Provider in (_provider) or isempty(_provider)
| distinct STD_Environment
| order by STD_Environment asc
"@

$body = @{
    title = "Sriram - TestCostDashboard"
    dataSources = @(
        @{
            id = $dsId
            name = "SonarData"
            clusterUri = "https://cistatistics.westeurope.kusto.windows.net"
            database = "SonarData"
        }
    )
    pages = @(
        @{
            id = $pageId
            name = "Overview"
        }
    )
    parameters = @(
        @{
            id = $pProviderId
            name = "_provider"
            label = "Provider"
            type = "multiple-selection"
            dataType = "string"
            source = "fixed-values"
            fixedValues = @(
                @{ value = "GCP"; displayName = "GCP" }
                @{ value = "Azure"; displayName = "Azure" }
                @{ value = "AWS"; displayName = "AWS" }
                @{ value = "Azure Gov"; displayName = "Azure Gov" }
            )
            defaultValue = @("GCP", "Azure", "AWS", "Azure Gov")
            showOnPages = @($pageId)
        },
        @{
            id = $pLocationId
            name = "_location"
            label = "Location"
            type = "multiple-selection"
            dataType = "string"
            source = "query"
            dataSourceId = $dsId
            query = $locationQuery
            valueColumn = "STD_Location"
            displayNameColumn = "STD_Location"
            showOnPages = @($pageId)
        },
        @{
            id = $pTeamId
            name = "_team"
            label = "Team"
            type = "multiple-selection"
            dataType = "string"
            source = "query"
            dataSourceId = $dsId
            query = $teamQuery
            valueColumn = "STD_Project"
            displayNameColumn = "STD_Project"
            showOnPages = @($pageId)
        },
        @{
            id = $pSubId
            name = "_subscription"
            label = "Subscription"
            type = "multiple-selection"
            dataType = "string"
            source = "query"
            dataSourceId = $dsId
            query = $subQuery
            valueColumn = "STD_AccountName"
            displayNameColumn = "STD_AccountName"
            showOnPages = @($pageId)
        },
        @{
            id = $pEnvId
            name = "_environment"
            label = "Environment"
            type = "multiple-selection"
            dataType = "string"
            source = "query"
            dataSourceId = $dsId
            query = $envQuery
            valueColumn = "STD_Environment"
            displayNameColumn = "STD_Environment"
            showOnPages = @($pageId)
        }
    )
    tiles = @(
        @{
            id = $tile1Id
            title = "Total Costs by Provider"
            query = $tile1Query
            layout = @{ x = 0; y = 0; width = 12; height = 8 }
            pageId = $pageId
            visualType = "column"
            dataSourceId = $dsId
            visualOptions = @{
                xColumn = @{ type = "infer" }
                yColumns = @{ type = "infer" }
                hideLegend = $false
                xColumnTitle = "Provider"
                yColumnTitle = "Total Cost (USD)"
                multipleYAxes = @{
                    base = @{ id = "-1"; columns = @(); label = ""; yAxisMinimumValue = $null; yAxisMaximumValue = $null; yAxisScale = "linear"; horizontalLines = @() }
                    additional = @()
                }
                hideTileTitle = $false
            }
            usedParamVariables = @("_provider", "_location", "_team", "_subscription", "_environment")
        },
        @{
            id = $tile2Id
            title = "Costs by Service/Team"
            query = $tile2Query
            layout = @{ x = 0; y = 8; width = 12; height = 10 }
            pageId = $pageId
            visualType = "table"
            dataSourceId = $dsId
            visualOptions = @{
                hideTileTitle = $false
            }
            usedParamVariables = @("_provider", "_location", "_team", "_subscription", "_environment")
        }
    )
} | ConvertTo-Json -Depth 10

try {
    $r = Invoke-WebRequest -Uri "https://dashboards.kusto.windows.net/dashboards" -Headers $headers -Method POST -Body $body -ErrorAction Stop
    $result = $r.Content | ConvertFrom-Json
    Write-Host "Dashboard created successfully!"
    Write-Host "Dashboard ID: $($result.id)"
    Write-Host "URL: https://dataexplorer.azure.com/dashboards/$($result.id)"
    $result | ConvertTo-Json -Depth 3
} catch {
    Write-Host "Error: $($_.Exception.Response.StatusCode)"
    if ($_.ErrorDetails) { Write-Host $_.ErrorDetails.Message }
}
