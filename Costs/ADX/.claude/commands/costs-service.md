Deep-dive into a specific service's costs across all cloud providers. Provide a comprehensive breakdown.

## Context

- **ADX Cluster**: https://dataexplorer.azure.com/clusters/cistatistics.westeurope
- **Database**: SonarData
- **Key columns**: `STD_Cost` (USD), `STD_Project` (team/service), `STD_AccountName` (subscription), `STD_Environment`

## Instructions

The user provides a service/team name (or partial name). Perform a comprehensive analysis:

1. **Find the service**: Use `contains` or `has` to match `STD_Project` flexibly.
2. **Total spend**: Current month, last month, and month-over-month change.
3. **Cloud breakdown**: How much on each cloud provider.
4. **Daily trend**: Last 30 days daily spend.
5. **Cost by subscription**: Break down by `STD_AccountName`.
6. Always apply marketplace filters per provider.
7. Run queries using:
   ```
   az kusto query --cluster "https://cistatistics.westeurope.kusto.windows.net" --database "SonarData" --query "<KQL>"
   ```
8. Summarize findings with actionable insights.

## Example KQL

```kql
let serviceName = "<SERVICE>";
union
  (GCPCostsOverview(costMetric="amortized", startTime=ago(60d), endTime=now())
   | where SellerName == "Google" or ServiceDescription == "Compute Engine"
   | extend Provider="GCP"),
  (AzureCostsOverview(costMetric="amortized", startTime=ago(60d), endTime=now(), exportOrigin="commercial")
   | where PublisherType != "Marketplace"
   | extend Provider="Azure"),
  (AzureCostsOverview(costMetric="amortized", startTime=ago(60d), endTime=now(), exportOrigin="gov")
   | where PublisherType != "Marketplace"
   | extend Provider="Azure Gov"),
  (AWSCostsOverview(costMetric="amortized", startTime=ago(60d), endTime=now())
   | where BillingEntity != "AWS Marketplace"
   | extend Provider="AWS")
| where STD_Project has serviceName
| summarize
    TotalCost=round(sum(STD_Cost), 2),
    DailyAvg=round(avg(STD_Cost), 2)
  by Provider, Month=startofmonth(STD_Date)
| order by Month desc, Provider
```

## User input: $ARGUMENTS
