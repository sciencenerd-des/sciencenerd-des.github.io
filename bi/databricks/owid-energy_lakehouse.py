# Databricks notebook source
# Lakeflow Python pipeline. Set target catalog analytics, schema portfolio.
# Upload the Python extract to the incoming Unity Catalog volume.
import dlt
from pyspark.sql import functions as F

# COMMAND ----------
@dlt.table(name="owid_energy_bronze")
def bronze():
    return (spark.read.option("header", True).option("multiLine", True)
            .option("escape", '"').schema("`region` STRING, `country` STRING, `decade` STRING, `year` STRING, `observations` DOUBLE, `gdp_bn` DOUBLE, `co2` DOUBLE, `renewables` DOUBLE, `nuclear` DOUBLE")
            .csv("/Volumes/analytics/portfolio/incoming/owid-energy.csv"))

# COMMAND ----------
@dlt.table(name="owid_energy_silver")
@dlt.expect_or_drop("complete_owid_energy", "`region` IS NOT NULL AND `country` IS NOT NULL AND `decade` IS NOT NULL AND `year` IS NOT NULL AND `observations` IS NOT NULL AND `gdp_bn` IS NOT NULL AND `co2` IS NOT NULL AND `renewables` IS NOT NULL AND `nuclear` IS NOT NULL")
def silver():
    return dlt.read("owid_energy_bronze").dropDuplicates(['region', 'country', 'decade', 'year'])

# COMMAND ----------
@dlt.table(name="owid_energy_gold", cluster_by=["country"])
def gold():
    return dlt.read("owid_energy_silver").groupBy(*['region', 'country', 'decade', 'year']).agg(
        F.sum("observations").alias("observations"),
        F.sum("gdp_bn").alias("gdp_bn"),
        F.sum("co2").alias("co2"),
        F.sum("renewables").alias("renewables"),
        F.sum("nuclear").alias("nuclear"))
