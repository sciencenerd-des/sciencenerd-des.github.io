-- Run after the pipeline. Use a managed Delta table for a clustered serving copy.
CREATE OR REPLACE TABLE analytics.portfolio.superstore_report
USING DELTA CLUSTER BY (`region`) AS
SELECT * FROM analytics.portfolio.superstore_gold;

SELECT
  SUM(`lines`) AS `Order lines`,
  SUM(`sales`) AS `Sales`,
  SUM(`profit`) AS `Profit`,
  try_divide(100 * SUM(`profit`), SUM(`sales`)) AS `Margin`
FROM analytics.portfolio.superstore_report;

SELECT `region`,
  SUM(`lines`) AS `Order lines`,
  SUM(`sales`) AS `Sales`,
  SUM(`profit`) AS `Profit`,
  try_divide(100 * SUM(`profit`), SUM(`sales`)) AS `Margin`
FROM analytics.portfolio.superstore_report
GROUP BY `region` ORDER BY 2 DESC;
