"""Generate the FY27 Cost Savings excel workbook from the Confluence High Confidence table."""
from datetime import date
from openpyxl import Workbook
from openpyxl.styles import Font, PatternFill, Alignment, Border, Side
from openpyxl.utils import get_column_letter

OUTPUT = r"C:\Users\sriram.vasudevan\OneDrive - UiPath\Costs\FY27_Cost_Savings_HighConfidence.xlsx"

MONTHS = [
    ("Feb-26", date(2026, 2, 1)),
    ("Mar-26", date(2026, 3, 1)),
    ("Apr-26", date(2026, 4, 1)),
    ("May-26", date(2026, 5, 1)),
    ("Jun-26", date(2026, 6, 1)),
    ("Jul-26", date(2026, 7, 1)),
    ("Aug-26", date(2026, 8, 1)),
    ("Sep-26", date(2026, 9, 1)),
    ("Oct-26", date(2026, 10, 1)),
    ("Nov-26", date(2026, 11, 1)),
    ("Dec-26", date(2026, 12, 1)),
    ("Jan-27", date(2027, 1, 1)),
]

# Each initiative: (effort, owner, end_date_str, end_date_obj_for_compare, total_savings_usd, savings_start_month_obj, note)
# Rule: Savings start the month AFTER the project end date and are spread evenly through Jan-27.
# Exceptions noted in `note` column for rows where the date range describes the savings accrual period itself
# (GCP Cleanup, AWS RDS/EKS, CastAI KF Prod) — for these we spread across the stated range.
initiatives = [
    {
        "effort": "Move all logs from LAWS to ADX",
        "owner": "Krishna Shanmugam",
        "end_date": "6/26/2026",
        "total": 1_200_000,
        "savings_start": date(2026, 7, 1),
        "savings_end": date(2027, 1, 1),
        "note": "Opportunity 217K/mo, target 175K/mo Jul-Jan; 1.05M EUR x 1.17 = $1.2M",
    },
    {
        "effort": "Conscious reduction of logs from Appinsights",
        "owner": "Service Owners / Rakesh Nalkar (drives)",
        "end_date": "6/15/2026",
        "total": 500_000,
        "savings_start": date(2026, 7, 1),
        "savings_end": date(2027, 1, 1),
        "note": "$500K is a rough estimate per Confluence",
    },
    {
        "effort": "SQL Rightsizing (Primary)",
        "owner": "Vikas Sinha",
        "end_date": "TBD",
        "total": 220_000,
        "savings_start": None,
        "savings_end": None,
        "note": "End date TBD - monthly split not allocated",
    },
    {
        "effort": "Compute reduction for Hyperscale secondary elastic pools",
        "owner": "Ishan Deep / Srikanth Bandaru",
        "end_date": "6/1/2026",
        "total": 100_000,
        "savings_start": date(2026, 6, 1),
        "savings_end": date(2027, 1, 1),
        "note": "",
    },
    {
        "effort": "SQL DB Retention policy changes [COMPLETED]",
        "owner": "Srikanth Bandaru",
        "end_date": "5/15/2026",
        "total": 200_000,
        "savings_start": date(2026, 6, 1),
        "savings_end": date(2027, 1, 1),
        "note": "Effective May 15; ~$25K-$35K MoM; spread across Jun-Jan",
    },
    {
        "effort": "GCP Cleanup",
        "owner": "Adrian Anghel",
        "end_date": "Jan 2027",
        "total": 450_000,
        "savings_start": date(2026, 6, 1),
        "savings_end": date(2027, 1, 1),
        "note": "Date range Jun-26 to Jan-27 represents savings accrual period; $75K/mo for $450K from now",
    },
    {
        "effort": "Support for baremetal (EUS -> baremetal)",
        "owner": "Bogdan Cucosel",
        "end_date": "5/31/2026",
        "total": 513_000,
        "savings_start": date(2026, 6, 1),
        "savings_end": date(2027, 1, 1),
        "note": "~4 month effort Feb-May 26; 48% saved vs Azure",
    },
    {
        "effort": "Old cluster deprecation and removal (KF V1, PLT)",
        "owner": "Paul Apetri",
        "end_date": "6/30/2026",
        "total": 180_000,
        "savings_start": date(2026, 7, 1),
        "savings_end": date(2027, 1, 1),
        "note": "Confidence Medium per Confluence",
    },
    {
        "effort": "AWS Depreciation of RDS Cloud Elements UIPath RDS & EKS",
        "owner": "Adrian Anghel / Ishan Deep",
        "end_date": "Jan 2027",
        "total": 88_000,
        "savings_start": date(2026, 6, 1),
        "savings_end": date(2027, 1, 1),
        "note": "Savings start Jun 2026 per note in Confluence; $11K/mo x 8 mo = $88K",
    },
    {
        "effort": "Azure VM Workload Modernization/Depreciation",
        "owner": "Adrian Anghel",
        "end_date": "TBD (assumed Jun 2026 start)",
        "total": 142_400,
        "savings_start": date(2026, 6, 1),
        "savings_end": date(2027, 1, 1),
        "note": "$17.8K monthly if implemented Jun-Jan 27",
    },
    {
        "effort": "Helix 1.0 - 2.0 (MLS)",
        "owner": "Paul Ciobanu / Arthur Wilcke",
        "end_date": "11/30/2026",
        "total": 600_000,
        "savings_start": date(2026, 12, 1),
        "savings_end": date(2027, 1, 1),
        "note": "Per Viorel; prioritize closing",
    },
    {
        "effort": "CastAI Savings multiple environments (KF Prod)",
        "owner": "Kubefabric & SRE / Akhil K",
        "end_date": "Jan 2027",
        "total": 72_000,
        "savings_start": date(2026, 6, 1),
        "savings_end": date(2027, 1, 1),
        "note": "KF Prod rollout; $9K/mo Jun-Jan 27; other CastAI envs already completed",
    },
    {
        "effort": "Automatic clean-up / detection of unused images + snapshots",
        "owner": "BYOS",
        "end_date": "3/31/2026",
        "total": 90_000,
        "savings_start": date(2026, 4, 1),
        "savings_end": date(2027, 1, 1),
        "note": "",
    },
    {
        "effort": "SF Testing (force clean envs within 48 hours)",
        "owner": "Rajiv Chodisetti / Sriram Vasudevan",
        "end_date": "5/31/2026",
        "total": 810_000,
        "savings_start": date(2026, 6, 1),
        "savings_end": date(2027, 1, 1),
        "note": "$90K/mo from linear forecast",
    },
]


def months_between(start: date, end_inclusive: date) -> list[date]:
    months = []
    y, m = start.year, start.month
    while (y, m) <= (end_inclusive.year, end_inclusive.month):
        months.append(date(y, m, 1))
        m += 1
        if m == 13:
            m = 1
            y += 1
    return months


def build_monthly_split(init: dict) -> dict:
    if init["savings_start"] is None:
        return {m[0]: 0 for m in MONTHS}
    active = months_between(init["savings_start"], init["savings_end"])
    per_month = init["total"] / len(active) if active else 0
    split = {}
    for label, first_of_month in MONTHS:
        split[label] = per_month if first_of_month in active else 0
    return split


wb = Workbook()
ws = wb.active
ws.title = "High Confidence FY27"

header_font = Font(bold=True, color="FFFFFF")
header_fill = PatternFill("solid", fgColor="305496")
total_fill = PatternFill("solid", fgColor="FFE699")
thin = Side(border_style="thin", color="B4B4B4")
border = Border(left=thin, right=thin, top=thin, bottom=thin)
center = Alignment(horizontal="center", vertical="center", wrap_text=True)
left = Alignment(horizontal="left", vertical="center", wrap_text=True)

base_headers = ["Effort", "Owner", "End Date", "Total FY27 Savings (USD)"]
month_labels = [m[0] for m in MONTHS]
headers = base_headers + month_labels + ["Notes"]

for col, h in enumerate(headers, start=1):
    c = ws.cell(row=1, column=col, value=h)
    c.font = header_font
    c.fill = header_fill
    c.alignment = center
    c.border = border

row_idx = 2
for init in initiatives:
    split = build_monthly_split(init)
    values = [init["effort"], init["owner"], init["end_date"], init["total"]]
    values += [split[lbl] for lbl in month_labels]
    values.append(init["note"])
    for col, v in enumerate(values, start=1):
        c = ws.cell(row=row_idx, column=col, value=v)
        c.border = border
        if col == 1 or col == 2 or col == len(headers):
            c.alignment = left
        else:
            c.alignment = center
        if col == 4:
            c.number_format = '"$"#,##0'
            c.fill = total_fill
            c.font = Font(bold=True)
        elif 5 <= col <= 4 + len(month_labels):
            c.number_format = '"$"#,##0;[Red]"$"#,##0;""'
    row_idx += 1

# Totals row
totals_row = row_idx
ws.cell(row=totals_row, column=1, value="TOTAL").font = Font(bold=True)
ws.cell(row=totals_row, column=1).alignment = left
ws.cell(row=totals_row, column=1).border = border
ws.cell(row=totals_row, column=2, value="").border = border
ws.cell(row=totals_row, column=3, value="").border = border

# Sum total column
total_col_letter = get_column_letter(4)
c = ws.cell(row=totals_row, column=4, value=f"=SUM({total_col_letter}2:{total_col_letter}{totals_row-1})")
c.number_format = '"$"#,##0'
c.font = Font(bold=True)
c.fill = total_fill
c.border = border
c.alignment = center

# Sum each monthly column
for i, _ in enumerate(month_labels):
    col_idx = 5 + i
    letter = get_column_letter(col_idx)
    c = ws.cell(row=totals_row, column=col_idx, value=f"=SUM({letter}2:{letter}{totals_row-1})")
    c.number_format = '"$"#,##0'
    c.font = Font(bold=True)
    c.fill = total_fill
    c.border = border
    c.alignment = center

# Notes col on totals row
c = ws.cell(row=totals_row, column=len(headers), value="")
c.border = border

# Column widths
ws.column_dimensions["A"].width = 50
ws.column_dimensions["B"].width = 32
ws.column_dimensions["C"].width = 16
ws.column_dimensions["D"].width = 22
for i, _ in enumerate(month_labels):
    ws.column_dimensions[get_column_letter(5 + i)].width = 13
ws.column_dimensions[get_column_letter(len(headers))].width = 60

# Row heights
ws.row_dimensions[1].height = 32
for r in range(2, totals_row + 1):
    ws.row_dimensions[r].height = 38

ws.freeze_panes = "E2"

wb.save(OUTPUT)
print(f"Wrote {OUTPUT}")
