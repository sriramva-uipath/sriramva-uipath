Detect cost anomalies and spikes — services with unusual spending patterns.

## Context

- **ADX Cluster**: https://dataexplorer.azure.com/clusters/cistatistics.westeurope
- **Database**: SonarData
- **Key columns**: `STD_Cost` (USD), `STD_Project` (team/service)

## Instructions

1. Compare recent spending (last 7 days) against baseline (prior 30 days average).
2. Always apply marketplace filters per provider.
3. Flag services where recent daily cost exceeds baseline by more than 2x or by a significant absolute amount.
4. Also look for new services that appeared recently with non-trivial spend.
5. Run the query using:
   ```
   az kusto query --cluster "https://cistatistics.westeurope.kusto.windows.net" --database "SonarData" --query "<KQL>"
   ```
6. Present anomalies sorted by severity (highest deviation first).

## Example KQL

```kql
let recentStart = ago(7d);
let baselineStart = ago(37d);
union
  (GCPCostsOverview(costMetric="amortized", startTime=baselineStart, endTime=now())
   | where SellerName == "Google" or ServiceDescription == "Compute Engine"
   | extend Provider="GCP"),
  (AzureCostsOverview(costMetric="amortized", startTime=baselineStart, endTime=now(), exportOrigin="commercial")
   | where PublisherType != "Marketplace"
   | extend Provider="Azure"),
  (AzureCostsOverview(costMetric="amortized", startTime=baselineStart, endTime=now(), exportOrigin="gov")
   | where PublisherType != "Marketplace"
   | extend Provider="Azure Gov"),
  (AWSCostsOverview(costMetric="amortized", startTime=baselineStart, endTime=now())
   | where BillingEntity != "AWS Marketplace"
   | extend Provider="AWS")
| extend Period = iff(STD_Date >= recentStart, "Recent", "Baseline")
| summarize DailyCost=sum(STD_Cost) by STD_Project, Period, Day=startofday(STD_Date)
| summarize AvgDailyCost=round(avg(DailyCost), 2) by STD_Project, Period
| evaluate pivot(Period, avg(AvgDailyCost))
| where Recent > Baseline * 1.5 or (Recent - Baseline) > 100
| extend Spike = round((Recent - Baseline) / Baseline * 100, 1)
| order by Spike desc
```

## User input: $ARGUMENTS
