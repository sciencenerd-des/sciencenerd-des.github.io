-- Run after the pipeline. Use a managed Delta table for a clustered serving copy.
CREATE OR REPLACE TABLE analytics.portfolio.nyc_taxi_report
USING DELTA CLUSTER BY (`borough`) AS
SELECT * FROM analytics.portfolio.nyc_taxi_gold;

SELECT
  SUM(`trips`) AS `Trips`,
  SUM(`fares`) AS `Meter fares`,
  try_divide(1 * SUM(`fares`), SUM(`miles`)) AS `Fare per mile`,
  try_divide(100 * SUM(`tips`), SUM(`fares`)) AS `Recorded tips`
FROM analytics.portfolio.nyc_taxi_report;

SELECT `borough`,
  SUM(`trips`) AS `Trips`,
  SUM(`fares`) AS `Meter fares`,
  try_divide(1 * SUM(`fares`), SUM(`miles`)) AS `Fare per mile`,
  try_divide(100 * SUM(`tips`), SUM(`fares`)) AS `Recorded tips`
FROM analytics.portfolio.nyc_taxi_report
GROUP BY `borough` ORDER BY 2 DESC;
