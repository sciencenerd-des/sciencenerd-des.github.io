# Databricks notebook source
# Lakeflow Python pipeline. Set target catalog analytics, schema portfolio.
# Upload the Python extract to the incoming Unity Catalog volume.
import dlt
from pyspark.sql import functions as F

# COMMAND ----------
@dlt.table(name="cfpb_complaints_bronze")
def bronze():
    return (spark.read.option("header", True).option("multiLine", True)
            .option("escape", '"').schema("`year` STRING, `product` STRING, `channel` STRING, `issue` STRING, `complaints` DOUBLE, `late` DOUBLE, `relief` DOUBLE")
            .csv("/Volumes/analytics/portfolio/incoming/cfpb-complaints.csv"))

# COMMAND ----------
@dlt.table(name="cfpb_complaints_silver")
@dlt.expect_or_drop("complete_cfpb_complaints", "`year` IS NOT NULL AND `product` IS NOT NULL AND `channel` IS NOT NULL AND `issue` IS NOT NULL AND `complaints` IS NOT NULL AND `late` IS NOT NULL AND `relief` IS NOT NULL")
def silver():
    return dlt.read("cfpb_complaints_bronze").dropDuplicates(['year', 'product', 'channel', 'issue'])

# COMMAND ----------
@dlt.table(name="cfpb_complaints_gold", cluster_by=["product"])
def gold():
    return dlt.read("cfpb_complaints_silver").groupBy(*['year', 'product', 'channel', 'issue']).agg(
        F.sum("complaints").alias("complaints"),
        F.sum("late").alias("late"),
        F.sum("relief").alias("relief"))
