# Databricks notebook source
# Lakeflow Python pipeline. Set target catalog analytics, schema portfolio.
# Upload the Python extract to the incoming Unity Catalog volume.
import dlt
from pyspark.sql import functions as F

# COMMAND ----------
@dlt.table(name="hospital_readmissions_bronze")
def bronze():
    return (spark.read.option("header", True).option("multiLine", True)
            .option("escape", '"').schema("`age` STRING, `admission` STRING, `specialty` STRING, `source` STRING, `prior` STRING, `stay` STRING, `encounters` DOUBLE, `returns` DOUBLE, `days` DOUBLE")
            .csv("/Volumes/analytics/portfolio/incoming/hospital-readmissions.csv"))

# COMMAND ----------
@dlt.table(name="hospital_readmissions_silver")
@dlt.expect_or_drop("complete_hospital_readmissions", "`age` IS NOT NULL AND `admission` IS NOT NULL AND `specialty` IS NOT NULL AND `source` IS NOT NULL AND `prior` IS NOT NULL AND `stay` IS NOT NULL AND `encounters` IS NOT NULL AND `returns` IS NOT NULL AND `days` IS NOT NULL")
def silver():
    return dlt.read("hospital_readmissions_bronze").dropDuplicates(['age', 'admission', 'specialty', 'source', 'prior', 'stay'])

# COMMAND ----------
@dlt.table(name="hospital_readmissions_gold", cluster_by=["age"])
def gold():
    return dlt.read("hospital_readmissions_silver").groupBy(*['age', 'admission', 'specialty', 'source', 'prior', 'stay']).agg(
        F.sum("encounters").alias("encounters"),
        F.sum("returns").alias("returns"),
        F.sum("days").alias("days"))
