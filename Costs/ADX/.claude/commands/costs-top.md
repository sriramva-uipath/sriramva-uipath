Find the top cost contributors — services, resources, or categories driving the most spend.

## Context

- **ADX Cluster**: https://dataexplorer.azure.com/clusters/cistatistics.westeurope
- **Database**: SonarData
- **Key columns**: `STD_Cost` (USD), `STD_Project` (team/service)

## Instructions

1. Determine the grouping dimension from the user's request:
   - By service/team (`STD_Project`) — default
   - By cloud provider
   - By any other available STD_ column
2. Default: top 10 over the last 30 days.
3. Always apply marketplace filters per provider.
4. Show percentage of total spend alongside absolute costs.
5. Run the query using:
   ```
   az kusto query --cluster "https://cistatistics.westeurope.kusto.windows.net" --database "SonarData" --query "<KQL>"
   ```
6. Present as a ranked table with cumulative percentage to show concentration.

## Example KQL

```kql
union
  (GCPCostsOverview(costMetric="amortized", startTime=ago(30d), endTime=now())
   | where SellerName == "Google" or ServiceDescription == "Compute Engine"
   | extend Provider="GCP"),
  (AzureCostsOverview(costMetric="amortized", startTime=ago(30d), endTime=now(), exportOrigin="commercial")
   | where PublisherType != "Marketplace"
   | extend Provider="Azure"),
  (AzureCostsOverview(costMetric="amortized", startTime=ago(30d), endTime=now(), exportOrigin="gov")
   | where PublisherType != "Marketplace"
   | extend Provider="Azure Gov"),
  (AWSCostsOverview(costMetric="amortized", startTime=ago(30d), endTime=now())
   | where BillingEntity != "AWS Marketplace"
   | extend Provider="AWS")
| summarize TotalCost=round(sum(STD_Cost), 2) by STD_Project
| order by TotalCost desc
| take 10
| as T
| extend GrandTotal = toscalar(T | summarize sum(TotalCost))
| extend PctOfTotal = round(TotalCost / GrandTotal * 100, 1)
```

## User input: $ARGUMENTS
