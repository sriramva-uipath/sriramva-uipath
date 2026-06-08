Compare cloud costs between time periods, cloud providers, or services.

## Context

- **ADX Cluster**: https://dataexplorer.azure.com/clusters/cistatistics.westeurope
- **Database**: SonarData
- **Key columns**: `STD_Cost` (USD), `STD_Project` (team/service)

## Instructions

1. Determine the comparison type from the user's request:
   - **Period vs period**: e.g., this month vs last month, this week vs last week
   - **Cloud vs cloud**: e.g., GCP vs Azure vs AWS vs Azure Gov breakdown
   - **Service vs service**: compare specific STD_Project values
2. Generate the appropriate KQL query with proper function call syntax.
3. Always apply marketplace filters per provider.
4. Calculate absolute and percentage differences.
5. Run the query using:
   ```
   az kusto query --cluster "https://cistatistics.westeurope.kusto.windows.net" --database "SonarData" --query "<KQL>"
   ```
6. Present results in a comparison table showing both values and the delta.

## Example KQL (month-over-month)

```kql
let thisMonth = startofmonth(now());
let lastMonth = startofmonth(datetime_add('month', -1, now()));
let endLastMonth = startofmonth(now());
union
  (GCPCostsOverview(costMetric="amortized", startTime=lastMonth, endTime=now())
   | where SellerName == "Google" or ServiceDescription == "Compute Engine"
   | extend Provider="GCP"),
  (AzureCostsOverview(costMetric="amortized", startTime=lastMonth, endTime=now(), exportOrigin="commercial")
   | where PublisherType != "Marketplace"
   | extend Provider="Azure"),
  (AzureCostsOverview(costMetric="amortized", startTime=lastMonth, endTime=now(), exportOrigin="gov")
   | where PublisherType != "Marketplace"
   | extend Provider="Azure Gov"),
  (AWSCostsOverview(costMetric="amortized", startTime=lastMonth, endTime=now())
   | where BillingEntity != "AWS Marketplace"
   | extend Provider="AWS")
| extend Period = iff(STD_Date >= thisMonth, "Current", "Previous")
| summarize Cost=round(sum(STD_Cost), 2) by Period, STD_Project
| evaluate pivot(Period, sum(Cost))
| extend Delta = Current - Previous, PctChange = round((Current - Previous) / Previous * 100, 1)
| order by Delta desc
```

## User input: $ARGUMENTS
