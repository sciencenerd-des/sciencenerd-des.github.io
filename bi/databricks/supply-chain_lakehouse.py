# Databricks notebook source
# Lakeflow Python pipeline. Set target catalog analytics, schema portfolio.
# Upload the Python extract to the incoming Unity Catalog volume.
import dlt
from pyspark.sql import functions as F

# COMMAND ----------
@dlt.table(name="supply_chain_bronze")
def bronze():
    return (spark.read.option("header", True).option("multiLine", True)
            .option("escape", '"').schema("`market` STRING, `mode` STRING, `department` STRING, `year` STRING, `lines` DOUBLE, `late` DOUBLE, `actual` DOUBLE, `slip` DOUBLE")
            .csv("/Volumes/analytics/portfolio/incoming/supply-chain.csv"))

# COMMAND ----------
@dlt.table(name="supply_chain_silver")
@dlt.expect_or_drop("complete_supply_chain", "`market` IS NOT NULL AND `mode` IS NOT NULL AND `department` IS NOT NULL AND `year` IS NOT NULL AND `lines` IS NOT NULL AND `late` IS NOT NULL AND `actual` IS NOT NULL AND `slip` IS NOT NULL")
def silver():
    return dlt.read("supply_chain_bronze").dropDuplicates(['market', 'mode', 'department', 'year'])

# COMMAND ----------
@dlt.table(name="supply_chain_gold", cluster_by=["market"])
def gold():
    return dlt.read("supply_chain_silver").groupBy(*['market', 'mode', 'department', 'year']).agg(
        F.sum("lines").alias("lines"),
        F.sum("late").alias("late"),
        F.sum("actual").alias("actual"),
        F.sum("slip").alias("slip"))
