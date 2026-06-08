Break down cloud costs by service/team (STD_Project) across all cloud providers.

## Context

- **ADX Cluster**: https://dataexplorer.azure.com/clusters/cistatistics.westeurope
- **Database**: SonarData
- **Key columns**: `STD_Cost` (USD), `STD_Project` (team/service)

## Instructions

1. Query all four providers (GCP, Azure, Azure Gov, AWS) using `union` with proper function parameters.
2. Always apply marketplace filters per provider.
3. If the user specifies a service name, filter by `STD_Project`.
4. Default time range: last 30 days.
5. Sort by total cost descending.
6. Run the query using:
   ```
   az kusto query --cluster "https://cistatistics.westeurope.kusto.windows.net" --database "SonarData" --query "<KQL>"
   ```
7. Format results clearly, highlighting the top cost contributors.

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
| take 20
```

## User input: $ARGUMENTS
