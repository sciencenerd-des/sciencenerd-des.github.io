# Databricks notebook source
# Lakeflow Python pipeline. Set target catalog analytics, schema portfolio.
# Upload the Python extract to the incoming Unity Catalog volume.
import dlt
from pyspark.sql import functions as F

# COMMAND ----------
@dlt.table(name="worldbank_fiscal_bronze")
def bronze():
    return (spark.read.option("header", True).option("multiLine", True)
            .option("escape", '"').schema("`income` STRING, `country` STRING, `period` STRING, `year` STRING, `tax` DOUBLE, `tax_n` DOUBLE, `fiscal` DOUBLE, `fiscal_n` DOUBLE, `inflation` DOUBLE, `inflation_n` DOUBLE, `debt` DOUBLE, `debt_n` DOUBLE, `expense` DOUBLE, `expense_n` DOUBLE")
            .csv("/Volumes/analytics/portfolio/incoming/worldbank-fiscal.csv"))

# COMMAND ----------
@dlt.table(name="worldbank_fiscal_silver")
@dlt.expect_or_drop("complete_worldbank_fiscal", "`income` IS NOT NULL AND `country` IS NOT NULL AND `period` IS NOT NULL AND `year` IS NOT NULL AND `tax` IS NOT NULL AND `tax_n` IS NOT NULL AND `fiscal` IS NOT NULL AND `fiscal_n` IS NOT NULL AND `inflation` IS NOT NULL AND `inflation_n` IS NOT NULL AND `debt` IS NOT NULL AND `debt_n` IS NOT NULL AND `expense` IS NOT NULL AND `expense_n` IS NOT NULL")
def silver():
    return dlt.read("worldbank_fiscal_bronze").dropDuplicates(['income', 'country', 'period', 'year'])

# COMMAND ----------
@dlt.table(name="worldbank_fiscal_gold", cluster_by=["country"])
def gold():
    return dlt.read("worldbank_fiscal_silver").groupBy(*['income', 'country', 'period', 'year']).agg(
        F.sum("tax").alias("tax"),
        F.sum("tax_n").alias("tax_n"),
        F.sum("fiscal").alias("fiscal"),
        F.sum("fiscal_n").alias("fiscal_n"),
        F.sum("inflation").alias("inflation"),
        F.sum("inflation_n").alias("inflation_n"),
        F.sum("debt").alias("debt"),
        F.sum("debt_n").alias("debt_n"),
        F.sum("expense").alias("expense"),
        F.sum("expense_n").alias("expense_n"))
