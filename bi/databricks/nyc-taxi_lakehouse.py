# Databricks notebook source
# Lakeflow Python pipeline. Set target catalog analytics, schema portfolio.
# Upload the Python extract to the incoming Unity Catalog volume.
import dlt
from pyspark.sql import functions as F

# COMMAND ----------
@dlt.table(name="nyc_taxi_bronze")
def bronze():
    return (spark.read.option("header", True).option("multiLine", True)
            .option("escape", '"').schema("`month` STRING, `borough` STRING, `payment` STRING, `pickup_hour` STRING, `trips` DOUBLE, `miles` DOUBLE, `fares` DOUBLE, `tips` DOUBLE")
            .csv("/Volumes/analytics/portfolio/incoming/nyc-taxi.csv"))

# COMMAND ----------
@dlt.table(name="nyc_taxi_silver")
@dlt.expect_or_drop("complete_nyc_taxi", "`month` IS NOT NULL AND `borough` IS NOT NULL AND `payment` IS NOT NULL AND `pickup_hour` IS NOT NULL AND `trips` IS NOT NULL AND `miles` IS NOT NULL AND `fares` IS NOT NULL AND `tips` IS NOT NULL")
def silver():
    return dlt.read("nyc_taxi_bronze").dropDuplicates(['month', 'borough', 'payment', 'pickup_hour'])

# COMMAND ----------
@dlt.table(name="nyc_taxi_gold", cluster_by=["borough"])
def gold():
    return dlt.read("nyc_taxi_silver").groupBy(*['month', 'borough', 'payment', 'pickup_hour']).agg(
        F.sum("trips").alias("trips"),
        F.sum("miles").alias("miles"),
        F.sum("fares").alias("fares"),
        F.sum("tips").alias("tips"))
