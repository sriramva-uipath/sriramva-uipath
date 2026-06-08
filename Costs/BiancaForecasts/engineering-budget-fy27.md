# Engineering Budget FY27 — Reference Document

> This document covers two scopes:
> - **4 cloud vendors** (Azure, Azure Gov, AWS, GCP) — the scope owned and forecasted by Engineering
> - **Full scope** (4 cloud vendors + OEM Licenses + Support) — the total picture as tracked in the Finance file
>
> Unless explicitly stated, numbers refer to the 4 cloud vendors only.

---

# PART 1 — Financials

## TL;DR

**4 cloud vendors (Azure, Azure Gov, AWS, GCP):**
Engineering's FY27 cloud hosting forecast totals **$92.3M** (net of savings and expansions), against a Finance FY27 budget of **$89.4M** — a gap of **+$3.0M (+3.3%)**. The first 4 months (Feb–May 2026) came in at **$31.4M**. A **$6.2M savings program** reduces the gap; without it the overage would be **$9.1M**.

**Full scope (4 vendors + OEM + Support):**
The Finance fixed budget for the full year is **$104.9M**. The Finance original forecast is **$111.0M**, already **$6.1M over the fixed budget**. The engineering-updated forecast brings this to **$115.2M** — **+$4.3M above the Finance forecast** and **+$10.4M above the fixed budget**. Q1 FY27 alone already showed a **$3.65M overage** ($2.65M from the 4 cloud vendors, $1M from OEMs).

---

## Glossary

| Term | Definition |
|---|---|
| FY27 | Fiscal Year 2027 — February 2026 to January 2027 (12 months) |
| CoR - Cloud / COGS | Cost of Revenue — cloud costs directly tied to production environments |
| R&D | Research & Development — cloud costs for development and testing environments |
| S&M | Sales & Marketing — cloud costs for presales and sales environments |
| Non-COGS | R&D + S&M combined |
| OEM | Cloud OEM Licenses — tracked separately from cloud hosting, not in engineering forecast |
| Support | Cloud Support costs — tracked separately, not in engineering forecast |
| MoM | Month-over-month |
| Engineering forecast | The forecast built by the Engineering Cost Control team (Bianca Duminica) |
| Finance budget | The FY27 budget set by the Finance team at the start of the fiscal year |
| Finance forecast | The rolling forecast maintained by Finance throughout the year |

---

## Key Facts at a Glance

### Scope 1 — 4 Cloud Vendors (Azure, Azure Gov, AWS, GCP)

| | Value |
|---|---|
| **Period** | Feb 2026 – Jan 2027 (FY27) |
| **Actuals total (Feb–May 2026)** | $31,416,302 |
| **Base forecast total (Jun–Jan 27)** | $64,406,300 |
| **Savings pipeline** | −$6,185,606 |
| **Expansion plans** | +$2,676,800 |
| **FY27 Engineering net total** | $92,313,796 |
| **Finance FY27 fixed budget — 4 vendors** | $89,353,733 |
| **Gap: Engineering over Finance fixed budget** | +$2,960,063 (+3.3%) — savings of $6.2M reduce this; without them the overage would be $9,145,669 |
| **PCI new regions (US & Japan) included in forecast** | $1,700,000 |
| **Q1 FY27 overage — 4 vendors** | $2,650,000 |

### Scope 2 — Full Scope (4 vendors + OEM Licenses + Support)

| | Value | Source cell |
|---|---|---|
| **Finance FY27 fixed budget — full scope** | $104,857,913 | BS |
| **Finance original FY27 forecast** | $110,968,449 | BG2 in Expense By Vendor |
| **Engineering-updated FY27 forecast** | $115,240,100 | BG2 in Expense By Vendor_BD |
| **Gap: Engineering forecast vs Finance forecast** | +$4,271,651 | |
| **Gap: Engineering forecast vs Finance fixed budget** | +$10,382,187 | |
| **Q1 FY27 total overage** | $3,650,000 ($2.65M cloud + $1M OEM) | |

> The full-scope fixed budget ($104,857,913) covers: CoR Cloud Hosting, R&D Cloud Hosting, S&M Cloud Hosting, Cloud OEM (Licenses), Cloud Support. The ~$15.5M difference between full scope ($104.9M) and 4-vendor scope ($89.4M) represents OEM and Support. Exact breakdown of OEM vs Support is not available in this document.

---

## Forecast Methodology

The engineering forecast is built on:

- **1% month-over-month growth** applied to May 2026 actuals as the baseline
- **Day-count normalization** — adjusting for months with 30 vs 31 days to avoid overstating shorter months
- **Vendor scope:** Azure, Azure Gov, AWS, GCP only — OEM and Support are not forecasted by Engineering

> ⚠️ **Methodology difference vs Finance budget — do not compare line by line**
>
> The engineering forecast applies 1% MoM growth uniformly across all vendors and cost categories. The Finance FY27 budget used different assumptions:
> - **CoR - Cloud (COGS):** +13% year-over-year growth over FY26 actuals
> - **R&D and S&M (non-COGS):** total decrease of $1M vs FY26
>
> The gap of +$2,960,063 does not directly indicate overspending — it reflects different starting assumptions.

---

## Full Year Forecast Data

### Full Year View — Actuals (Feb–May) + Forecast (Jun–Jan) — 4 cloud vendors

> Feb–May = actuals. Jun–Jan = engineering forecast. Savings and expansions apply to forecast months only.

| | Feb-26 | Mar-26 | Apr-26 | May-26 | Jun-26 | Jul-26 | Aug-26 | Sep-26 | Oct-26 | Nov-26 | Dec-26 | Jan-27 | **FY Total** |
|---|---|---|---|---|---|---|---|---|---|---|---|---|---|
| Azure | $4,829,399 | $5,438,156 | $5,694,388 | $5,340,950 | $5,220,348 | $5,448,303 | $5,502,786 | $5,378,530 | $5,613,392 | $5,486,638 | $5,726,221 | $5,783,484 | **$65,462,595** |
| Azure Gov | $394,002 | $448,061 | $454,440 | $398,614 | $389,613 | $406,626 | $410,692 | $401,419 | $418,947 | $409,487 | $427,368 | $431,642 | **$4,990,912** |
| AWS | $473,556 | $768,507 | $822,095 | $655,551 | $640,748 | $668,728 | $675,415 | $660,164 | $688,991 | $673,433 | $702,839 | $709,868 | **$8,139,894** |
| GCP | $1,412,921 | $1,393,672 | $1,497,405 | $1,394,585 | $1,363,094 | $1,422,616 | $1,436,842 | $1,404,397 | $1,465,723 | $1,432,626 | $1,495,184 | $1,510,136 | **$17,229,202** |
| **Total** | **$7,109,878** | **$8,048,396** | **$8,468,328** | **$7,789,700** | **$7,613,804** | **$7,946,273** | **$8,025,736** | **$7,844,509** | **$8,187,053** | **$8,002,184** | **$8,351,613** | **$8,435,129** | **$95,822,602** |
| Savings | — | — | — | — | −$289,325 | −$543,183 | −$669,683 | −$922,683 | −$940,183 | −$940,183 | −$940,183 | −$940,183 | **−$6,185,606** |
| Expansions | — | — | — | — | +$279,600 | +$279,600 | +$299,600 | +$399,600 | +$399,600 | +$299,600 | +$419,600 | +$299,600 | **+$2,676,800** |
| **Net total** | **$7,109,878** | **$8,048,396** | **$8,468,328** | **$7,789,700** | **$7,604,079** | **$7,682,690** | **$7,655,653** | **$7,321,426** | **$7,646,470** | **$7,361,601** | **$7,831,030** | **$7,794,546** | **$92,313,796** |

### Top 5 Savings Initiatives

The $6.2M savings pipeline is made up of 16 initiatives. The top 5 by impact:

| Initiative | FY27 Saving | Starts |
|---|---|---|
| Helix 1.0 → 2.0 (MLS) | $1,225,000 | Oct-26 |
| Move all logs LAWS → ADX | $1,200,003 | Jul-26 |
| SF Testing — force clean envs <48h | $810,000 | Jun-26 (running) |
| Baremetal EUS + Hetzner migration | $524,400 | Aug-26 |
| Conscious reduction of AppInsights logs | $500,003 | Jul-26 |

> Savings ramp: $289K/mo (Jun) → $543K (Jul) → $670K (Aug) → $922K (Sep) → $940K/mo from Oct onwards.

### Finance Fixed Budget by vendor and quarter — 4 cloud vendors only

> Scope: CoR, R&D, S&M for Azure, Azure Gov, AWS, GCP. Total = $89,353,733. Does **not** include OEM or Support. This is a subset of the full-scope Finance budget ($104,857,913).

| Vendor | Category | Q1'27 | Q2'27 | Q3'27 | Q4'27 | FY27 Plan |
|---|---|---|---|---|---|---|
| Azure | CoR | $9,862,771 | $11,002,072 | $11,356,978 | $11,914,578 | $44,136,399 |
| Azure Gov | CoR | $920,113 | $902,672 | $858,791 | $920,787 | $3,602,364 |
| AWS | CoR | $794,203 | $793,709 | $780,781 | $853,280 | $3,221,973 |
| GCP | CoR | $1,259,836 | $1,424,058 | $1,276,068 | $1,326,716 | $5,286,678 |
| Azure | R&D | $4,605,200 | $4,507,108 | $6,580,701 | $5,459,707 | $21,152,717 |
| Azure Gov | R&D | $644,042 | $476,331 | $659,033 | $549,741 | $2,329,146 |
| AWS | R&D | $1,098,617 | $832,568 | $1,117,141 | $963,426 | $4,011,752 |
| GCP | R&D | $1,075,636 | $802,137 | $751,505 | $583,834 | $3,213,111 |
| Azure | S&M | $631,605 | $535,931 | $491,861 | $480,524 | $2,139,921 |
| GCP | S&M | $84,131 | $66,446 | $57,367 | $51,728 | $259,673 |
| **TOTAL** | | **$20,976,154** | **$21,343,032** | **$23,930,226** | **$23,104,321** | **$89,353,733** |

---

## Anticipated Questions & Answers

**Q: What is the total Engineering cloud hosting forecast for FY27?**
A: $92,313,796 net of savings and expansions, covering Feb 2026 – Jan 2027. This covers the 4 cloud vendors only (Azure, Azure Gov, AWS, GCP).

**Q: How does the Engineering forecast compare to the Finance fixed budget for the 4 cloud vendors?**
A: Engineering is +$2,960,063 (+3.3%) over the Finance FY27 fixed budget of $89,353,733. The gap is partly driven by different methodology assumptions (1% MoM vs 13% COGS growth / −$1M non-COGS) and by the inclusion of $1.7M for PCI new regions. The $6.2M savings pipeline reduces the gap — without it the overage would be $9,145,669.

**Q: How does the full-scope Engineering-updated forecast compare to the Finance forecast and fixed budget?**
A: The engineering-updated forecast for the full scope (cell BG2 in Expense By Vendor_BD) is $115,240,100 — $4,271,651 above the Finance original forecast ($110,968,449) and $10,382,187 above the Finance fixed budget ($104,857,913). Q1 FY27 already showed a $3.65M overage ($2.65M from the 4 cloud vendors, $1M from OEMs).

**Q: What is the monthly run rate in the forecast?**
A: Net forecast for the 4 vendors ranges from $7.3M (Sep-26, lowest after savings ramp) to $7.9M (Dec-26), averaging ~$7.6M/month.

**Q: How do savings ramp up over time?**
A: Savings grow from $289K in Jun-26 to $940K/month from Oct-26 onwards, totalling $6.2M for the forecast period. The top 2 initiatives (Helix 1.0→2.0 and log migration to ADX) account for $2.4M of the total.

**Q: What costs are not covered by the Engineering forecast?**
A: OEM (Licenses) and Support are not forecasted by Engineering. They account for approximately $15.5M of the $104.9M full-scope Finance fixed budget.

---

# PART 2 — Files & Technical Reference

## Source Files

| File | Description |
|---|---|
| `Engineering_Forecast_FY27_BD.xlsx` | Engineering forecast workbook — source of all engineering forecast numbers |
| `Hosting_vWorking_June Forecast FY27_FinanceOriginal.xlsx` | Original Finance file — **not modified**, kept as reference |
| `Hosting_vWorking_June Forecast FY27_BD.xlsx` | Copy of Finance file **updated with engineering forecast values** — this is the file to share with Raghu |

### File relationships

```
Engineering_Forecast_FY27_BD.xlsx
  └── Full Year Forecast sheet (vendor totals Jun-26 to Jan-27)
        └── feeds into ──▶ Hosting_vWorking_June Forecast FY27_BD.xlsx
                              (Expense By Vendor_BD sheet, purple cells AI:AP)

Hosting_vWorking_June Forecast FY27_FinanceOriginal.xlsx
  └── used as base ──▶ Hosting_vWorking_June Forecast FY27_BD.xlsx
                          (all non-purple cells are unchanged Finance values)
```

---

## How to Read the Hosting Files

Both files share the same column structure. `Hosting_vWorking_June Forecast FY27_BD.xlsx` differs from the original **only in columns AI:AP**, where the forecast for Jun 2026–Jan 2027 has been replaced with engineering values for Azure, Azure Gov, AWS, GCP, and Hetzner.

| Column(s) | Content |
|---|---|
| AE:AH | Actuals — Feb 2026 to May 2026 |
| AI:AP | Forecast — Jun 2026 to Jan 2027 ← **engineering values in BD file** |
| BG | Total FY27 forecast (actuals + forecast) |
| BO | Q1 fixed budget (Finance, set at start of FY27) |
| BP | Q2 fixed budget (Finance, set at start of FY27) |
| BQ | Q3 fixed budget (Finance, set at start of FY27) |
| BR | Q4 fixed budget (Finance, set at start of FY27) |
| BS | Full FY27 fixed budget — full scope including OEM and Support |

### How the vendor forecast was split across cost categories

Since the engineering forecast produces a single total per vendor, it was distributed across CoR, R&D, and S&M using **percentage splits calculated from May 2026 actuals** in the Finance file. Hetzner forecast is based on the approved budget request from Bogdan Cucosel / Sriram.

| Category | Vendor | Split % |
|---|---|---|
| CoR - Cloud | Azure | 66.09% |
| CoR - Cloud | Azure Gov | 58.17% |
| CoR - Cloud | AWS | 52.10% |
| CoR - Cloud | GCP | 69.77% |
| R&D | Azure | 30.55% |
| R&D | Azure Gov | 41.83% |
| R&D | AWS | 47.90% |
| R&D | GCP | 28.67% |
| S&M | Azure | 3.36% |
| S&M | GCP | 1.56% |

> Note: Azure Gov and AWS have no S&M allocation — their forecast is split between CoR and R&D only.

### Purple cells — engineering forecast ranges in Expense By Vendor_BD

Cells with **purple fill (#A561E4) and white italic font** identify every cell overridden with engineering values. This colour is unique across the workbook.

| Range | Category | Description |
|---|---|---|
| AI6:AP9 | CoR - Cloud | Azure, Azure Gov, AWS, GCP — Jun-26 to Jan-27, split by % above |
| AI13:AP16 | R&D | Azure, Azure Gov, AWS, GCP — same period, same logic |
| AI18:AP18 | R&D Hetzner | Approved budget from Bogdan Cucosel / Sriram |
| AI28:AP29 | S&M | Azure, GCP — Jun-26 to Jan-27, split by % above |
| BG6:BG9 | CoR - Cloud | FY27 annual totals (SUMIFS across forecast columns) |
| BG13:BG16 | R&D | FY27 annual totals |
| BG18 | R&D Hetzner | FY27 annual total |
| BG28:BG29 | S&M | FY27 annual totals |

---

**Q: Which file should be used for the CTO discussion?**
A: `Hosting_vWorking_June Forecast FY27_BD.xlsx` — the Finance file updated with engineering forecast values, showing both Finance's original plan and Engineering's updated forecast in a single file.

---

*Document maintained by: Bianca Duminica — Engineering Cost Control*
*Last updated: June 2026*
