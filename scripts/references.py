"""Generate reference files from the same measures used in browser models."""

import csv
import json
import re
from pipeline import ROOT, DATA, RAW
from measures import METRICS


def reference(slug):
    name = slug.replace("-", "_")
    metrics = METRICS[slug]
    data = json.loads((DATA / f"{slug}.json").read_text()) if slug in NEW else None
    with (RAW / f"{slug}.csv").open() as f:
        fields = next(csv.reader(f))
    dims = data["dimensions"] if data else fields[:2]
    nums = fields[len(dims) :]
    axis = {
        "india-trade": "partner",
        "nyc-taxi": "borough",
        "owid-energy": "country",
        "worldbank-fiscal": "country",
    }.get(slug) or next(
        (x for x in dims if x not in ("year", "month", "decade", "period")), dims[0]
    )
    paths = {}

    def write(path, body):
        (ROOT / path).write_text(body.strip() + "\n")
        return path

    def expressions(aggregate, divide, alias):
        result = []
        for key, (label, num, den, scale, unit, note) in metrics.items():
            a = aggregate(num)
            expr = divide(f"{scale} * {a}", aggregate(den)) if den else a
            result.append(alias(key, label, expr))
        return result

    first = next(iter(metrics))
    main = metrics[first][1]
    r = ",\n  ".join(
        expressions(
            lambda x: f"sum({x})",
            lambda a, b: f"if ({b} > 0) ({a}) / {b} else NA_real_",
            lambda k, label, e: f"{k} = {e}",
        )
    )
    # Evaluate against an immutable input so dplyr aliases cannot mask columns.
    r = re.sub(r"sum\((\w+)\)", r"sum(facts$\1)", r)
    checks = ""
    if data:
        checks = "\n".join(
            f"stopifnot(isTRUE(all.equal(sum(facts${x}), {v}, tolerance=1e-7)))"
            for x, v in data["audit"]["totals"].items()
        )
    paths["Python"] = [f"scripts/build_{slug}.py", "scripts/pipeline.py"]
    paths["R"] = [
        write(
            f"scripts/r/analyze_{slug}.R",
            f'''
# Run the Python build first, then run from the repository root.
library(dplyr)
facts <- read.csv("raw_data/{slug}.csv", na.strings = "", check.names = FALSE)
stopifnot(!anyNA(facts), !anyDuplicated(facts[c({", ".join(json.dumps(d) for d in dims)})]))
{checks}
headline <- summarise(facts,
  {r})
print(as.data.frame(headline), digits = 12)
# Machine-readable parity check against the dashboard model.
if (nzchar(Sys.getenv("KPI_OUT"))) write.csv(headline, file.path(Sys.getenv("KPI_OUT"), "{slug}.csv"), row.names=FALSE)
# Exploratory variation in {main} across {axis} groups at the exported grain.
# The interval describes the mean group total, not individual observations.
groups <- facts |> group_by({axis}) |> summarise(amount = sum({main}), .groups = "drop")
if (nrow(groups) > 1 && sd(groups$amount) > 0) print(t.test(groups$amount)$conf.int)
''',
        )
    ]
    sql = ",\n  ".join(
        expressions(
            lambda x: f"SUM(`{x}`)",
            lambda a, b: f"try_divide({a}, {b})",
            lambda k, label, e: f"{e} AS `{label}`",
        )
    )
    schema = ", ".join(f"`{x}` " + ("STRING" if x in dims else "DOUBLE") for x in fields)
    quality = " AND ".join(f"`{x}` IS NOT NULL" for x in fields)
    sums = ",\n        ".join(f'F.sum("{x}").alias("{x}")' for x in nums)
    paths["Databricks"] = [
        write(
            f"bi/databricks/{slug}_lakehouse.py",
            f'''
# Databricks notebook source
# Lakeflow Python pipeline. Set target catalog analytics, schema portfolio.
# Upload the Python extract to the incoming Unity Catalog volume.
import dlt
from pyspark.sql import functions as F

# COMMAND ----------
@dlt.table(name="{name}_bronze")
def bronze():
    return (spark.read.option("header", True).option("multiLine", True)
            .option("escape", '"').schema("{schema}")
            .csv("/Volumes/analytics/portfolio/incoming/{slug}.csv"))

# COMMAND ----------
@dlt.table(name="{name}_silver")
@dlt.expect_or_drop("complete_{name}", "{quality}")
def silver():
    return dlt.read("{name}_bronze").dropDuplicates({dims!r})

# COMMAND ----------
@dlt.table(name="{name}_gold", cluster_by=["{axis}"])
def gold():
    return dlt.read("{name}_silver").groupBy(*{dims!r}).agg(
        {sums})
''',
        ),
        write(
            f"bi/databricks/{slug}_dbsql.sql",
            f"""
-- Run after the pipeline. Use a managed Delta table for a clustered serving copy.
CREATE OR REPLACE TABLE analytics.portfolio.{name}_report
USING DELTA CLUSTER BY (`{axis}`) AS
SELECT * FROM analytics.portfolio.{name}_gold;

SELECT
  {sql}
FROM analytics.portfolio.{name}_report;

SELECT `{axis}`,
  {sql}
FROM analytics.portfolio.{name}_report
GROUP BY `{axis}` ORDER BY 2 DESC;
""",
        ),
    ]
    types = ", ".join(
        '{"' + x + '", ' + ("type text" if x in dims else "type number") + "}" for x in fields
    )
    pq = f'''// Create a text parameter FolderPath ending in a directory separator.
// Load the result as Facts.
let
    Source = Csv.Document(File.Contents(FolderPath & "{slug}.csv"), [Delimiter=",", Encoding=65001, QuoteStyle=QuoteStyle.Csv]),
    Headers = Table.PromoteHeaders(Source, [PromoteAllScalars=true]),
    Typed = Table.TransformColumnTypes(Headers, {{{types}}}, "en-US")
in
    Typed'''
    excel = "\n".join(
        expressions(
            lambda x: f"SUM(Facts[{x}])",
            lambda a, b: f'IFERROR(({a})/{b},"")',
            lambda k, label, e: f"{label}\n={e}",
        )
    )
    paths["Excel"] = [
        write(
            f"bi/excel/{slug}.txt",
            f"""
{pq}

Excel 365 · use number format for rates already multiplied by 100
{excel}

A2 · {axis} list
=SORT(UNIQUE(Facts[{axis}]))
B2 · {main} by {axis}
=SUMIFS(Facts[{main}],Facts[{axis}],A2#)
D2 · enter a value from A2#, then in E2
=XLOOKUP(D2,A2#,B2#,"No match")
""",
        )
    ]
    dax = "\n\n".join(
        expressions(
            lambda x: f"SUM(Facts[{x}])",
            lambda a, b: f"DIVIDE({a}, {b})",
            lambda k, label, e: f"KPI {label} = {e}",
        )
    )
    primary = "KPI " + metrics[first][0]
    date = (
        "DATE(VALUE(Facts[year]), 1, 1)"
        if "year" in dims
        else "DATE(VALUE(LEFT(Facts[month],4)), VALUE(RIGHT(Facts[month],2)), 1)"
        if "month" in dims and slug != "ecommerce"
        else None
    )
    if slug == "ecommerce":
        date = 'IF(Facts[month] <> "Full sample", DATE(VALUE(LEFT(Facts[month],4)), VALUE(RIGHT(Facts[month],2)), 1))'
    time = (
        f"""// Calculated column on Facts. Relate it to a marked, contiguous Calendar[Date].
PeriodStart = {date}

{primary} prior year = CALCULATE([{primary}], SAMEPERIODLASTYEAR('Calendar'[Date]))"""
        if date
        else f"""// No dated observations. For versioned snapshots only, relate an actual
// ingestion date to a marked Calendar[Date]. A single snapshot has no prior period.
{primary} previous snapshot month = CALCULATE([{primary}], DATEADD('Calendar'[Date], -1, MONTH))"""
    )
    paths["Power BI"] = [
        write(
            f"bi/powerbi/{slug}_measures.dax",
            f"""
// Create each measure separately. Percentages are in percentage points.
{dax}

{primary} across {axis} = CALCULATE([{primary}], REMOVEFILTERS(Facts[{axis}]))

{time}
""",
        ),
        write(f"bi/powerbi/{slug}.pq", pq),
    ]
    tableau = "\n\n".join(
        expressions(
            lambda x: f"SUM([{x}])",
            lambda a, b: f"IF {b} > 0 THEN ({a}) / {b} END",
            lambda k, label, e: f"// KPI {label}\n{e}",
        )
    )
    paths["Tableau"] = [
        write(
            f"bi/tableau/{slug}_calculations.txt",
            f"""
// Connect to {slug}.csv. Keep dimensions as strings. Create one field per block.
// Use context filters for selections that must affect FIXED totals.
{tableau}

// {main} by {axis}
{{ FIXED [{axis}] : SUM([{main}]) }}

// {main} across all groups
{{ FIXED : SUM([{main}]) }}
""",
        )
    ]
    return paths


NEW = json.loads((ROOT / "scripts/sources.json").read_text())
if __name__ == "__main__":
    for slug in METRICS:
        reference(slug)
