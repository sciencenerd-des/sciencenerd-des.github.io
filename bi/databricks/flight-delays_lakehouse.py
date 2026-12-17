# Databricks notebook source
# Lakeflow Python pipeline. Set target catalog analytics, schema portfolio.
# Upload the Python extract to the incoming Unity Catalog volume.
import dlt
from pyspark.sql import functions as F

# COMMAND ----------
@dlt.table(name="flight_delays_bronze")
def bronze():
    return (spark.read.option("header", True).option("multiLine", True)
            .option("escape", '"').schema("`month` STRING, `carrier` STRING, `airport` STRING, `cause` STRING, `minutes` DOUBLE, `operational` DOUBLE, `external` DOUBLE")
            .csv("/Volumes/analytics/portfolio/incoming/flight-delays.csv"))

# COMMAND ----------
@dlt.table(name="flight_delays_silver")
@dlt.expect_or_drop("complete_flight_delays", "`month` IS NOT NULL AND `carrier` IS NOT NULL AND `airport` IS NOT NULL AND `cause` IS NOT NULL AND `minutes` IS NOT NULL AND `operational` IS NOT NULL AND `external` IS NOT NULL")
def silver():
    return dlt.read("flight_delays_bronze").dropDuplicates(['month', 'carrier', 'airport', 'cause'])

# COMMAND ----------
@dlt.table(name="flight_delays_gold", cluster_by=["carrier"])
def gold():
    return dlt.read("flight_delays_silver").groupBy(*['month', 'carrier', 'airport', 'cause']).agg(
        F.sum("minutes").alias("minutes"),
        F.sum("operational").alias("operational"),
        F.sum("external").alias("external"))
