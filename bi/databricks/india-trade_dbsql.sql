-- Run after the pipeline. Use a managed Delta table for a clustered serving copy.
CREATE OR REPLACE TABLE analytics.portfolio.india_trade_report
USING DELTA CLUSTER BY (`partner`) AS
SELECT * FROM analytics.portfolio.india_trade_gold;

SELECT
  SUM(`value`) AS `Trade value`,
  SUM(`exports`) AS `Exports`,
  SUM(`imports`) AS `Imports`,
  SUM(`balance`) AS `Net contribution`,
  try_divide(100 * SUM(`imports`), SUM(`value`)) AS `Import share`
FROM analytics.portfolio.india_trade_report;

SELECT `partner`,
  SUM(`value`) AS `Trade value`,
  SUM(`exports`) AS `Exports`,
  SUM(`imports`) AS `Imports`,
  SUM(`balance`) AS `Net contribution`,
  try_divide(100 * SUM(`imports`), SUM(`value`)) AS `Import share`
FROM analytics.portfolio.india_trade_report
GROUP BY `partner` ORDER BY 2 DESC;
