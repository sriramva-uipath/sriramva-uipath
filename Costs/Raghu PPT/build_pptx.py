"""Build Q4 FY26 vs Q1 FY27 cost increases deck from Confluence page 90694943470."""
from pptx import Presentation
from pptx.util import Inches, Pt, Emu
from pptx.dml.color import RGBColor
from pptx.enum.shapes import MSO_SHAPE
from pptx.enum.text import PP_ALIGN, MSO_ANCHOR
from pptx.chart.data import CategoryChartData
from pptx.enum.chart import XL_CHART_TYPE, XL_LEGEND_POSITION, XL_LABEL_POSITION
from pptx.oxml.ns import qn
from copy import deepcopy
from lxml import etree

# UiPath-ish palette
UIPATH_ORANGE = RGBColor(0xFA, 0x45, 0x16)
HEADER_BG = RGBColor(0x1F, 0x2A, 0x44)
HEADER_FG = RGBColor(0xFF, 0xFF, 0xFF)
ROW_ALT_BG = RGBColor(0xF4, 0xF6, 0xFA)
ROW_BG = RGBColor(0xFF, 0xFF, 0xFF)
TEXT_DARK = RGBColor(0x1F, 0x2A, 0x44)
TEXT_MUTED = RGBColor(0x55, 0x60, 0x77)
ACCENT_LINE = RGBColor(0xFA, 0x45, 0x16)
CALLOUT_BG = RGBColor(0xFF, 0xF4, 0xEC)
CALLOUT_BORDER = RGBColor(0xFA, 0x45, 0x16)

prs = Presentation()
prs.slide_width = Inches(13.333)
prs.slide_height = Inches(7.5)

BLANK = prs.slide_layouts[6]


def add_title_bar(slide, title, subtitle=None):
    # Accent bar
    bar = slide.shapes.add_shape(MSO_SHAPE.RECTANGLE, Inches(0.5), Inches(0.35), Inches(0.12), Inches(0.55))
    bar.fill.solid()
    bar.fill.fore_color.rgb = ACCENT_LINE
    bar.line.fill.background()

    tb = slide.shapes.add_textbox(Inches(0.75), Inches(0.25), Inches(12.0), Inches(0.7))
    tf = tb.text_frame
    tf.margin_left = 0
    tf.margin_right = 0
    tf.margin_top = 0
    tf.margin_bottom = 0
    tf.word_wrap = True
    p = tf.paragraphs[0]
    r = p.add_run()
    r.text = title
    r.font.size = Pt(28)
    r.font.bold = True
    r.font.color.rgb = TEXT_DARK
    if subtitle:
        tb2 = slide.shapes.add_textbox(Inches(0.75), Inches(0.85), Inches(12.0), Inches(0.35))
        tf2 = tb2.text_frame
        tf2.margin_left = 0
        tf2.word_wrap = True
        p2 = tf2.paragraphs[0]
        r2 = p2.add_run()
        r2.text = subtitle
        r2.font.size = Pt(13)
        r2.font.color.rgb = TEXT_MUTED


def add_footer(slide, text):
    tb = slide.shapes.add_textbox(Inches(0.5), Inches(7.15), Inches(12.3), Inches(0.3))
    tf = tb.text_frame
    tf.margin_left = 0
    tf.margin_top = 0
    p = tf.paragraphs[0]
    r = p.add_run()
    r.text = text
    r.font.size = Pt(9)
    r.font.italic = True
    r.font.color.rgb = TEXT_MUTED


def style_table(table, header_rows=1, font_size=10, header_font_size=11,
                header_bg=HEADER_BG, header_fg=HEADER_FG,
                alt_bg=ROW_ALT_BG, base_bg=ROW_BG):
    """Apply a clean banded look to a python-pptx Table."""
    n_rows = len(table.rows)
    n_cols = len(table.columns)
    for r_idx in range(n_rows):
        for c_idx in range(n_cols):
            cell = table.cell(r_idx, c_idx)
            cell.margin_left = Inches(0.08)
            cell.margin_right = Inches(0.08)
            cell.margin_top = Inches(0.04)
            cell.margin_bottom = Inches(0.04)
            cell.vertical_anchor = MSO_ANCHOR.MIDDLE
            is_header = r_idx < header_rows
            cell.fill.solid()
            if is_header:
                cell.fill.fore_color.rgb = header_bg
            else:
                cell.fill.fore_color.rgb = alt_bg if (r_idx - header_rows) % 2 else base_bg
            for para in cell.text_frame.paragraphs:
                for run in para.runs:
                    run.font.size = Pt(header_font_size if is_header else font_size)
                    run.font.color.rgb = header_fg if is_header else TEXT_DARK
                    run.font.bold = is_header
                    run.font.name = "Calibri"


def set_cell(cell, text, bold=False, align=PP_ALIGN.LEFT, color=None, size=None):
    cell.text = ""  # clear default
    tf = cell.text_frame
    tf.word_wrap = True
    p = tf.paragraphs[0]
    p.alignment = align
    r = p.add_run()
    r.text = text if text is not None else ""
    r.font.bold = bold
    if color is not None:
        r.font.color.rgb = color
    if size is not None:
        r.font.size = Pt(size)


def fmt_money(v):
    if v is None or v == "":
        return ""
    return f"${v:,.0f}"


# =========================================================
# SLIDE 1 — Cloud hosting only (AWS, Azure, Azure Gov, GCP)
# =========================================================
slide1 = prs.slides.add_slide(BLANK)
add_title_bar(
    slide1,
    "FY26 Q4 vs FY27 Q1 — Cloud Hosting Costs",
    "Hosting only (AWS, Azure, Azure Gov, GCP). Excludes OEM licenses and support.",
)

headers = ["Provider", "FY26Q4 E360", "FY27Q1 E360 Actuals", "FY27Q1 Finance Actuals",
           "FY27Q1 Budget", "Diff (Finance Actuals − Budget)", "Quick comments"]

# hosting-only rows. Azure Finance Actuals stripped of $1,725,390 OEMs (→ 15,961,941).
# Azure Budget stripped of $1,373,253 OEMs (→ 15,099,576).
rows = [
    ("AWS", 1384765.12, 1719048, 2066658, 1892819,
     "Finance Actuals include AWS Marketplace costs for Claude (see note below)."),
    ("Azure", 15884292.76, 16183854.85, 15961941, 15099576,
     "Hosting-only (Finance Actuals 17,687,331 less OEM licenses 1,725,390)."),
    ("Azure Gov", 1170106.63, 1218014.12, 1262523, 1564155, ""),
    ("GCP", 3701011.32, 4199926.25, 4337978, 2419603,
     "MLS COGS (~$1.21M) — Q2 expected to remain high; $1.225M savings expected H2 FY27. Azure→GCP migration ran long, double-spend."),
]

total_fy26q4 = sum(r[1] for r in rows)
total_e360 = sum(r[2] for r in rows)
total_finance = sum(r[3] for r in rows)
total_budget = sum(r[4] for r in rows)

rows.append(("Total (hosting only)", total_fy26q4, total_e360, total_finance, total_budget, ""))

n_rows = 1 + len(rows)
n_cols = len(headers)
tbl_left = Inches(0.5)
tbl_top = Inches(1.4)
tbl_width = Inches(12.3)
tbl_height = Inches(4.0)
shape = slide1.shapes.add_table(n_rows, n_cols, tbl_left, tbl_top, tbl_width, tbl_height)
table = shape.table

# Column widths
col_widths = [Inches(1.25), Inches(1.45), Inches(1.65), Inches(1.7), Inches(1.45), Inches(1.95), Inches(2.85)]
for i, w in enumerate(col_widths):
    table.columns[i].width = w

for i, h in enumerate(headers):
    set_cell(table.cell(0, i), h, bold=True, align=PP_ALIGN.CENTER)

for r_idx, row in enumerate(rows, start=1):
    provider, c1, c2, c3, c4, comment = row
    is_total = provider.startswith("Total")
    set_cell(table.cell(r_idx, 0), provider, bold=is_total)
    set_cell(table.cell(r_idx, 1), fmt_money(c1), align=PP_ALIGN.RIGHT, bold=is_total)
    set_cell(table.cell(r_idx, 2), fmt_money(c2), align=PP_ALIGN.RIGHT, bold=is_total)
    set_cell(table.cell(r_idx, 3), fmt_money(c3), align=PP_ALIGN.RIGHT, bold=is_total)
    set_cell(table.cell(r_idx, 4), fmt_money(c4), align=PP_ALIGN.RIGHT, bold=is_total)
    diff = c3 - c4 if (c3 and c4) else None
    diff_txt = f"${diff:+,.0f}" if diff is not None else ""
    diff_color = None
    if diff is not None:
        diff_color = RGBColor(0xC0, 0x39, 0x2B) if diff > 0 else RGBColor(0x1E, 0x88, 0x4F)
    set_cell(table.cell(r_idx, 5), diff_txt, align=PP_ALIGN.RIGHT, color=diff_color, bold=is_total)
    set_cell(table.cell(r_idx, 6), comment, size=9)

style_table(table, font_size=10, header_font_size=11)

# Highlight total row
for c in range(n_cols):
    cell = table.cell(n_rows - 1, c)
    cell.fill.solid()
    cell.fill.fore_color.rgb = RGBColor(0xE6, 0xEC, 0xF5)
    for p in cell.text_frame.paragraphs:
        for r in p.runs:
            r.font.bold = True
            r.font.color.rgb = TEXT_DARK

# AWS callout box
callout_top = Inches(5.6)
callout = slide1.shapes.add_shape(MSO_SHAPE.ROUNDED_RECTANGLE, Inches(0.5), callout_top, Inches(12.3), Inches(1.35))
callout.fill.solid()
callout.fill.fore_color.rgb = CALLOUT_BG
callout.line.color.rgb = CALLOUT_BORDER
callout.line.width = Pt(1.25)
callout.shadow.inherit = False
tf = callout.text_frame
tf.margin_left = Inches(0.2)
tf.margin_right = Inches(0.2)
tf.margin_top = Inches(0.12)
tf.margin_bottom = Inches(0.12)
tf.word_wrap = True
p = tf.paragraphs[0]
p.alignment = PP_ALIGN.LEFT
r = p.add_run()
r.text = "Note on AWS FY27Q1 Finance Actuals"
r.font.bold = True
r.font.size = Pt(13)
r.font.color.rgb = UIPATH_ORANGE
p2 = tf.add_paragraph()
r2 = p2.add_run()
r2.text = ("Finance is reporting $2,066,658 for AWS in FY27Q1. That figure includes AWS Marketplace charges for Claude, "
           "which are not part of E360 hosting actuals — AWS hosting alone is $1,719,048 in E360. The gap reflects Claude "
           "consumption billed through the AWS Marketplace, not an increase in baseline hosting spend.")
r2.font.size = Pt(11)
r2.font.color.rgb = TEXT_DARK

add_footer(slide1, "Source: Confluence — Q4 2026 vs Q1 2027 Cost increases (page 90694943470)")


# =========================================================
# SLIDE 2 — OEM (Licenses) costs
# =========================================================
slide2 = prs.slides.add_slide(BLANK)
add_title_bar(
    slide2,
    "OEM Licenses — FY27 Q1",
    "Marketplace / third-party license spend, separated from cloud hosting.",
)

oem_headers = ["OEM Vendor", "FY27Q1 Finance Actuals", "FY27Q1 Budget", "Variance vs Budget"]
oem_rows = [
    ("Azure (marketplace)", 1725390, 1373253),
    ("Prosper Ops",         321004,  0),
    ("OpenAI (OAI)",        247669,  0),
    ("Linux Foundation",    19669,   71667),
    ("Other / unallocated", 4020992 - (1725390 + 321004 + 247669 + 19669),
                            2053921 - (1373253 + 0 + 0 + 71667)),
    ("Total OEM",           4020992, 2053921),
]

n_rows = 1 + len(oem_rows)
n_cols = len(oem_headers)
shape2 = slide2.shapes.add_table(n_rows, n_cols, Inches(0.5), Inches(1.5), Inches(8.5), Inches(3.0))
t2 = shape2.table
widths = [Inches(2.6), Inches(2.1), Inches(1.9), Inches(1.9)]
for i, w in enumerate(widths):
    t2.columns[i].width = w

for i, h in enumerate(oem_headers):
    set_cell(t2.cell(0, i), h, bold=True, align=PP_ALIGN.CENTER)

for r_idx, (vendor, actual, budget) in enumerate(oem_rows, start=1):
    is_total = vendor.startswith("Total")
    variance = actual - budget
    var_color = RGBColor(0xC0, 0x39, 0x2B) if variance > 0 else (RGBColor(0x1E, 0x88, 0x4F) if variance < 0 else None)
    set_cell(t2.cell(r_idx, 0), vendor, bold=is_total)
    set_cell(t2.cell(r_idx, 1), fmt_money(actual), align=PP_ALIGN.RIGHT, bold=is_total)
    set_cell(t2.cell(r_idx, 2), fmt_money(budget), align=PP_ALIGN.RIGHT, bold=is_total)
    set_cell(t2.cell(r_idx, 3), f"${variance:+,.0f}", align=PP_ALIGN.RIGHT, color=var_color, bold=is_total)

style_table(t2, font_size=11, header_font_size=12)
for c in range(n_cols):
    cell = t2.cell(n_rows - 1, c)
    cell.fill.solid()
    cell.fill.fore_color.rgb = RGBColor(0xE6, 0xEC, 0xF5)
    for p in cell.text_frame.paragraphs:
        for r in p.runs:
            r.font.bold = True
            r.font.color.rgb = TEXT_DARK

# Right-hand commentary — software-licenses framing
box = slide2.shapes.add_shape(MSO_SHAPE.ROUNDED_RECTANGLE, Inches(9.2), Inches(1.5), Inches(3.7), Inches(5.4))
box.fill.solid()
box.fill.fore_color.rgb = CALLOUT_BG
box.line.color.rgb = CALLOUT_BORDER
box.line.width = Pt(1.25)
box.shadow.inherit = False
tf = box.text_frame
tf.margin_left = Inches(0.2)
tf.margin_right = Inches(0.2)
tf.margin_top = Inches(0.18)
tf.margin_bottom = Inches(0.18)
tf.word_wrap = True
p = tf.paragraphs[0]
r = p.add_run()
r.text = "$1.1M over on software licenses"
r.font.bold = True
r.font.size = Pt(14)
r.font.color.rgb = UIPATH_ORANGE

p_sub = tf.add_paragraph()
r_sub = p_sub.add_run()
r_sub.text = "Three drivers, none of them budgeted:"
r_sub.font.italic = True
r_sub.font.size = Pt(10)
r_sub.font.color.rgb = TEXT_MUTED
p_sub.space_after = Pt(4)

drivers = [
    ("Snowflake",
     "Consumption ran higher than planned — 48% YoY increase in Q1."),
    ("OpenAI Consumption contract",
     "Budget miss. Team had only planned for cost in Q4'27. Per Tammy, they expected an offset elsewhere in software spend — but no favorability is visible across any other software license."),
    ("ProsperOps",
     "New tool that generates savings on cloud hosting; we pay 6% of those savings as a fee. Wasn't budgeted for."),
]
for name, desc in drivers:
    p_h = tf.add_paragraph()
    r_h = p_h.add_run()
    r_h.text = "• " + name
    r_h.font.bold = True
    r_h.font.size = Pt(11)
    r_h.font.color.rgb = TEXT_DARK
    p_h.space_after = Pt(2)

    p_d = tf.add_paragraph()
    r_d = p_d.add_run()
    r_d.text = "   " + desc
    r_d.font.size = Pt(10)
    r_d.font.color.rgb = TEXT_DARK
    p_d.space_after = Pt(6)

# Sub-note on the table
sub = slide2.shapes.add_textbox(Inches(0.5), Inches(4.7), Inches(8.5), Inches(2.0))
stf = sub.text_frame
stf.word_wrap = True
sp = stf.paragraphs[0]
sr = sp.add_run()
sr.text = "Reading the table"
sr.font.bold = True
sr.font.size = Pt(12)
sr.font.color.rgb = TEXT_DARK
sp2 = stf.add_paragraph()
sr2 = sp2.add_run()
sr2.text = ("Finance reports total OEM licenses of $4.02M in FY27Q1 against a $2.05M budget — $1.97M over in aggregate. "
            "Of that variance, ~$1.1M sits in the software-licenses bucket (Other/unallocated row, plus the unbudgeted "
            "Prosper Ops and OpenAI lines that are broken out above for visibility). Azure marketplace ($1.73M) is "
            "marketplace-hosting spend rather than a software license and is reported separately from hosting on Slide 1.")
sr2.font.size = Pt(11)
sr2.font.color.rgb = TEXT_MUTED

add_footer(slide2, "Source: Confluence — Q4 2026 vs Q1 2027 Cost increases (page 90694943470)")


# =========================================================
# SLIDE 3 — Top 10 services driving the increase
# =========================================================
slide3 = prs.slides.add_slide(BLANK)
add_title_bar(
    slide3,
    "Top 10 Services Driving the FY26Q4 → FY27Q1 Increase",
    "Ranked by $ increase. Combines Service Attributions and Attribution-by-Account-Names (the 'Not set' bucket).",
)

# Top 10 by $ increase, regardless of source. Each entry:
# (service/account, source_label, increase, per_day, owner, eta, notes)
top10_rows = [
    ("service fabric",              "Service",  426421, 5187.40, "Rajiv Chodisetti", "May 31, 2026",
     "Increased testing for Act 2 services (documented)."),
    ("LLM Gateway GCP",             "Account",  280172, 3286.00, "Dragos Velcea",    "",
     "COGS increase is backed by actual usage growth — does not translate directly to revenue (most usage is on unlicensed tiers)."),
    ("Reinfer",                     "Account",  204304, 2402.76, "Jakob Calero",     "Aug 31, 2026",
     "Discussed as part of MLS move. See CV → MLS Migration Report."),
    ("llm ops",                     "Service",  112516, 1308.06, "Joseph Mar",       "May 29, 2026",
     "Telemetry now >70% of service cost; reduction work in flight."),
    ("communications mining",       "Service",  109662, 1312.04, "Jakob Calero",     "May 31, 2027",
     "Moved to App Insights for logging; log-reduction prioritized."),
    ("uipath-ml — GCP",             "Account",   89769, 1292.14, "Andrei Sili",      "",
     "GPU usage on GCP reservations for ML dev. H100s near-saturated; not expected to drop."),
    ("sqlfabric",                   "Service",   85060, 1071.45, "",                 "",
     "Costs shifted from services to a centralized service; per-service re-attribution TBD."),
    ("security",                    "Service",   73280,  946.03, "",                 "",
     "Annual renewal of email phishing / malware provider — marketplace purchase billed yearly."),
    ("kubefabric",                  "Service",   63403, 2006.43, "",                 "Mar 31, 2026",
     "GPU bug, Integration Services logging, unified-region scaleups on demand. Already fixed."),
    ("ephemeral testing environment","Service",  51848,  618.86, "",                 "",
     "SF testing for Act 2 services; some usage tags to SF, some to ETE."),
]

svc_headers = ["#", "Service / Account", "Increase ($)", "Increase / day ($)", "Owner", "ETA", "Notes"]
n_rows = 1 + len(top10_rows) + 1   # header + rows + total
n_cols = len(svc_headers)

shape3 = slide3.shapes.add_table(
    n_rows, n_cols,
    Inches(0.3), Inches(1.35),
    Inches(12.7), Inches(5.5),
)
t3 = shape3.table
widths = [Inches(0.4), Inches(2.25), Inches(1.2), Inches(1.3),
          Inches(1.95), Inches(1.05), Inches(4.55)]
for i, w in enumerate(widths):
    t3.columns[i].width = w

for i, h in enumerate(svc_headers):
    set_cell(t3.cell(0, i), h, bold=True, align=PP_ALIGN.CENTER)

total_inc = 0
for i, row in enumerate(top10_rows, start=1):
    name, _source, inc, per_day, dri, eta, note = row
    total_inc += inc
    set_cell(t3.cell(i, 0), str(i), align=PP_ALIGN.CENTER, bold=True)
    set_cell(t3.cell(i, 1), name, bold=True)
    set_cell(t3.cell(i, 2), f"${inc:,.0f}", align=PP_ALIGN.RIGHT)
    set_cell(t3.cell(i, 3), f"${per_day:,.2f}", align=PP_ALIGN.RIGHT)
    set_cell(t3.cell(i, 4), dri)
    set_cell(t3.cell(i, 5), eta)
    set_cell(t3.cell(i, 6), note)

# Total row
total_row_idx = n_rows - 1
set_cell(t3.cell(total_row_idx, 0), "", align=PP_ALIGN.CENTER)
set_cell(t3.cell(total_row_idx, 1), "Top 10 total", bold=True)
set_cell(t3.cell(total_row_idx, 2), f"${total_inc:,.0f}", align=PP_ALIGN.RIGHT, bold=True)
set_cell(t3.cell(total_row_idx, 3), "", align=PP_ALIGN.RIGHT)
set_cell(t3.cell(total_row_idx, 4), "")
set_cell(t3.cell(total_row_idx, 5), "")
set_cell(t3.cell(total_row_idx, 6), "")

style_table(t3, font_size=10, header_font_size=11)

# Color the total row
for c in range(n_cols):
    cell = t3.cell(total_row_idx, c)
    cell.fill.solid()
    cell.fill.fore_color.rgb = RGBColor(0xE6, 0xEC, 0xF5)
    for para in cell.text_frame.paragraphs:
        for run in para.runs:
            run.font.bold = True
            run.font.color.rgb = TEXT_DARK

# Footer
add_footer(
    slide3,
    "Source: Confluence — Q4 2026 vs Q1 2027 Cost increases — Service Attributions + Attribution by Account Names. "
    "The 'Not set' service-attribution bucket is broken down via account-name drilldown.",
)


# =========================================================
# SLIDE 4 — May 1–15 trend vs April 1–15 (steadied)
# =========================================================
# Source: ADX SonarData, amortized cost, marketplace-filtered.
# Per-provider (Apr 1–15 vs May 1–15)
trend_providers = [
    # (provider, apr_cost, may_cost)
    ("Azure",     2789501.26, 2672017.84),
    ("GCP",        734812.95,  671212.12),
    ("AWS",        410641.15,  244886.54),
    ("Azure Gov",  194061.37,  192223.99),
]
apr_total = sum(p[1] for p in trend_providers)
may_total = sum(p[2] for p in trend_providers)

# Daily series (Date, Cost) from ADX, days 1..15
apr_daily = [344849.50, 286517.49, 274545.79, 252214.77, 245591.40, 278397.79,
             298219.34, 292165.27, 281080.28, 272644.17, 251870.21, 244391.31,
             270136.91, 270369.32, 266023.15]
may_daily = [309608.41, 235368.38, 233010.54, 251472.27, 256882.18, 263982.77,
             256303.49, 250468.71, 230273.42, 226785.03, 246132.36, 276663.87,
             248297.35, 243543.99, 251547.72]
assert len(apr_daily) == 15 and len(may_daily) == 15

slide4 = prs.slides.add_slide(BLANK)
add_title_bar(
    slide4,
    "May 1–15 vs April 1–15 — Cost Trend Has Steadied",
    "Daily amortized spend (all providers, marketplace-filtered). Source: ADX SonarData.",
)

# --- Line chart: daily totals Apr vs May ---
chart_data = CategoryChartData()
chart_data.categories = [f"Day {i+1}" for i in range(15)]
chart_data.add_series("Apr 1–15", apr_daily)
chart_data.add_series("May 1–15", may_daily)

chart_left = Inches(0.4)
chart_top = Inches(1.35)
chart_width = Inches(8.2)
chart_height = Inches(4.4)
chart_shape = slide4.shapes.add_chart(
    XL_CHART_TYPE.LINE, chart_left, chart_top, chart_width, chart_height, chart_data
)
chart = chart_shape.chart
chart.has_title = True
chart.chart_title.text_frame.text = "Daily cost — first 15 days of the month"
for para in chart.chart_title.text_frame.paragraphs:
    for run in para.runs:
        run.font.size = Pt(12)
        run.font.bold = True
        run.font.color.rgb = TEXT_DARK
chart.has_legend = True
chart.legend.position = XL_LEGEND_POSITION.BOTTOM
chart.legend.include_in_layout = False

# Color the series — Apr muted gray, May orange
plot = chart.plots[0]
series = plot.series
apr_series = series[0]
may_series = series[1]
apr_series.format.line.color.rgb = RGBColor(0x9A, 0xA0, 0xA6)
apr_series.format.line.width = Pt(2.0)
may_series.format.line.color.rgb = UIPATH_ORANGE
may_series.format.line.width = Pt(2.5)

# Tweak value axis number format
val_axis = chart.value_axis
val_axis.tick_labels.number_format = '"$"#,##0'
val_axis.tick_labels.font.size = Pt(9)
chart.category_axis.tick_labels.font.size = Pt(9)

# --- Per-provider comparison table on the right ---
tbl_left = Inches(8.8)
tbl_top = Inches(1.4)
tbl_width = Inches(4.3)
tbl_height = Inches(2.5)

trend_headers = ["Provider", "Apr 1–15", "May 1–15", "Δ ($)", "Δ (%)"]
trend_rows = []
for prov, a, m in trend_providers:
    delta = m - a
    pct = (m - a) / a * 100.0 if a else 0.0
    trend_rows.append((prov, a, m, delta, pct))
total_delta = may_total - apr_total
total_pct = (may_total - apr_total) / apr_total * 100.0
trend_rows.append(("Total", apr_total, may_total, total_delta, total_pct))

n_rows = 1 + len(trend_rows)
n_cols = len(trend_headers)
t4_shape = slide4.shapes.add_table(n_rows, n_cols, tbl_left, tbl_top, tbl_width, tbl_height)
t4 = t4_shape.table
widths = [Inches(1.05), Inches(0.95), Inches(0.95), Inches(0.75), Inches(0.6)]
for i, w in enumerate(widths):
    t4.columns[i].width = w
for i, h in enumerate(trend_headers):
    set_cell(t4.cell(0, i), h, bold=True, align=PP_ALIGN.CENTER)

for r_idx, (prov, a, m, d, p) in enumerate(trend_rows, start=1):
    is_total = prov == "Total"
    set_cell(t4.cell(r_idx, 0), prov, bold=is_total)
    set_cell(t4.cell(r_idx, 1), fmt_money(a), align=PP_ALIGN.RIGHT, bold=is_total)
    set_cell(t4.cell(r_idx, 2), fmt_money(m), align=PP_ALIGN.RIGHT, bold=is_total)
    d_color = RGBColor(0xC0, 0x39, 0x2B) if d > 0 else RGBColor(0x1E, 0x88, 0x4F)
    set_cell(t4.cell(r_idx, 3), f"${d:+,.0f}", align=PP_ALIGN.RIGHT, color=d_color, bold=is_total)
    set_cell(t4.cell(r_idx, 4), f"{p:+.1f}%", align=PP_ALIGN.RIGHT, color=d_color, bold=is_total)

style_table(t4, font_size=10, header_font_size=11)
for c in range(n_cols):
    cell = t4.cell(n_rows - 1, c)
    cell.fill.solid()
    cell.fill.fore_color.rgb = RGBColor(0xE6, 0xEC, 0xF5)
    for para in cell.text_frame.paragraphs:
        for run in para.runs:
            run.font.bold = True
            run.font.color.rgb = TEXT_DARK

# --- Takeaway callout (right column, under table) ---
box = slide4.shapes.add_shape(MSO_SHAPE.ROUNDED_RECTANGLE, Inches(8.8), Inches(4.05), Inches(4.3), Inches(2.9))
box.fill.solid()
box.fill.fore_color.rgb = CALLOUT_BG
box.line.color.rgb = CALLOUT_BORDER
box.line.width = Pt(1.25)
box.shadow.inherit = False
tf = box.text_frame
tf.margin_left = Inches(0.18)
tf.margin_right = Inches(0.18)
tf.margin_top = Inches(0.14)
tf.margin_bottom = Inches(0.14)
tf.word_wrap = True
p = tf.paragraphs[0]
r = p.add_run()
r.text = "Takeaway"
r.font.bold = True
r.font.size = Pt(13)
r.font.color.rgb = UIPATH_ORANGE

avg_apr = apr_total / 15.0
avg_may = may_total / 15.0
bullets = [
    f"Total spend across the same 15-day window is ${apr_total:,.0f} → ${may_total:,.0f}, "
    f"a change of ${total_delta:+,.0f} ({total_pct:+.1f}%).",
    f"Daily run-rate softened from ~${avg_apr:,.0f}/day in April to ~${avg_may:,.0f}/day in May.",
    "Azure (-4.2%) and Azure Gov (-1.0%) are flat. GCP (-8.7%) is trending slightly down — MLS/GCP migration tailwinds.",
    "AWS dropped 40% (-$166K) on amortized, marketplace-filtered spend — driving the bulk of the QoQ improvement.",
    "After the Q4→Q1 step-up shown on the prior slides, the curve has settled — no new daily spikes through May 15.",
]
for b in bullets:
    para = tf.add_paragraph()
    run = para.add_run()
    run.text = "• " + b
    run.font.size = Pt(10)
    run.font.color.rgb = TEXT_DARK
    para.space_after = Pt(4)

# --- Footer with source link ---
add_footer(
    slide4,
    "Source: ADX SonarData (cluster cistatistics.westeurope) — amortized cost, GCP/Azure/Azure Gov/AWS with marketplace filters. "
    "Dashboard: eb1d3525-80d1-4f95-8dd4-41739729f0a5.",
)


# Save — fall back to a versioned name if the primary file is locked (open in PowerPoint).
import os, time
out = r"C:\Users\sriram.vasudevan\OneDrive - UiPath\Costs\Raghu PPT\Q4FY26_vs_Q1FY27_Cost_Increases.pptx"
try:
    prs.save(out)
    print(f"Wrote: {out}")
except PermissionError:
    alt = out.replace(".pptx", f"_v{time.strftime('%H%M%S')}.pptx")
    prs.save(alt)
    print(f"Primary file locked. Wrote: {alt}")
