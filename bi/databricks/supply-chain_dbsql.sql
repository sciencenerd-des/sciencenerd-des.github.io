-- Run after the pipeline. Use a managed Delta table for a clustered serving copy.
CREATE OR REPLACE TABLE analytics.portfolio.supply_chain_report
USING DELTA CLUSTER BY (`market`) AS
SELECT * FROM analytics.portfolio.supply_chain_gold;

SELECT
  SUM(`lines`) AS `Order lines`,
  SUM(`late`) AS `Late lines`,
  try_divide(100 * SUM(`late`), SUM(`lines`)) AS `Late share`,
  try_divide(1 * SUM(`actual`), SUM(`lines`)) AS `Time to ship`,
  try_divide(1 * SUM(`slip`), SUM(`lines`)) AS `Slippage`
FROM analytics.portfolio.supply_chain_report;

SELECT `market`,
  SUM(`lines`) AS `Order lines`,
  SUM(`late`) AS `Late lines`,
  try_divide(100 * SUM(`late`), SUM(`lines`)) AS `Late share`,
  try_divide(1 * SUM(`actual`), SUM(`lines`)) AS `Time to ship`,
  try_divide(1 * SUM(`slip`), SUM(`lines`)) AS `Slippage`
FROM analytics.portfolio.supply_chain_report
GROUP BY `market` ORDER BY 2 DESC;
