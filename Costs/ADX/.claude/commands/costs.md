Analyze cloud costs across all providers. The user may specify a time range, cloud provider, or service name.

## Context

- **ADX Cluster**: https://dataexplorer.azure.com/clusters/cistatistics.westeurope
- **Database**: SonarData
- **Key columns**: `STD_Cost` (USD), `STD_Project` (team/service), `STD_AccountName` (subscription), `STD_Environment`

## Function Call Syntax

All functions require `costMetric`, `startTime`, `endTime` parameters. Default to `costMetric="amortized"` and `startTime=ago(30d), endTime=now()`.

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
```

## Marketplace Filtering (always apply)

- **GCP**: `| where SellerName == "Google" or ServiceDescription == "Compute Engine"`
- **Azure / Azure Gov**: `| where PublisherType != "Marketplace"`
- **AWS**: `| where BillingEntity != "AWS Marketplace"`

## Instructions

1. Based on the user's request, determine which cloud(s) to query (default: all four including Azure Gov).
2. Generate a KQL query using `union` across the relevant cost functions with proper parameters.
3. Always apply marketplace filters per provider.
4. Default time range: last 30 days. Adjust `startTime`/`endTime` as requested.
5. Run the query using:
   ```
   az kusto query --cluster "https://cistatistics.westeurope.kusto.windows.net" --database "SonarData" --query "<KQL>"
   ```
6. Format results as a clear table or summary.

## User input: $ARGUMENTS
