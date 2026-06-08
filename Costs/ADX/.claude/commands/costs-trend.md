Show cost trends over time for cloud services. Useful for spotting increases, decreases, or anomalies.

## Context

- **ADX Cluster**: https://dataexplorer.azure.com/clusters/cistatistics.westeurope
- **Database**: SonarData
- **Key columns**: `STD_Cost` (USD), `STD_Project` (team/service)

## Instructions

1. Based on the user's request, determine:
   - Time range (default: last 90 days)
   - Granularity (daily, weekly, monthly — default: weekly)
   - Filter by cloud provider or service if specified
2. Generate a KQL query that bins costs by time period using proper function call syntax.
3. Always apply marketplace filters per provider.
4. Run the query using:
   ```
   az kusto query --cluster "https://cistatistics.westeurope.kusto.windows.net" --database "SonarData" --query "<KQL>"
   ```
5. Present results and highlight significant trends.

## Example KQL

```kql
union
  (GCPCostsOverview(costMetric="amortized", startTime=ago(90d), endTime=now())
   | where SellerName == "Google" or ServiceDescription == "Compute Engine"
   | extend Provider="GCP"),
  (AzureCostsOverview(costMetric="amortized", startTime=ago(90d), endTime=now(), exportOrigin="commercial")
   | where PublisherType != "Marketplace"
   | extend Provider="Azure"),
  (AzureCostsOverview(costMetric="amortized", startTime=ago(90d), endTime=now(), exportOrigin="gov")
   | where PublisherType != "Marketplace"
   | extend Provider="Azure Gov"),
  (AWSCostsOverview(costMetric="amortized", startTime=ago(90d), endTime=now())
   | where BillingEntity != "AWS Marketplace"
   | extend Provider="AWS")
| summarize WeeklyCost=round(sum(STD_Cost), 2) by Week=startofweek(STD_Date), Cloud=Provider
| order by Week asc, Cloud
```

## User input: $ARGUMENTS
