# Databricks notebook source
# Lakeflow Python pipeline. Set target catalog analytics, schema portfolio.
# Upload the Python extract to the incoming Unity Catalog volume.
import dlt
from pyspark.sql import functions as F

# COMMAND ----------
@dlt.table(name="airbnb_bronze")
def bronze():
    return (spark.read.option("header", True).option("multiLine", True)
            .option("escape", '"').schema("`room` STRING, `area` STRING, `listing_count` DOUBLE, `price_total` DOUBLE, `calendar_value` DOUBLE, `nights` DOUBLE, `scores` DOUBLE, `rated` DOUBLE, `review_rows` DOUBLE")
            .csv("/Volumes/analytics/portfolio/incoming/airbnb.csv"))

# COMMAND ----------
@dlt.table(name="airbnb_silver")
@dlt.expect_or_drop("complete_airbnb", "`room` IS NOT NULL AND `area` IS NOT NULL AND `listing_count` IS NOT NULL AND `price_total` IS NOT NULL AND `calendar_value` IS NOT NULL AND `nights` IS NOT NULL AND `scores` IS NOT NULL AND `rated` IS NOT NULL AND `review_rows` IS NOT NULL")
def silver():
    return dlt.read("airbnb_bronze").dropDuplicates(['room', 'area'])

# COMMAND ----------
@dlt.table(name="airbnb_gold", cluster_by=["room"])
def gold():
    return dlt.read("airbnb_silver").groupBy(*['room', 'area']).agg(
        F.sum("listing_count").alias("listing_count"),
        F.sum("price_total").alias("price_total"),
        F.sum("calendar_value").alias("calendar_value"),
        F.sum("nights").alias("nights"),
        F.sum("scores").alias("scores"),
        F.sum("rated").alias("rated"),
        F.sum("review_rows").alias("review_rows"))
