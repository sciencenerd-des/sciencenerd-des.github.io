# Databricks notebook source
# Lakeflow Python pipeline. Set target catalog analytics, schema portfolio.
# Upload the Python extract to the incoming Unity Catalog volume.
import dlt
from pyspark.sql import functions as F

# COMMAND ----------
@dlt.table(name="videogames_bronze")
def bronze():
    return (spark.read.option("header", True).option("multiLine", True)
            .option("escape", '"').schema("`platform` STRING, `release_id` STRING, `releases` DOUBLE, `units` DOUBLE, `platform_flag` DOUBLE, `publisher_flag` DOUBLE, `dated_flag` DOUBLE, `leader_units` DOUBLE")
            .csv("/Volumes/analytics/portfolio/incoming/videogames.csv"))

# COMMAND ----------
@dlt.table(name="videogames_silver")
@dlt.expect_or_drop("complete_videogames", "`platform` IS NOT NULL AND `release_id` IS NOT NULL AND `releases` IS NOT NULL AND `units` IS NOT NULL AND `platform_flag` IS NOT NULL AND `publisher_flag` IS NOT NULL AND `dated_flag` IS NOT NULL AND `leader_units` IS NOT NULL")
def silver():
    return dlt.read("videogames_bronze").dropDuplicates(['platform', 'release_id'])

# COMMAND ----------
@dlt.table(name="videogames_gold", cluster_by=["platform"])
def gold():
    return dlt.read("videogames_silver").groupBy(*['platform', 'release_id']).agg(
        F.sum("releases").alias("releases"),
        F.sum("units").alias("units"),
        F.sum("platform_flag").alias("platform_flag"),
        F.sum("publisher_flag").alias("publisher_flag"),
        F.sum("dated_flag").alias("dated_flag"),
        F.sum("leader_units").alias("leader_units"))
