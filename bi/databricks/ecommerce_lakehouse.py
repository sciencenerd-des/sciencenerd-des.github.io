# Databricks notebook source
# Lakeflow Python pipeline. Set target catalog analytics, schema portfolio.
# Upload the Python extract to the incoming Unity Catalog volume.
import dlt
from pyspark.sql import functions as F

# COMMAND ----------
@dlt.table(name="ecommerce_bronze")
def bronze():
    return (spark.read.option("header", True).option("multiLine", True)
            .option("escape", '"').schema("`month` STRING, `state` STRING, `order_count` DOUBLE, `merchandise_total` DOUBLE, `with_items` DOUBLE, `eligible` DOUBLE, `on_time` DOUBLE, `score_total` DOUBLE, `reviews` DOUBLE, `repeat_buyers` DOUBLE, `buyers` DOUBLE")
            .csv("/Volumes/analytics/portfolio/incoming/ecommerce.csv"))

# COMMAND ----------
@dlt.table(name="ecommerce_silver")
@dlt.expect_or_drop("complete_ecommerce", "`month` IS NOT NULL AND `state` IS NOT NULL AND `order_count` IS NOT NULL AND `merchandise_total` IS NOT NULL AND `with_items` IS NOT NULL AND `eligible` IS NOT NULL AND `on_time` IS NOT NULL AND `score_total` IS NOT NULL AND `reviews` IS NOT NULL AND `repeat_buyers` IS NOT NULL AND `buyers` IS NOT NULL")
def silver():
    return dlt.read("ecommerce_bronze").dropDuplicates(['month', 'state'])

# COMMAND ----------
@dlt.table(name="ecommerce_gold", cluster_by=["state"])
def gold():
    return dlt.read("ecommerce_silver").groupBy(*['month', 'state']).agg(
        F.sum("order_count").alias("order_count"),
        F.sum("merchandise_total").alias("merchandise_total"),
        F.sum("with_items").alias("with_items"),
        F.sum("eligible").alias("eligible"),
        F.sum("on_time").alias("on_time"),
        F.sum("score_total").alias("score_total"),
        F.sum("reviews").alias("reviews"),
        F.sum("repeat_buyers").alias("repeat_buyers"),
        F.sum("buyers").alias("buyers"))
