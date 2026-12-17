# Databricks notebook source
# Lakeflow Python pipeline. Set target catalog analytics, schema portfolio.
# Upload the Python extract to the incoming Unity Catalog volume.
import dlt
from pyspark.sql import functions as F

# COMMAND ----------
@dlt.table(name="india_trade_bronze")
def bronze():
    return (spark.read.option("header", True).option("multiLine", True)
            .option("escape", '"').schema("`year` STRING, `flow` STRING, `partner` STRING, `chapter` STRING, `value` DOUBLE, `exports` DOUBLE, `imports` DOUBLE, `balance` DOUBLE")
            .csv("/Volumes/analytics/portfolio/incoming/india-trade.csv"))

# COMMAND ----------
@dlt.table(name="india_trade_silver")
@dlt.expect_or_drop("complete_india_trade", "`year` IS NOT NULL AND `flow` IS NOT NULL AND `partner` IS NOT NULL AND `chapter` IS NOT NULL AND `value` IS NOT NULL AND `exports` IS NOT NULL AND `imports` IS NOT NULL AND `balance` IS NOT NULL")
def silver():
    return dlt.read("india_trade_bronze").dropDuplicates(['year', 'flow', 'partner', 'chapter'])

# COMMAND ----------
@dlt.table(name="india_trade_gold", cluster_by=["partner"])
def gold():
    return dlt.read("india_trade_silver").groupBy(*['year', 'flow', 'partner', 'chapter']).agg(
        F.sum("value").alias("value"),
        F.sum("exports").alias("exports"),
        F.sum("imports").alias("imports"),
        F.sum("balance").alias("balance"))
