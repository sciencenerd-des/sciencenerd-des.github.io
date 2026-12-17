# Databricks notebook source
# Lakeflow Python pipeline. Set target catalog analytics, schema portfolio.
# Upload the Python extract to the incoming Unity Catalog volume.
import dlt
from pyspark.sql import functions as F

# COMMAND ----------
@dlt.table(name="himalaya_bronze")
def bronze():
    return (spark.read.option("header", True).option("multiLine", True)
            .option("escape", '"').schema("`peak` STRING, `season` STRING, `decade` STRING, `year` STRING, `expeditions` DOUBLE, `climbers` DOUBLE, `fatalities` DOUBLE, `summits` DOUBLE, `altitude` DOUBLE, `avalanche` DOUBLE, `crevasse` DOUBLE, `disappearance` DOUBLE, `exhaustion` DOUBLE, `exposure` DOUBLE, `fall` DOUBLE, `rock_ice` DOUBLE, `icefall` DOUBLE, `illness` DOUBLE, `other` DOUBLE, `unknown` DOUBLE")
            .csv("/Volumes/analytics/portfolio/incoming/himalaya.csv"))

# COMMAND ----------
@dlt.table(name="himalaya_silver")
@dlt.expect_or_drop("complete_himalaya", "`peak` IS NOT NULL AND `season` IS NOT NULL AND `decade` IS NOT NULL AND `year` IS NOT NULL AND `expeditions` IS NOT NULL AND `climbers` IS NOT NULL AND `fatalities` IS NOT NULL AND `summits` IS NOT NULL AND `altitude` IS NOT NULL AND `avalanche` IS NOT NULL AND `crevasse` IS NOT NULL AND `disappearance` IS NOT NULL AND `exhaustion` IS NOT NULL AND `exposure` IS NOT NULL AND `fall` IS NOT NULL AND `rock_ice` IS NOT NULL AND `icefall` IS NOT NULL AND `illness` IS NOT NULL AND `other` IS NOT NULL AND `unknown` IS NOT NULL")
def silver():
    return dlt.read("himalaya_bronze").dropDuplicates(['peak', 'season', 'decade', 'year'])

# COMMAND ----------
@dlt.table(name="himalaya_gold", cluster_by=["peak"])
def gold():
    return dlt.read("himalaya_silver").groupBy(*['peak', 'season', 'decade', 'year']).agg(
        F.sum("expeditions").alias("expeditions"),
        F.sum("climbers").alias("climbers"),
        F.sum("fatalities").alias("fatalities"),
        F.sum("summits").alias("summits"),
        F.sum("altitude").alias("altitude"),
        F.sum("avalanche").alias("avalanche"),
        F.sum("crevasse").alias("crevasse"),
        F.sum("disappearance").alias("disappearance"),
        F.sum("exhaustion").alias("exhaustion"),
        F.sum("exposure").alias("exposure"),
        F.sum("fall").alias("fall"),
        F.sum("rock_ice").alias("rock_ice"),
        F.sum("icefall").alias("icefall"),
        F.sum("illness").alias("illness"),
        F.sum("other").alias("other"),
        F.sum("unknown").alias("unknown"))
