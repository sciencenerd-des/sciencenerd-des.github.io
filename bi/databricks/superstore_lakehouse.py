# Databricks notebook source
# Lakeflow Python pipeline. Set target catalog analytics, schema portfolio.
# Upload the Python extract to the incoming Unity Catalog volume.
import dlt
from pyspark.sql import functions as F

# COMMAND ----------
@dlt.table(name="superstore_bronze")
def bronze():
    return (spark.read.option("header", True).option("multiLine", True)
            .option("escape", '"').schema("`year` STRING, `region` STRING, `category` STRING, `subcategory` STRING, `band` STRING, `lines` DOUBLE, `sales` DOUBLE, `profit` DOUBLE, `quantity` DOUBLE")
            .csv("/Volumes/analytics/portfolio/incoming/superstore.csv"))

# COMMAND ----------
@dlt.table(name="superstore_silver")
@dlt.expect_or_drop("complete_superstore", "`year` IS NOT NULL AND `region` IS NOT NULL AND `category` IS NOT NULL AND `subcategory` IS NOT NULL AND `band` IS NOT NULL AND `lines` IS NOT NULL AND `sales` IS NOT NULL AND `profit` IS NOT NULL AND `quantity` IS NOT NULL")
def silver():
    return dlt.read("superstore_bronze").dropDuplicates(['year', 'region', 'category', 'subcategory', 'band'])

# COMMAND ----------
@dlt.table(name="superstore_gold", cluster_by=["region"])
def gold():
    return dlt.read("superstore_silver").groupBy(*['year', 'region', 'category', 'subcategory', 'band']).agg(
        F.sum("lines").alias("lines"),
        F.sum("sales").alias("sales"),
        F.sum("profit").alias("profit"),
        F.sum("quantity").alias("quantity"))
